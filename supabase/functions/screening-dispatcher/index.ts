import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const supabaseUrl=Deno.env.get("SUPABASE_URL")!;const serviceRoleKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;const cronSecret=Deno.env.get("MOVIEEE_CRON_SECRET");
const supabase=createClient(supabaseUrl,serviceRoleKey,{auth:{persistSession:false,autoRefreshToken:false}});
Deno.serve(async(request)=>{
 if(request.method!=="POST")return new Response("Method not allowed",{status:405});
 if(!cronSecret||request.headers.get("authorization")!=="Bearer "+cronSecret)return new Response("Unauthorized",{status:401});
 const now=new Date().toISOString();
 const completed=await supabase.from("screenings").update({status:"completed",updated_at:now}).eq("status","live").not("ends_at","is",null).lte("ends_at",now).select("id");
 if(completed.error)return Response.json({error:completed.error.message},{status:500});
 const started=await supabase.from("screenings").update({status:"live",updated_at:now}).eq("status","scheduled").lte("starts_at",now).or("ends_at.is.null,ends_at.gt."+now).select("id");
 if(started.error)return Response.json({error:started.error.message},{status:500});
 const startedIds=started.data?.map(x=>x.id)??[];
 if(startedIds.length){
  const watchStates=await supabase.from("screening_watch_state").upsert(
   startedIds.map(screening_id=>({screening_id,media_time_seconds:0,is_playing:true,revision:0,updated_by:null,updated_at:now})),
   {onConflict:"screening_id"}
  );
  if(watchStates.error)return Response.json({error:watchStates.error.message},{status:500});
 }
 const announcements=await supabase.from("announcements").update({published_at:now}).is("published_at",null).not("publish_at","is",null).lte("publish_at",now).select("id");
 if(announcements.error)return Response.json({error:announcements.error.message},{status:500});
 return Response.json({serverTime:now,started:startedIds,completed:completed.data?.map(x=>x.id)??[],publishedAnnouncements:announcements.data?.map(x=>x.id)??[]});
});