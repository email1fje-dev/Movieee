"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { AccountPanel, DirectMessagesPanel } from "./panels";
import { Hash, Volume2, Plus, Send, Users, Film, Languages, LogOut, Sparkles, ShieldCheck, MessageCircle, UserCircle, BadgeCheck, Settings, X, Save, Compass, Camera, Crown, UserRound, Smile, Paperclip, FileText, Play } from "lucide-react";

type Community={id:string;name:string;description:string;slug:string;is_verified:boolean;is_public:boolean;owner_id:string;created_at?:string};
type Channel={id:string;community_id:string;name:string;channel_type:string;position:number};
type Member={user_id:string;member_role:string;display_name?:string;username?:string;is_verified?:boolean;avatar_path?:string};
type Message={id:string;sender_id:string;body:string;created_at:string;display_name?:string;username?:string;is_verified?:boolean;avatar_path?:string;attachment_path?:string|null;attachment_name?:string|null;attachment_type?:string|null;attachment_size?:number|null};
type PublicProfile={id:string;username:string|null;display_name:string|null;bio:string|null;avatar_path:string|null;is_verified:boolean};

export default function CommunityPage(){
 const router=useRouter();
 const [userId,setUserId]=useState("");
 const [myProfile,setMyProfile]=useState<{display_name:string|null;username:string|null;avatar_path:string|null}>({display_name:null,username:null,avatar_path:null});
 const [isAdmin,setIsAdmin]=useState(false);
 const [isOwner,setIsOwner]=useState(false);
 const [community,setCommunity]=useState<Community|null>(null);
 const [communities,setCommunities]=useState<Community[]>([]);
 const [joinedCommunityIds,setJoinedCommunityIds]=useState<string[]>([]);
 const [showDirectory,setShowDirectory]=useState(false);
 const [showCreateCommunity,setShowCreateCommunity]=useState(false);
 const [newCommunityName,setNewCommunityName]=useState("");
 const [newCommunityDescription,setNewCommunityDescription]=useState("");
 const [communityBusy,setCommunityBusy]=useState(false);
 const [selectedProfile,setSelectedProfile]=useState<PublicProfile|null>(null);
 const [profileAvatar,setProfileAvatar]=useState("");
 const [channels,setChannels]=useState<Channel[]>([]);
 const [channelId,setChannelId]=useState("");
 const [members,setMembers]=useState<Member[]>([]);
 const [messages,setMessages]=useState<Message[]>([]);
 const [body,setBody]=useState("");
 const [showEmojiPicker,setShowEmojiPicker]=useState(false);
 const [uploadingFile,setUploadingFile]=useState(false);
 const [fileInputKey,setFileInputKey]=useState(0);
 const emojiChoices=["😀","😂","🥹","😍","🤩","😎","😭","🥳","😊","😉","❤️","🧡","💛","💚","💙","💜","✨","🔥","🎬","🍿","👏","🙌","👍","👎","🤔","😴","💀","🎉","⭐","🌙","☕","🐱"];
 const [newChannel,setNewChannel]=useState("");
 const [showCreate,setShowCreate]=useState(false);
 const [showServerSettings,setShowServerSettings]=useState(false);
 const [serverName,setServerName]=useState("");
 const [serverDescription,setServerDescription]=useState("");
 const [serverPublic,setServerPublic]=useState(true);
 const [savingServer,setSavingServer]=useState(false);
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [notice,setNotice]=useState("");
 const [lang,setLang]=useState<"fa"|"en">("fa");
 const [languageSwitching,setLanguageSwitching]=useState(false);
 const [mobilePane,setMobilePane]=useState<"channels"|"chat">("channels");
 const [activePanel,setActivePanel]=useState<"settings"|"messages"|null>(null);
 const [serverSwitching,setServerSwitching]=useState(false);
 const isCommunityOwner=!!community&&community.owner_id===userId;
 const fa=lang==="fa";
 const current=channels.find(c=>c.id===channelId)??null;
 const text=useCallback((faText:string,enText:string)=>fa?faText:enText,[fa]);

 const loadMessages=useCallback(async(cid:string)=>{
  if(!supabase||!community)return;
  const {data,error}=await supabase.from("messages").select("id,sender_id,body,created_at,attachment_path,attachment_name,attachment_type,attachment_size").eq("community_id",community.id).eq("channel_id",cid).order("created_at",{ascending:true}).limit(150);
  if(error){setNotice(error.message);return;}
  const rows=(data??[]) as Message[];
  const ids=[...new Set(rows.map(m=>m.sender_id))];
  const profiles=ids.length?await supabase.from("profiles").select("id,display_name,username,is_verified,avatar_path").in("id",ids):{data:[] as any[]};
  const map=new Map((profiles.data??[]).map((p:any)=>[p.id,p]));
  setMessages(rows.map(m=>({...m,display_name:map.get(m.sender_id)?.display_name,username:map.get(m.sender_id)?.username,is_verified:map.get(m.sender_id)?.is_verified,avatar_path:map.get(m.sender_id)?.avatar_path})));
 },[community]);

 const load=useCallback(async()=>{
  if(!supabase){router.replace("/login");return;}
  setLoading(true);
  const {data:{session}}=await supabase.auth.getSession();
  const user=session?.user;
  if(!user){router.replace("/login");return;}
  setUserId(user.id);setIsAdmin(["owner","admin"].includes(user.app_metadata?.role));setIsOwner(user.app_metadata?.role==="owner");
  const {data:ownProfile}=await supabase.from("profiles").select("display_name,username,avatar_path").eq("id",user.id).maybeSingle();
  if(ownProfile)setMyProfile(ownProfile);
  const {data:c,error:cError}=await supabase.from("communities").select("id,name,description,slug,is_verified,is_public,owner_id,created_at").eq("slug","chera-community").single();
  if(cError||!c){setNotice(cError?.message||"Community not found");setLoading(false);return;}
  setCommunity(c as Community);setServerName(c.name);setServerDescription(c.description||"");setServerPublic(c.is_public);
  const {data:directory}=await supabase.from("communities").select("id,name,description,slug,is_verified,is_public,owner_id,created_at").or("is_public.eq.true,owner_id.eq."+user.id).order("created_at",{ascending:false}).limit(500);
  setCommunities((directory??[]) as Community[]);
  const {data:joinedRows}=await supabase.from("community_members").select("community_id").eq("user_id",user.id);
  setJoinedCommunityIds([...new Set([...(joinedRows??[]).map(x=>x.community_id),c.id])]);
  const {data:membershipResult}=await supabase.from("community_members").select("user_id").eq("community_id",c.id).eq("user_id",user.id).maybeSingle();
  if(!membershipResult){
   const {error:joinError}=await supabase.from("community_members").insert({community_id:c.id,user_id:user.id,member_role:"member"});
   if(joinError)setNotice(joinError.message);else setJoinedCommunityIds(old=>old.includes(c.id)?old:[...old,c.id]);
  }
  const [ch,mem]=await Promise.all([
   supabase.from("community_channels").select("id,community_id,name,channel_type,position").eq("community_id",c.id).order("position"),
   supabase.from("community_members").select("user_id,member_role").eq("community_id",c.id).limit(100)
  ]);
  if(ch.error)setNotice(ch.error.message);
  const channelRows=(ch.data??[]) as Channel[];setChannels(channelRows);
  const first=channelRows.find(x=>x.channel_type==="text")??channelRows[0];setChannelId(first?.id??"");setMobilePane("channels");
  // Render the usable community as soon as its channels are ready; member profiles hydrate afterward.
  setLoading(false);
  const memberRows=(mem.data??[]) as Member[];
  if(memberRows.length){
   const ids=memberRows.map(x=>x.user_id);
   void supabase.from("profiles").select("id,display_name,username,is_verified,avatar_path").in("id",ids).then(({data:p})=>{
    const map=new Map((p??[]).map((x:any)=>[x.id,x]));
    setMembers(memberRows.map(m=>({...m,display_name:map.get(m.user_id)?.display_name,username:map.get(m.user_id)?.username,is_verified:map.get(m.user_id)?.is_verified,avatar_path:map.get(m.user_id)?.avatar_path})));
   });
  }
 },[router]);

 useEffect(()=>{const saved=localStorage.getItem("chera-language");const next=saved==="en"?"en":"fa";setLang(next);document.documentElement.lang=next;document.documentElement.dir=next==="fa"?"rtl":"ltr"},[]);
 useEffect(()=>{void load()},[load]);
 useEffect(()=>{
  if(!supabase||!community||!channelId)return;
  void loadMessages(channelId);
  const ch=supabase.channel("chera-community-"+channelId)
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages",filter:"community_id=eq."+community.id},payload=>{
    if((payload.new as any)?.channel_id===channelId){const incoming=payload.new as Message;void supabase!.from("profiles").select("display_name,username,is_verified,avatar_path").eq("id",incoming.sender_id).maybeSingle().then(({data})=>setMessages(old=>old.some(m=>m.id===incoming.id)?old:[...old,{...incoming,...data}]));}
   }).subscribe();
  return()=>{void supabase!.removeChannel(ch)};
 },[community,channelId,loadMessages]);

 async function send(e:FormEvent){
  e.preventDefault();const clean=body.trim();
  if(!supabase||!community||!channelId||!clean||busy)return;
  const targetCommunity=community.id,targetChannel=channelId;
  const optimisticId="pending-"+crypto.randomUUID();
  const optimistic:Message={id:optimisticId,sender_id:userId,body:clean,created_at:new Date().toISOString(),display_name:members.find(m=>m.user_id===userId)?.display_name,username:members.find(m=>m.user_id===userId)?.username};
  setBusy(true);setBody("");setNotice("");
  setMessages(old=>[...old,optimistic]);
  const {data,error}=await supabase.from("messages").insert({community_id:targetCommunity,channel_id:targetChannel,sender_id:userId,body:clean}).select("id,sender_id,body,created_at,attachment_path,attachment_name,attachment_type,attachment_size").single();
  if(error){
   setMessages(old=>old.filter(m=>m.id!==optimisticId));
   setBody(current=>current?current:clean);
   setNotice(error.message);
  }else if(data){
   setMessages(old=>old.map(m=>m.id===optimisticId?{...data,display_name:optimistic.display_name,username:optimistic.username}:m));
  }
  setBusy(false);
 }

 async function uploadChannelFile(file:File){
  if(!supabase||!community||!channelId||!userId||uploadingFile)return;
  if(file.size>50*1024*1024){setNotice(text("حداکثر حجم فایل ۵۰ مگابایت است.","Maximum file size is 50 MB."));return}
  setUploadingFile(true);setNotice("");
  const safeName=file.name.replace(/[^\p{L}\p{N}._-]+/gu,"-").slice(-100)||"attachment";
  const path=community.id+"/"+channelId+"/"+userId+"/"+crypto.randomUUID()+"-"+safeName;
  const {error:uploadError}=await supabase.storage.from("chera-community-files").upload(path,file,{contentType:file.type||"application/octet-stream",upsert:false});
  if(uploadError){setNotice(uploadError.message);setUploadingFile(false);return}
  const {data,error}=await supabase.from("messages").insert({community_id:community.id,channel_id:channelId,sender_id:userId,body:"",attachment_path:path,attachment_name:file.name,attachment_type:file.type||"application/octet-stream",attachment_size:file.size}).select("id,sender_id,body,created_at,attachment_path,attachment_name,attachment_type,attachment_size").single();
  if(error){setNotice(error.message);await supabase.storage.from("chera-community-files").remove([path])}
  else if(data){setMessages(old=>old.some(m=>m.id===data.id)?old:[...old,{...data,display_name:members.find(m=>m.user_id===userId)?.display_name,username:members.find(m=>m.user_id===userId)?.username}])}
  setUploadingFile(false);setFileInputKey(x=>x+1);
 }
 function insertEmoji(emoji:string){setBody(old=>old+emoji);setShowEmojiPicker(false)}
 function attachmentUrl(path:string){return supabase?.storage.from("chera-community-files").getPublicUrl(path).data.publicUrl||""}
async function saveServerSettings(e:FormEvent){
  e.preventDefault();
  if(!supabase||!community||!isCommunityOwner||!serverName.trim())return;
  setSavingServer(true);setNotice("");
  const {data,error}=await supabase.from("communities").update({name:serverName.trim().slice(0,60),description:serverDescription.trim().slice(0,240),is_public:serverPublic}).eq("id",community.id).select("id,name,description,slug,is_verified,is_public,owner_id").single();
  if(error)setNotice(error.message);else{setCommunity(data as Community);setShowServerSettings(false);setNotice(text("تنظیمات سرور ذخیره شد.","Server settings saved."));}
  setSavingServer(false);
 }
 async function createChannel(e:FormEvent){
  e.preventDefault();const name=newChannel.trim().toLowerCase().replace(/[^a-z0-9-]/g,"-").replace(/-+/g,"-");
  if(!supabase||!community||!name||!isCommunityOwner)return;
  const {data,error}=await supabase.from("community_channels").insert({community_id:community.id,name,channel_type:"text",position:channels.length}).select("id,community_id,name,channel_type,position").single();
  if(error)setNotice(error.message);else{setChannels(old=>[...old,data as Channel]);setChannelId(data.id);setNewChannel("");setShowCreate(false)}
 }
 async function signOut(){await supabase?.auth.signOut();router.replace("/login")}
 const roleLabel=(role:string)=>role==="owner"?"OWNER":role==="admin"?"ADMIN":"MEMBER";
 function switchToCommunity(){setActivePanel(null);setMobilePane("channels");setServerSwitching(true);window.setTimeout(()=>setServerSwitching(false),420)}
 const sortedMembers=useMemo(()=>members.slice().sort((a,b)=>(a.display_name||a.username||"").localeCompare(b.display_name||b.username||"")),[members]);

 async function openCommunity(next:Community){
  if(!supabase||!userId)return;
  setNotice("");setCommunity(next);setServerName(next.name);setServerDescription(next.description||"");setServerPublic(next.is_public);setChannels([]);setMembers([]);setMessages([]);setChannelId("");setShowDirectory(false);setShowCreateCommunity(false);setShowServerSettings(false);setMobilePane("channels");setActivePanel(null);setServerSwitching(true);window.setTimeout(()=>setServerSwitching(false),420);
  const [ch,mem]=await Promise.all([
   supabase.from("community_channels").select("id,community_id,name,channel_type,position").eq("community_id",next.id).order("position"),
   supabase.from("community_members").select("user_id,member_role").eq("community_id",next.id).limit(150)
  ]);
  if(ch.error){setNotice(ch.error.message);return}
  const rows=(ch.data??[]) as Channel[];setChannels(rows);setChannelId(rows.find(x=>x.channel_type==="text")?.id||rows[0]?.id||"");
  const memberRows=(mem.data??[]) as Member[];const ids=memberRows.map(x=>x.user_id);
  if(ids.length){const {data:profiles}=await supabase.from("profiles").select("id,display_name,username,is_verified,avatar_path").in("id",ids);const map=new Map((profiles??[]).map((x:any)=>[x.id,x]));setMembers(memberRows.map(m=>({...m,display_name:map.get(m.user_id)?.display_name,username:map.get(m.user_id)?.username,is_verified:map.get(m.user_id)?.is_verified,avatar_path:map.get(m.user_id)?.avatar_path})))}
 }
 async function createCommunity(e:FormEvent){
  e.preventDefault();const name=newCommunityName.trim();if(!supabase||!userId||name.length<3||communityBusy)return;
  setCommunityBusy(true);setNotice("");
  const slug=name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,36)+"-"+crypto.randomUUID().slice(0,6);
  const {data,error}=await supabase.from("communities").insert({name:name.slice(0,60),slug,description:newCommunityDescription.trim().slice(0,240),owner_id:userId,is_public:true}).select("id,name,description,slug,is_verified,is_public,owner_id,created_at").single();
  if(error){setNotice(error.message);setCommunityBusy(false);return}
  const {error:memberError}=await supabase.from("community_members").insert({community_id:data.id,user_id:userId,member_role:"member"});
  if(memberError){setNotice(memberError.message);setCommunityBusy(false);return}
  const {error:channelError}=await supabase.from("community_channels").insert({community_id:data.id,name:"general",channel_type:"text",position:0});
  if(channelError){setNotice(channelError.message);setCommunityBusy(false);return}
  const created=data as Community;setCommunities(old=>[created,...old]);setJoinedCommunityIds(old=>[...old,created.id]);setNewCommunityName("");setNewCommunityDescription("");setCommunityBusy(false);await openCommunity(created);
 }
 async function joinCommunity(target:Community){
  if(!supabase||!userId||communityBusy)return;
  setCommunityBusy(true);const {error}=await supabase.from("community_members").insert({community_id:target.id,user_id:userId,member_role:"member"});
  if(error&&!String(error.message).toLowerCase().includes("duplicate")){setNotice(error.message);setCommunityBusy(false);return}
  setJoinedCommunityIds(old=>old.includes(target.id)?old:[...old,target.id]);setCommunityBusy(false);await openCommunity(target);
 }
 async function showProfile(id:string){
  if(!supabase)return;const {data,error}=await supabase.from("profiles").select("id,username,display_name,bio,avatar_path,is_verified").eq("id",id).maybeSingle();
  if(error){setNotice(error.message);return}if(data){setSelectedProfile(data as PublicProfile);setProfileAvatar(data.avatar_path?supabase.storage.from("avatars").getPublicUrl(data.avatar_path).data.publicUrl:"")}
 }


 if(loading)return <main className="communityLoading" dir={fa?"rtl":"ltr"}><div className="communityLoadingBackdrop"><i/><i/><i/></div><section className="communityLoadingCard"><div className="communityLoadingBrand"><span>✦</span><b>CHERA</b><span className="christmasEdition">Christmas Edition</span><small>COMMUNITY</small></div><div className="communityLoadingOrb"><div className="communityLoadingRing"/><div className="communityLoadingCore"><span>✦</span></div><i/><i/><i/></div><div className="communityLoadingCopy"><span className="communityLoadingEyebrow">{text("یک جمع، هزار گفت‌وگو","ONE COMMUNITY · MANY STORIES")}</span><h1>{text("داریم فضا رو برات آماده می‌کنیم","Your people are just around the corner")}</h1><p>{text("اتصال به کامیونیتی CHERA…","Connecting you to the CHERA community…")}</p></div><div className="communityLoadingProgress"><span/><span/><span/></div><small className="communityLoadingFoot">{text("لحظه‌ای صبر کن","JUST A MOMENT")}</small></section></main>;
 return <main className={"communityPage "+(languageSwitching?"languageSwitching":"")} dir={fa?"rtl":"ltr"}>
  <header className="communityTop"><a className="communityBrand" href="/"><span>✦</span> CHERA <span className="christmasEdition">Christmas Edition</span> <small>COMMUNITY</small></a><div className="communityTopActions"><button type="button" className="communityBack mobileHideAction" onClick={()=>setActivePanel("messages")}><span className="communityTopIcon"><MessageCircle size={15}/></span><span className="communityBackLabel">{text("پیام‌ها","Messages")}</span></button><button type="button" className="communityBack mobileHideAction" onClick={()=>setActivePanel("settings")}><span className="communityTopIcon"><UserCircle size={15}/></span><span className="communityBackLabel">{text("تنظیمات","Settings")}</span></button><a href="/submit" className="communityBack"><span className="communityTopIcon"><Film size={15}/></span><span className="communityBackLabel">{text("ارسال فیلم","Submit a film")}</span></a><a href="/app" className="communityBack mobileHideAction"><span className="communityTopIcon"><Film size={15}/></span><span className="communityBackLabel">{text("اتاق تماشا","Watch room")}</span></a>{isAdmin&&<a href="/admin" className="communityBack mobileHideAction"><span className="communityTopIcon"><ShieldCheck size={15}/></span><span className="communityBackLabel">{text("مدیریت","Admin")}</span></a>}<button className="communityIcon languageToggleButton" onClick={()=>{const next=fa?"en":"fa";setLanguageSwitching(true);setLang(next);localStorage.setItem("chera-language",next);document.documentElement.lang=next;document.documentElement.dir=next==="fa"?"rtl":"ltr";window.setTimeout(()=>setLanguageSwitching(false),720)}} aria-label="Language"><span className="communityIconGlyph"><Languages size={17}/></span></button><button className="communityIcon" onClick={()=>void signOut()} aria-label="Sign out"><span className="communityIconGlyph"><LogOut size={17}/></span></button></div></header>
  <div className={"communityWorkspace "+(mobilePane==="chat"?"mobileChat":"mobileChannels")} dir="ltr">
   <aside className="communityServers"><button className="communityDmButton" type="button" onClick={()=>setActivePanel("messages")} aria-label={text("پیام‌های خصوصی","Direct messages")} title={text("پیام‌های خصوصی","Direct messages")}><MessageCircle size={20}/></button><i/><a className="communityServerHome" href="/app"><Film size={21}/></a><i/><button className="communityServer active" type="button" title={community?.name||"CHERA"} aria-label={community?.name||"CHERA"} onClick={switchToCommunity}>{(community?.name||"C").slice(0,1).toUpperCase()}</button>{communities.filter(x=>joinedCommunityIds.includes(x.id)&&x.id!==community?.id).slice(0,12).map(x=><button key={x.id} className={"communityServer"+(community?.id===x.id?" active":"")} type="button" title={x.name} aria-label={x.name} onClick={()=>void openCommunity(x)}>{x.name.slice(0,1).toUpperCase()}</button>)}<button className="communityServer add" title={text("ساخت سرور","Create server")} aria-label={text("ساخت سرور","Create server")} onClick={()=>{setShowDirectory(false);setShowCreateCommunity(true)}}><Plus size={19}/></button><button className="communityDirectoryButton" title={text("کشف سرورها","Discover servers")} aria-label={text("کشف سرورها","Discover servers")} onClick={()=>{setShowCreateCommunity(false);setShowDirectory(true)}}><Compass size={20}/></button></aside>
   <aside className="communityChannels" dir={fa?"rtl":"ltr"}>
    <div className="communityServerHead"><div className="communityServerTitleBlock"><strong>{community?.name||"CHERA Community"} {community?.is_verified&&<BadgeCheck className="cheraVerifiedBadge" size={18} strokeWidth={2.8} aria-label="Verified community"/>}</strong><small>{text("فضای رسمی تماشاگرها","Official viewer space")}</small></div><div className="communityServerHeadActions">{isCommunityOwner&&<button className="communityServerGear" type="button" title={text("تنظیمات سرور","Server settings")} aria-label={text("تنظیمات سرور","Server settings")} onClick={()=>{setShowDirectory(false);setShowCreateCommunity(false);setShowServerSettings(v=>!v)}}><Settings size={17}/></button>}<Sparkles size={17}/></div></div>
    <div className="communityWelcome"><span>{text("به جمع ما خوش اومدی","WELCOME IN")}</span><p>{community?.description}</p></div>
    <div className="communitySectionLabel">{text("کانال‌های متنی","TEXT CHANNELS")}{isCommunityOwner&&<button onClick={()=>setShowCreate(v=>!v)} aria-label="Create channel"><Plus size={15}/></button>}</div>
    {channels.filter(c=>c.channel_type==="text").map(c=><button key={c.id} className={"communityChannel "+(channelId===c.id?"selected":"")} onClick={()=>{setChannelId(c.id);setMobilePane("chat")}}><Hash size={16}/><span>{c.name}</span></button>)}
    <div className="communitySectionLabel">{text("اتاق‌های صوتی","VOICE ROOMS")}</div>
    {channels.filter(c=>c.channel_type==="voice").map(c=><div key={c.id} className="communityChannel voice"><Volume2 size={16}/><span>{c.name}</span><small>{text("به‌زودی","SOON")}</small></div>)}
    {showCreate&&<form className="communityCreate" onSubmit={e=>void createChannel(e)}><input value={newChannel} onChange={e=>setNewChannel(e.target.value)} placeholder={text("نام کانال","channel-name")} maxLength={32}/><button disabled={!newChannel.trim()}><Plus size={14}/></button></form>}
    <button className="communityProfile" type="button" onClick={()=>setActivePanel("settings")}><div className="communityAvatar">{myProfile.avatar_path?<img src={supabase?.storage.from("avatars").getPublicUrl(myProfile.avatar_path).data.publicUrl} alt=""/>:(myProfile.display_name||myProfile.username||"P").slice(0,1).toUpperCase()}</div><div><strong>{myProfile.display_name||myProfile.username||text("پروفایل من","My profile")}</strong><small>{text("مشاهده و ویرایش پروفایل","View and edit profile")}</small></div><span className="communityOnlineDot"/></button>
   </aside>
   <section className={"communityChat"+(serverSwitching?" serverSwitching":"")} dir={fa?"rtl":"ltr"}>
    <div className="communityChatTop"><div><button className="communityMobileBack" type="button" onClick={()=>setMobilePane("channels")} aria-label={text("بازگشت به کانال‌ها","Back to channels")}><span>‹</span></button><div className="communityHash"><Hash size={21}/></div><div><h1>{current?.name||"general"}</h1><p>{text("گفت‌وگوی زنده‌ی اعضای CHERA","A live chat for the CHERA community")}</p></div></div><div className="communityChatStats"><Users size={16}/>{members.length} {text("عضو","members")}</div></div>
    <div className="communityTopic"><Sparkles size={15}/>{text("اینجا درباره فیلم‌ها، اکران‌های بعدی و پیشنهادهای تماشا صحبت کنید.","Talk movies, upcoming premieres and what everyone should watch next.")}</div>
    <div className="communityMessages">
     <div className="communityChannelIntro"><div className="communityBigHash"><Hash size={30}/></div><h2>{current?.name||"general"}</h2><p>{text("این شروع کانال است. اولین پیام را بفرست!","This is the beginning of this channel. Send the first message!")}</p></div>
     {messages.map(m=><article className="communityMessage" key={m.id}><button type="button" className="communityMessageAvatar" onClick={()=>void showProfile(m.sender_id)}>{m.avatar_path?<img src={supabase?.storage.from("avatars").getPublicUrl(m.avatar_path).data.publicUrl} alt=""/>:(m.display_name||m.username||"U").slice(0,1).toUpperCase()}</button><div className="communityMessageContent"><div><button type="button" className="communityMessageProfileLink" onClick={()=>void showProfile(m.sender_id)}><strong>{m.display_name||m.username||(m.sender_id===userId?text("شما","You"):text("عضو","Member"))} {m.is_verified&&<BadgeCheck className="cheraVerifiedBadge" size={14} aria-label="Verified user"/>}</strong></button><time>{new Date(m.created_at).toLocaleString()}</time></div><>{m.body&&<p>{m.body}</p>}{m.attachment_path&&<div className="communityAttachmentCard">{m.attachment_type?.startsWith("video/")?<div className="communityVideoFrame"><video controls playsInline preload="metadata" src={attachmentUrl(m.attachment_path)} aria-label={m.attachment_name||"Shared video"}/></div>:m.attachment_type?.startsWith("image/")?<a className="communityImageAttachment" href={attachmentUrl(m.attachment_path)} target="_blank" rel="noreferrer"><img src={attachmentUrl(m.attachment_path)} alt={m.attachment_name||"Shared image"}/></a>:m.attachment_type?.startsWith("audio/")?<audio className="communityAudioAttachment" controls src={attachmentUrl(m.attachment_path)}/>:<a className="communityFileAttachment" href={attachmentUrl(m.attachment_path)} target="_blank" rel="noreferrer" download={m.attachment_name||undefined}><FileText size={22}/><span><b>{m.attachment_name||"File"}</b><small>{m.attachment_size?Math.max(1,Math.round(m.attachment_size/1024))+" KB":"Attachment"}</small></span><Play size={15}/></a>}</div>}</></div></article>)}
    </div>
    <form className="communityComposer" onSubmit={e=>void send(e)}><span className="communityComposerHash"><Hash size={18}/></span><input value={body} onChange={e=>setBody(e.target.value)} maxLength={2000} placeholder={uploadingFile?text("در حال ارسال فایل…","Uploading file…"):text("پیام در #"+(current?.name||"general"),"Message #"+(current?.name||"general"))}/><div className="communityComposerTools"><label className={"communityToolButton communityFileButton "+(uploadingFile?"isUploading":"")} title={text("ارسال فایل","Attach file")}><input key={fileInputKey} type="file" onChange={e=>{const f=e.target.files?.[0];if(f)void uploadChannelFile(f)}} disabled={uploadingFile}/><Plus size={20}/></label><div className="communityEmojiWrap"><button type="button" className="communityToolButton" aria-label={text("انتخاب ایموجی","Choose emoji")} onClick={()=>setShowEmojiPicker(v=>!v)}><Smile size={19}/></button>{showEmojiPicker&&<div className="communityEmojiPicker" dir="ltr"><div className="communityEmojiPickerHead">{text("ایموجی‌ها","EMOJI")}</div><div className="communityEmojiGrid">{emojiChoices.map((emoji,i)=><button type="button" key={i} onClick={()=>insertEmoji(emoji)}>{emoji}</button>)}</div></div>}</div></div><button className="communitySendButton" disabled={(!body.trim()&&uploadingFile)||!body.trim()||busy} aria-label="Send"><Send size={18}/></button></form>
    {notice&&<p className="communityNotice">{notice}</p>}
   </section>
   <aside className="communityMembers"><div className="communityMembersHead"><strong>{text("اعضا","MEMBERS")}</strong><span>{members.length}</span></div><div className="communityMemberGroup">{text("اعضای کامیونیتی","COMMUNITY MEMBERS")}</div>{sortedMembers.map(m=><div className="communityMember" key={m.user_id}><button type="button" className="communityAvatar" onClick={()=>void showProfile(m.user_id)}>{m.avatar_path?<img src={supabase?.storage.from("avatars").getPublicUrl(m.avatar_path).data.publicUrl} alt=""/>:(m.display_name||m.username||"U").slice(0,1).toUpperCase()}</button><div><button type="button" className="communityMessageProfileLink" onClick={()=>void showProfile(m.user_id)}><strong>{m.display_name||m.username||"Viewer"} {m.is_verified&&<BadgeCheck className="cheraVerifiedBadge" size={17} strokeWidth={2.8} aria-label="Verified user"/>}</strong></button><small>{roleLabel(m.member_role)}</small></div><i/></div>)}</aside>
  </div>

  {showCreateCommunity&&<div className="communityServerSettingsLayer" dir={fa?"rtl":"ltr"}><form className="communityServerSettings" onSubmit={e=>void createCommunity(e)}><header><div><small>CHERA · NEW COMMUNITY</small><h2>{text("ساخت سرور جدید","Create a server")}</h2></div><button type="button" onClick={()=>setShowCreateCommunity(false)} aria-label="Close"><X size={18}/></button></header><label>{text("نام سرور","Server name")}<input value={newCommunityName} onChange={e=>setNewCommunityName(e.target.value)} maxLength={60} minLength={3} required/></label><label>{text("توضیحات","Description")}<textarea value={newCommunityDescription} onChange={e=>setNewCommunityDescription(e.target.value)} maxLength={240}/></label><button className="communityServerSave" disabled={communityBusy||newCommunityName.trim().length<3}><Plus size={16}/>{communityBusy?text("در حال ساخت…","Creating…"):text("ساخت سرور","Create server")}</button></form></div>}
  {showDirectory&&<div className="communityServerSettingsLayer" dir={fa?"rtl":"ltr"}><section className="communityServerSettings communityDirectoryPanel"><header><div><small>CHERA · DISCOVER</small><h2>{text("کشف کامیونیتی‌ها","Discover communities")}</h2></div><button type="button" onClick={()=>setShowDirectory(false)} aria-label="Close"><X size={18}/></button></header><div className="communityDirectoryList">{communities.filter(c=>c.is_public).map(c=><article key={c.id} className="communityDirectoryItem"><span className="communityDirectoryAvatar">{c.name.slice(0,1).toUpperCase()}</span><div><b>{c.name} {c.is_verified&&<BadgeCheck className="cheraVerifiedBadge" size={15}/>}</b><small>{c.description||text("بدون توضیحات","No description")}</small></div>{joinedCommunityIds.includes(c.id)?<button onClick={()=>void openCommunity(c)}>{text("باز کردن","Open")}</button>:<button disabled={communityBusy} onClick={()=>void joinCommunity(c)}>{text("جوین","Join")}</button>}</article>)}</div></section></div>}
  {selectedProfile&&<div className="communityServerSettingsLayer profileModalLayer" dir={fa?"rtl":"ltr"} onClick={()=>setSelectedProfile(null)}><section className="communityProfileModal" onClick={e=>e.stopPropagation()}><button className="communityProfileModalClose" onClick={()=>setSelectedProfile(null)}><X size={18}/></button><div className="communityProfileHero">{profileAvatar?<img src={profileAvatar} alt=""/>:<span>{(selectedProfile.display_name||selectedProfile.username||"U").slice(0,1).toUpperCase()}</span>}</div><h2>{selectedProfile.display_name||selectedProfile.username||"CHERA Member"} {selectedProfile.is_verified&&<BadgeCheck className="cheraVerifiedBadge" size={18}/>}</h2><p>@{selectedProfile.username||"member"}</p><div className="communityProfileBio">{selectedProfile.bio||text("هنوز بیویی ثبت نکرده.","No bio yet.")}</div><button className="communityServerSave" onClick={()=>setSelectedProfile(null)}>{text("بستن","Close profile")}</button></section></div>}
  {showServerSettings&&<div className="communityServerSettingsLayer" dir={fa?"rtl":"ltr"}><form className="communityServerSettings" onSubmit={e=>void saveServerSettings(e)}><header><div><small>CHERA · SERVER CONTROL</small><h2>{text("تنظیمات سرور","Server settings")}</h2></div><button type="button" onClick={()=>setShowServerSettings(false)} aria-label="Close"><X size={18}/></button></header><label>{text("نام سرور","Server name")}<input value={serverName} onChange={e=>setServerName(e.target.value)} maxLength={60} required/></label><label>{text("توضیحات سرور","Server description")}<textarea value={serverDescription} onChange={e=>setServerDescription(e.target.value)} maxLength={240}/></label><label className="communityServerVisibility"><span><b>{text("سرور عمومی","Public server")}</b><small>{text("اعضا می‌توانند سرور را پیدا کنند.","Allow members to discover this server.")}</small></span><input type="checkbox" checked={serverPublic} onChange={e=>setServerPublic(e.target.checked)}/></label><button className="communityServerSave" disabled={savingServer||!serverName.trim()}><Save size={16}/>{savingServer?text("در حال ذخیره…","Saving…"):text("ذخیره تنظیمات","Save changes")}</button></form></div>}
  {activePanel&&<div className={"communityPanelLayer "+(activePanel==="messages"?"messagesLayer":"settingsLayer")} key={activePanel}>{activePanel==="settings"?<AccountPanel onClose={()=>setActivePanel(null)}/>:<DirectMessagesPanel onClose={()=>setActivePanel(null)}/>}</div>}
 </main>;
}
