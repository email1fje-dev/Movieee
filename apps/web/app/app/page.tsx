"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { CalendarClock, Check, Film, Languages, LogOut, MessageCircle, Send, Volume2, VolumeX, Maximize2, Expand, Ticket } from "lucide-react";

type Screening = { id:string; movie_id:string|null; movie_title:string; starts_at:string; ends_at:string|null; status:string; announcement:string; cinema_slug:string };
type ChatMessage = { id:string; user_id:string; body:string; created_at:string; profiles?:{display_name?:string;username?:string}|null };

const fmt = (seconds:number) => {
  const s = Math.max(0, Math.floor(seconds));
  return [Math.floor(s/3600), Math.floor((s%3600)/60), s%60].map((n,i)=>i===0?String(n).padStart(2,"0"):String(n).padStart(2,"0")).join(":");
};

export default function WatchTogetherPage(){
  const router=useRouter();
  const videoRef=useRef<HTMLVideoElement>(null);
  const programmaticSeekRef=useRef(false);
  const startAttemptRef=useRef("");
  const chatEndRef=useRef<HTMLDivElement>(null);
  const [userId,setUserId]=useState("");
  const [email,setEmail]=useState("");
  const [isAdmin,setIsAdmin]=useState(false);
  const [checking,setChecking]=useState(true);
  const [lang,setLang]=useState<"fa"|"en">("fa");
  const [screenings,setScreenings]=useState<Screening[]>([]);
  const [posterUrls,setPosterUrls]=useState<Record<string,string>>({});
  const [selected,setSelected]=useState("");
  const [videoUrl,setVideoUrl]=useState("");
  const [completedScreeningId,setCompletedScreeningId]=useState("");
  const [ticketAccessFor,setTicketAccessFor]=useState("");
  const [ticketCode,setTicketCode]=useState("");
  const [ticketError,setTicketError]=useState("");
  const [expanded,setExpanded]=useState(false);
  const [messages,setMessages]=useState<ChatMessage[]>([]);
  const [message,setMessage]=useState("");
  const [notice,setNotice]=useState("");
  const [now,setNow]=useState(Date.now());
  const [muted,setMuted]=useState(true);
  const [busy,setBusy]=useState(false);
  const current=screenings.find(s=>s.id===selected)??null;
  const fa=lang==="fa";
  const remaining=current?Math.max(0,new Date(current.starts_at).getTime()-now):0;
  // The scheduled timestamp is the hard playback gate, even if a stale/early realtime status says live.
  const isUpcoming=!!current&&remaining>0;
  const isLive=!!current&&remaining<=0&&(current.status==="live"||current.status==="scheduled");
  const canControl=isAdmin||!!current;
  const schedulePlaying=isLive;
  const watchIsPlaying=isLive;
  const watchPosition=useMemo(()=>isLive&&current?Math.max(0,(now-new Date(current.starts_at).getTime())/1000):0,[isLive,current?.starts_at,now]);

  const loadScreenings=useCallback(async()=>{
    if(!supabase)return;
    const {data,error}=await supabase.from("screenings").select("id,movie_id,movie_title,starts_at,ends_at,status,announcement,cinema_slug").in("status",["scheduled","live"]).order("starts_at",{ascending:true});
    if(error){setNotice(error.message);return;}
    const nowTime=Date.now();
    const rows=((data??[]) as Screening[]).filter(s=>!s.ends_at||new Date(s.ends_at).getTime()>nowTime);
    setScreenings(rows);
    const movieIds=[...new Set(rows.map(s=>s.movie_id).filter((id):id is string=>!!id))];
    if(movieIds.length){
      const {data:movies}=await supabase.from("movies").select("id,poster_path").in("id",movieIds);
      const posters:Record<string,string>={};
      for(const movie of movies??[]){
        if(movie.poster_path){
          const {data:signed}=await supabase.storage.from("movie-posters").createSignedUrl(movie.poster_path,3600);
          if(signed?.signedUrl)posters[movie.id]=signed.signedUrl;
        }
      }
      setPosterUrls(posters);
    }else setPosterUrls({});
    setSelected(old=>rows.some(s=>s.id===old)?old:"");
  },[]);

  useEffect(()=>{
    if(!supabase){router.replace("/login");return;}
    let active=true;
    supabase.auth.getSession().then(({data})=>{
      if(!active)return;
      const user=data.session?.user;
      if(!user){router.replace("/login");return;}
      setUserId(user.id);setEmail(user.email??"");
      setIsAdmin(["owner","admin"].includes(String(user.app_metadata?.role??"")));
      setChecking(false);void loadScreenings();
    });
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
      if(!session){router.replace("/login");return;}
      setUserId(session.user.id);setEmail(session.user.email??"");
      setIsAdmin(["owner","admin"].includes(String(session.user.app_metadata?.role??"")));
    });
    return()=>{active=false;subscription.unsubscribe()};
  },[router,loadScreenings]);

  useEffect(()=>{const id=window.setInterval(()=>setNow(Date.now()),500);return()=>window.clearInterval(id)},[]);

  useEffect(()=>{
    const expired=screenings.filter(s=>s.ends_at&&new Date(s.ends_at).getTime()<=now);
    if(!expired.length)return;
    if(expired.some(s=>s.id===selected))setCompletedScreeningId(selected);
    setScreenings(old=>old.filter(s=>!s.ends_at||new Date(s.ends_at).getTime()>now));
  },[now,screenings,selected]);

  useEffect(()=>{const saved=localStorage.getItem("chera-language");const next=saved==="en"?"en":"fa";setLang(next);document.documentElement.lang=next;document.documentElement.dir=next==="fa"?"rtl":"ltr"},[]);

  useEffect(()=>{
    if(!supabase)return;
    const channel=supabase.channel("watch-screening-list-live")
      .on("postgres_changes",{event:"*",schema:"public",table:"screenings"},payload=>{
        const row=(payload.new&&Object.keys(payload.new).length?payload.new:payload.old) as Screening;
        if(payload.eventType==="DELETE"){setScreenings(old=>old.filter(s=>s.id!==row.id));return;}
        if(row.status==="completed"||row.status==="cancelled"||(row.ends_at&&new Date(row.ends_at).getTime()<=Date.now())){
          if(row.id===selected&&row.status==="completed")setCompletedScreeningId(row.id);
          setScreenings(old=>old.filter(s=>s.id!==row.id));
        }else setScreenings(old=>old.some(s=>s.id===row.id)?old.map(s=>s.id===row.id?row:s):[...old,row].sort((a,b)=>new Date(a.starts_at).getTime()-new Date(b.starts_at).getTime()));
      }).subscribe();
    return()=>{void supabase!.removeChannel(channel)};
  },[selected]);

  useEffect(()=>{
    if(!supabase||!selected||ticketAccessFor!==selected)return;
    let active=true;
    const cacheKey="chera-screening-video:"+selected;
    const cachedRaw=sessionStorage.getItem(cacheKey);
    let cached:{url:string;createdAt:number}|null=null;
    try{cached=cachedRaw?JSON.parse(cachedRaw):null}catch{}
    const cacheFresh=!!cached?.url&&Date.now()-cached.createdAt<5*60*60*1000;
    if(cacheFresh)setVideoUrl(cached!.url);else setVideoUrl("");
    setMessages([]);
    const load=async()=>{
      const [chatResult,movieResult]=await Promise.all([
        supabase!.from("screening_chat_messages").select("id,user_id,body,created_at,profiles(display_name,username)").eq("screening_id",selected).order("created_at",{ascending:true}).limit(150),
        supabase!.from("screenings").select("movie_id,status").eq("id",selected).single()
      ]);
      if(!active)return;
      setMessages((chatResult.data??[]) as unknown as ChatMessage[]);
      if(movieResult.data?.movie_id&&["scheduled","live"].includes(movieResult.data.status)){
        const {data:movie}=await supabase!.from("movies").select("media_path").eq("id",movieResult.data.movie_id).single();
        if(!active)return;
        if(movie?.media_path){
          if(cacheFresh&&cached?.url)return;
          if(movie.media_path.startsWith("railway/")){
            const {data:{session}}=await supabase!.auth.getSession();
            const response=await fetch("/api/media-url?path="+encodeURIComponent(movie.media_path),{headers:{Authorization:"Bearer "+(session?.access_token||"")}});
            const result=await response.json().catch(()=>({}));
            if(!response.ok)throw new Error(result.error||"Could not prepare movie playback.");
            if(active&&result.url){sessionStorage.setItem(cacheKey,JSON.stringify({url:result.url,createdAt:Date.now()}));setVideoUrl(result.url);}
          }else{
            const {data:signed,error}=await supabase!.storage.from("movie-media").createSignedUrl(movie.media_path,21600);
            if(active){if(signed?.signedUrl){sessionStorage.setItem(cacheKey,JSON.stringify({url:signed.signedUrl,createdAt:Date.now()}));setVideoUrl(signed.signedUrl)}else if(error)setNotice(error.message);}
          }
        }
      }
    };
    void load();
    const channel=supabase.channel("watch-together-"+selected)
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"screening_chat_messages",filter:"screening_id=eq."+selected},async()=>{
        const {data}=await supabase!.from("screening_chat_messages").select("id,user_id,body,created_at,profiles(display_name,username)").eq("screening_id",selected).order("created_at",{ascending:true}).limit(150);
        if(active)setMessages((data??[]) as unknown as ChatMessage[]);
      })
      .subscribe();
    return()=>{active=false;void supabase!.removeChannel(channel)};
  },[selected,loadScreenings,ticketAccessFor]);

  useEffect(()=>{
    const v=videoRef.current;
    if(!v||!videoUrl)return;
    if(!watchIsPlaying){
      v.pause();
      try{programmaticSeekRef.current=true;v.currentTime=0}catch{}
      return;
    }
    const target=Math.max(0,watchPosition);
    if(Number.isFinite(v.duration)&&v.duration>0&&Math.abs(v.currentTime-target)>0.45){
      try{programmaticSeekRef.current=true;v.currentTime=Math.min(target,Math.max(0,v.duration-0.25))}catch{}
    }
    if(v.paused)void v.play().catch(()=>setNotice(fa?"برای پخش خودکار، حالت بی‌صدا را فعال نگه دار.":"Autoplay was blocked by the browser."));
  },[watchIsPlaying,watchPosition,videoUrl,fa]);

  useEffect(()=>{chatEndRef.current?.scrollIntoView({behavior:"smooth"})},[messages.length]);


  async function enterWithTicket(){
    if(!supabase||!selected||!ticketCode.trim())return;
    setTicketError("");
    const {data,error}=await supabase.rpc("enter_screening_with_ticket",{p_screening_id:selected,p_ticket_code:ticketCode.trim()});
    if(error){setTicketError(error.message);return;}
    if(data!==true){setTicketError(fa?"کد بلیت معتبر نیست یا برای این اکران صادر نشده.":"That ticket code is invalid for this screening.");return;}
    setTicketAccessFor(selected);setTicketCode("");setTicketError("");
  }

  useEffect(()=>{
    if(!supabase||!current||current.status!=="scheduled"||remaining>0||ticketAccessFor!==current.id||startAttemptRef.current===current.id)return;
    startAttemptRef.current=current.id;
    void supabase.rpc("start_screening_if_due",{p_screening_id:current.id}).then(({data,error})=>{
      if(error||data!==true){startAttemptRef.current="";if(error)setNotice(error.message);}
    });
  },[current?.id,current?.status,remaining,ticketAccessFor]);

  async function finishPlayback(){
    if(!current||completedScreeningId===current.id)return;
    const finishedId=current.id;
    const {data,error}=await supabase!.rpc("finish_screening_from_playback",{p_screening_id:finishedId});
    if(error){setNotice(error.message);return;}
    if(data!==true){setNotice(fa?"پخش ویدئو پیش از پایان زمان رسمی اکران متوقف شد.":"Playback ended before the scheduled screening end.");return;}
    setCompletedScreeningId(finishedId);
    setScreenings(old=>old.filter(s=>s.id!==finishedId));
  }

  async function toggleExpanded(){setExpanded(v=>!v)}
  async function toggleFullscreen(){
    const target=videoRef.current?.parentElement;
    if(!target)return;
    try{if(document.fullscreenElement)await document.exitFullscreen();else await target.requestFullscreen();}
    catch{setNotice(fa?"مرورگر اجازهٔ تمام‌صفحه نداد.":"Fullscreen is not available in this browser.");}
  }

  async function sendMessage(e:FormEvent){
    e.preventDefault();
    const body=message.trim();
    if(!supabase||!current||!body||busy)return;
    setBusy(true);
    const {error}=await supabase.from("screening_chat_messages").insert({screening_id:current.id,user_id:userId,body});
    if(error)setNotice(error.message);else setMessage("");
    setBusy(false);
  }

  async function signOut(){await supabase?.auth.signOut();router.replace("/login")}

  if(checking)return <main className="communityLoading" dir={fa?"rtl":"ltr"}><div className="communityLoadingBackdrop"><i/><i/><i/></div><section className="communityLoadingCard"><div className="communityLoadingBrand"><span>✦</span><b>CHERA</b><small>CINEMA</small></div><div className="communityLoadingOrb"><div className="communityLoadingRing"/><div className="communityLoadingCore"><span>✦</span></div><i/><i/><i/></div><div className="communityLoadingCopy"><span className="communityLoadingEyebrow">CHERA · WATCH TOGETHER</span><h1>{fa?"داریم سالن رو برات آماده می‌کنیم":"Preparing your cinema"}</h1><p>{fa?"اتصال به سالن سینما و همگام‌سازی اکران…":"Connecting to the cinema and synchronizing the screening…"}</p></div><div className="communityLoadingProgress"><span/><span/><span/></div><small className="communityLoadingFoot">{fa?"لحظه‌ای صبر کن":"JUST A MOMENT"}</small></section></main>;

  return <main className="watchApp" dir={fa?"rtl":"ltr"}>
    <header className="watchTopbar">
      <a className="watchBrand" href="/"><span>✦</span> CHERA <small>WATCH TOGETHER</small></a>
      <div className="watchTopActions"><span className="watchEmail">{email}</span><a className="watchAdminLink" href="/community">{fa?"کامیونیتی":"Community"}</a><a className="watchAdminLink" href="/tickets"><Ticket size={14}/>{fa?"باجه بلیت":"Ticket booth"}</a>{isAdmin&&<a className="watchAdminLink" href="/admin">{fa?"پنل مدیریت":"Admin panel"}</a>}<button className="watchIconBtn" onClick={()=>{const next=fa?"en":"fa";setLang(next);localStorage.setItem("chera-language",next);document.documentElement.lang=next;document.documentElement.dir=next==="fa"?"rtl":"ltr"}} aria-label="Change language"><Languages size={17}/></button><button className="watchIconBtn" onClick={()=>void signOut()} aria-label="Sign out"><LogOut size={17}/></button></div>
    </header>

    <section className="watchIntro">
      <div><div className="watchEyebrow">{fa?"یک فیلم، یک زمان، همه با هم":"ONE MOVIE · ONE TIMELINE · EVERYONE TOGETHER"}</div><h1>{fa?"تماشای گروهی":"Watch Together"}</h1><p>{fa?"همه در یک اتاق، با پخش هماهنگ و گفت‌وگوی زنده.":"One shared room, synchronized playback and live chat."}</p></div>
      <div className="watchPeople"><span className="watchLiveDot"/>{isLive?(fa?"در حال پخش":"LIVE"):(fa?"اتاق مشترک":"SHARED ROOM")}</div>
    </section>

    {screenings.length>1&&ticketAccessFor===selected&&<div className="watchScreeningPicker"><CalendarClock size={17}/><select value={selected} onChange={e=>setSelected(e.target.value)}>{screenings.map(s=><option key={s.id} value={s.id}>{s.movie_title} · {new Date(s.starts_at).toLocaleString()}</option>)}</select></div>}

    {!selected?<section className="watchFilmChooser"><div className="watchFilmChooserHead"><span className="watchEyebrow">{fa?"انتخاب اکران":"CHOOSE A SCREENING"}</span><h2>{fa?"کدوم فیلم رو می‌خوای ببینی؟":"Which film would you like to watch?"}</h2><p>{fa?"اول فیلم موردنظرت رو انتخاب کن؛ بعد کد بلیت مخصوص همون اکران رو وارد می‌کنی.":"Choose a film first. You’ll enter the ticket code issued specifically for that screening."}</p></div><div className="watchFilmChooserGrid">{screenings.map(s=><article className="watchFilmChoice" key={s.id}><div className="watchFilmChoicePoster">{s.movie_id&&posterUrls[s.movie_id]?<img src={posterUrls[s.movie_id]} alt={s.movie_title}/>:<div className="watchFilmChoiceFallback"><Film size={34}/></div>}<span className={s.status==="live"?"watchFilmChoiceLive":"watchFilmChoiceUpcoming"}>{s.status==="live"?(fa?"در حال اکران":"NOW SHOWING"):(fa?"در انتظار اکران":"UPCOMING")}</span></div><div className="watchFilmChoiceInfo"><h3>{s.movie_title}</h3><p><CalendarClock size={14}/>{new Date(s.starts_at).toLocaleString(fa?"fa-IR":"en-US",{dateStyle:"medium",timeStyle:"short"})}</p><button onClick={()=>{setSelected(s.id);setTicketCode("");setTicketError("");setCompletedScreeningId("");}}>{fa?"ورود به سالن":"Enter screening"} <Ticket size={16}/></button></div></article>)}</div>{screenings.length===0&&<div className="watchEmptyRoom"><Film size={36}/><h2>{fa?"فعلاً اکرانی وجود نداره":"No screenings available"}</h2><p>{fa?"اکران‌های در انتظار و در حال پخش اینجا نمایش داده می‌شن.":"Upcoming and live screenings will appear here."}</p></div>}</section>:completedScreeningId===selected?<section className="watchFinished"><div className="watchFinishedMark">✦</div><span>CHERA CINEMA</span><h2>{fa?"مرسی که همراه ما بودید":"Thank you for watching"}</h2><p>{fa?"اکران به پایان رسید. امیدواریم از تماشای فیلم لذت برده باشید.":"This screening has ended. We hope you enjoyed the movie."}</p></section>:current&&ticketAccessFor!==selected?<section className="ticketEntryGate"><button type="button" className="watchBackToFilmList" onClick={()=>{setSelected("");setTicketCode("");setTicketError("");}}>{fa?"← انتخاب فیلم دیگر":"← Choose another film"}</button><div className="ticketGateIcon"><Ticket size={28}/></div><span className="watchEyebrow">{fa?"ورود به سالن اکران":"SCREENING ADMISSION"}</span><h2>{current.movie_title}</h2><h3>{fa?"کد بلیت همین اکران رو وارد کن":"Enter this screening’s ticket code"}</h3><p>{fa?"برای ورود به سالن، کد اختصاصی روی بلیت همین اکران رو وارد کن.":"Enter the unique code printed on your ticket for this screening."}</p><form onSubmit={e=>{e.preventDefault();void enterWithTicket()}}><input value={ticketCode} onChange={e=>setTicketCode(e.target.value.toUpperCase())} placeholder={fa?"کد ۱۲ رقمی بلیت":"12-character ticket code"} maxLength={12} autoComplete="off"/><button disabled={ticketCode.trim().length!==12}><Ticket size={16}/>{fa?"بررسی و ورود":"Verify & enter"}</button></form>{ticketError&&<p className="ticketError">{ticketError}</p>}<a href={"/tickets?screening="+selected}>{fa?"هنوز بلیت نداری؟ برو باجه بلیت‌فروشی":"Need a ticket? Visit the ticket booth"}</a></section>:current?<section className="watchLayout">
      <div className="watchMainColumn">
        <div className="watchMovieHeading"><div><span className="watchEyebrow">{isLive?(fa?"اکران زنده":"NOW SHOWING"):(fa?"اکران بعدی":"UP NEXT")}</span><h2>{current.movie_title}</h2></div>{isLive&&<span className="watchStatus live">{fa?"پخش زنده":"LIVE"}</span>}</div>
        <div className={"watchPlayerShell "+(expanded?"expanded":"")}>
          {videoUrl?<video ref={videoRef} className="watchVideo" src={videoUrl} playsInline muted={muted} preload={watchIsPlaying?"auto":"none"} onLoadedMetadata={e=>{const target=Math.max(0,watchPosition);if(Math.abs(e.currentTarget.currentTime-target)>0.45){programmaticSeekRef.current=true;e.currentTarget.currentTime=target;}if(watchIsPlaying)void e.currentTarget.play().catch(()=>setNotice(fa?"پخش خودکار توسط مرورگر مسدود شد.":"Browser blocked autoplay."));else e.currentTarget.pause()}} onSeeking={e=>{if(!programmaticSeekRef.current){programmaticSeekRef.current=true;e.currentTarget.currentTime=Math.max(0,watchPosition);}}} onSeeked={()=>{programmaticSeekRef.current=false}} onPause={e=>{if(isLive&&!e.currentTarget.ended)void e.currentTarget.play().catch(()=>setNotice(fa?"مرورگر پخش خودکار را متوقف کرد.":"Browser interrupted autoplay."));}} onEnded={()=>void finishPlayback()}/>:<div className="watchPlayerPlaceholder"><Film size={42}/><strong>{isUpcoming?(fa?"فیلم برای شروع زمان‌بندی شده":"The film is scheduled"):(fa?"ویدئویی برای این اکران پیدا نشد":"No movie file is available for this screening")}</strong><span>{isUpcoming?(fa?"با رسیدن تایمر، اکران شروع می‌شود.":"The room opens when the countdown ends."):(fa?"ادمین باید فیلم را آپلود کند و اکران را فعال کند.":"An admin needs to upload a film and activate this screening.")}</span></div>}
          {isUpcoming&&<div className="watchCountdownOverlay"><span>{fa?"شروع اکران در":"PREMIERE STARTS IN"}</span><strong>{fmt(Math.ceil(remaining/1000))}</strong><small>{current.announcement|| (fa?"همه در همین اتاق منتظر شروع فیلم باشید.":"Stay in this room for the premiere.")}</small></div>}
</div>
        <div className="watchControls">
          <button className="watchIconBtn" onClick={()=>void toggleExpanded()} aria-label="Expand player"><Expand size={18}/></button>
          <button className="watchIconBtn" onClick={()=>void toggleFullscreen()} aria-label="Fullscreen"><Maximize2 size={18}/></button>
          <button className="watchIconBtn" onClick={()=>setMuted(v=>!v)} aria-label="Toggle mute">{muted?<VolumeX size={18}/>:<Volume2 size={18}/>}</button>
        </div>
        <div className="watchSyncNote"><Check size={15}/>{fa?"وضعیت پخش برای همه از یک ساعت مشترک هماهنگ می‌شود.":"Playback position is synchronized from one shared room clock."}</div>
      </div>

      <aside className="watchChatPanel">
        <div className="watchChatHeader"><div><MessageCircle size={19}/><strong>{fa?"گفت‌وگوی زنده":"Live chat"}</strong></div><span>{messages.length} {fa?"پیام":"messages"}</span></div>
        <div className="watchChatMessages">
          {messages.length===0&&<div className="watchChatEmpty"><MessageCircle size={28}/><strong>{fa?"اولین پیام رو بفرست!":"Start the conversation"}</strong><span>{fa?"همهٔ تماشاگرها اینجا همدیگه رو می‌بینن.":"Everyone in the screening shares this chat."}</span></div>}
          {messages.map(m=><article className={"watchChatMessage "+(m.user_id===userId?"mine":"")} key={m.id}><div className="watchChatMeta"><b>{m.profiles?.display_name||m.profiles?.username|| (m.user_id===userId?(fa?"شما":"You"):(fa?"تماشاگر":"Viewer"))}</b><time>{new Date(m.created_at).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}</time></div><p>{m.body}</p></article>)}
          <div ref={chatEndRef}/>
        </div>
        <form className="watchChatComposer" onSubmit={e=>void sendMessage(e)}><input value={message} onChange={e=>setMessage(e.target.value)} maxLength={1000} placeholder={fa?"پیامت رو بنویس…":"Say something…"} aria-label="Chat message"/><button disabled={!message.trim()||busy} aria-label="Send message"><Send size={17}/></button></form>
      </aside>
    </section>:<section className="watchEmptyRoom"><Film size={42}/><h2>{fa?"هنوز اکرانی برنامه‌ریزی نشده":"No screening scheduled yet"}</h2><p>{fa?"به‌محض اینکه ادمین فیلم و زمان اکران را ثبت کند، همه در همین صفحه جمع می‌شویم.":"When an admin schedules a film, everyone will meet here."}</p>{isAdmin&&<a href="/admin" className="watchAdminLink">{fa?"رفتن به پنل مدیریت":"Open admin panel"}</a>}</section>}

    {notice&&<p className="watchNotice" role="status">{notice}</p>}
    <footer className="watchFooter"><span>CHERA · WATCH TOGETHER</span><span>{fa?"یک صفحه، یک فیلم، یک زمان.":"One page. One film. One shared timeline."}</span></footer>
  </main>;
}
