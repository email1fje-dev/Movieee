"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { AccountPanel, DirectMessagesPanel } from "./panels";
import { Hash, Volume2, Plus, Send, Users, Film, Languages, LogOut, Sparkles, ShieldCheck, MessageCircle, UserCircle, BadgeCheck, Settings, X, Save, Compass, Camera, Crown, UserRound } from "lucide-react";

type Community={id:string;name:string;description:string;slug:string;is_verified:boolean;is_public:boolean;owner_id:string;created_at?:string};
type Channel={id:string;community_id:string;name:string;channel_type:string;position:number};
type Member={user_id:string;member_role:string;display_name?:string;username?:string;is_verified?:boolean};
type Message={id:string;sender_id:string;body:string;created_at:string;display_name?:string;username?:string;is_verified?:boolean;avatar_path?:string};
type PublicProfile={id:string;username:string|null;display_name:string|null;bio:string|null;avatar_path:string|null;is_verified:boolean};

export default function CommunityPage(){
 const router=useRouter();
 const [userId,setUserId]=useState("");
 const [isAdmin,setIsAdmin]=useState(false);
 const [isOwner,setIsOwner]=useState(false);
 const [community,setCommunity]=useState<Community|null>(null);
 const [communities,setCommunities]=useState<Community[]>([]);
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
  const {data,error}=await supabase.from("messages").select("id,sender_id,body,created_at").eq("community_id",community.id).eq("channel_id",cid).order("created_at",{ascending:true}).limit(150);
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
  const {data:c,error:cError}=await supabase.from("communities").select("id,name,description,slug,is_verified,is_public,owner_id,created_at").eq("slug","chera-community").single();
  if(cError||!c){setNotice(cError?.message||"Community not found");setLoading(false);return;}
  setCommunity(c as Community);setServerName(c.name);setServerDescription(c.description||"");setServerPublic(c.is_public);
  const {data:directory}=await supabase.from("communities").select("id,name,description,slug,is_verified,is_public,owner_id,created_at").eq("is_public",true).order("created_at",{ascending:false}).limit(100);
  setCommunities((directory??[]) as Community[]);
  const [membershipResult,ch,mem]=await Promise.all([
   supabase.from("community_members").select("user_id").eq("community_id",c.id).eq("user_id",user.id).maybeSingle(),
   supabase.from("community_channels").select("id,community_id,name,channel_type,position").eq("community_id",c.id).order("position"),
   supabase.from("community_members").select("user_id,member_role").eq("community_id",c.id).limit(100)
  ]);
  if(!membershipResult.data){
   const {error:joinError}=await supabase.from("community_members").insert({community_id:c.id,user_id:user.id,member_role:"member"});
   if(joinError)setNotice(joinError.message);
  }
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
    setMembers(memberRows.map(m=>({...m,display_name:map.get(m.user_id)?.display_name,username:map.get(m.user_id)?.username,is_verified:map.get(m.user_id)?.is_verified})));
   });
  }
 },[router]);

 useEffect(()=>{void load()},[load]);
 useEffect(()=>{
  if(!supabase||!community||!channelId)return;
  void loadMessages(channelId);
  const ch=supabase.channel("chera-community-"+channelId)
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages",filter:"community_id=eq."+community.id},payload=>{
    if((payload.new as any)?.channel_id===channelId){const incoming=payload.new as Message;setMessages(old=>old.some(m=>m.id===incoming.id)?old:[...old,incoming]);}
   }).subscribe();
  return()=>{void supabase!.removeChannel(ch)};
 },[community,channelId,loadMessages]);

 async function send(e:FormEvent){
  e.preventDefault();const clean=body.trim();
  if(!supabase||!community||!channelId||!clean||busy)return;
  setBusy(true);
  const {data,error}=await supabase.from("messages").insert({community_id:community.id,channel_id:channelId,sender_id:userId,body:clean}).select("id,sender_id,body,created_at").single();
  if(error)setNotice(error.message);else{setBody("");if(data)setMessages(old=>old.some(m=>m.id===data.id)?old:[...old,{...data,display_name:members.find(m=>m.user_id===userId)?.display_name,username:members.find(m=>m.user_id===userId)?.username}]);}
  setBusy(false);
 }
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

 if(loading)return <main className="communityLoading" dir={fa?"rtl":"ltr"}><div className="communityLoadingBackdrop"><i/><i/><i/></div><section className="communityLoadingCard"><div className="communityLoadingBrand"><span>✦</span><b>CHERA</b><small>COMMUNITY</small></div><div className="communityLoadingOrb"><div className="communityLoadingRing"/><div className="communityLoadingCore"><span>✦</span></div><i/><i/><i/></div><div className="communityLoadingCopy"><span className="communityLoadingEyebrow">{text("یک جمع، هزار گفت‌وگو","ONE COMMUNITY · MANY STORIES")}</span><h1>{text("داریم فضا رو برات آماده می‌کنیم","Your people are just around the corner")}</h1><p>{text("اتصال به کامیونیتی CHERA…","Connecting you to the CHERA community…")}</p></div><div className="communityLoadingProgress"><span/><span/><span/></div><small className="communityLoadingFoot">{text("لحظه‌ای صبر کن","JUST A MOMENT")}</small></section></main>;
 return <main className={"communityPage "+(languageSwitching?"languageSwitching":"")} dir={fa?"rtl":"ltr"}>
  <header className="communityTop"><a className="communityBrand" href="/"><span>✦</span> CHERA <small>COMMUNITY</small></a><div className="communityTopActions"><button type="button" className="communityBack mobileHideAction" onClick={()=>setActivePanel("messages")}><MessageCircle size={15}/>{text("پیام‌ها","Messages")}</button><button type="button" className="communityBack mobileHideAction" onClick={()=>setActivePanel("settings")}><UserCircle size={15}/>{text("تنظیمات","Settings")}</button><a href="/app" className="communityBack mobileHideAction"><Film size={15}/>{text("اتاق تماشا","Watch room")}</a>{isAdmin&&<a href="/admin" className="communityBack mobileHideAction"><ShieldCheck size={15}/>{text("مدیریت","Admin")}</a>}<button className="communityIcon" onClick={()=>{setLanguageSwitching(true);setLang(fa?"en":"fa");window.setTimeout(()=>setLanguageSwitching(false),720)}} aria-label="Language"><Languages size={17}/></button><button className="communityIcon" onClick={()=>void signOut()} aria-label="Sign out"><LogOut size={17}/></button></div></header>
  <div className={"communityWorkspace "+(mobilePane==="chat"?"mobileChat":"mobileChannels")+(serverSwitching?" serverSwitching":"")} dir="ltr">
   <aside className="communityServers"><button className="communityDmButton" type="button" onClick={()=>setActivePanel("messages")} aria-label={text("پیام‌های خصوصی","Direct messages")} title={text("پیام‌های خصوصی","Direct messages")}><MessageCircle size={20}/></button><i/><a className="communityServerHome" href="/app"><Film size={21}/></a><i/><button className="communityServer active" type="button" title="CHERA Community" aria-label="Switch to CHERA Community" onClick={switchToCommunity}>C</button><button className="communityServer add" title="More communities"><Plus size={19}/></button></aside>
   <aside className="communityChannels" dir={fa?"rtl":"ltr"}>
    <div className="communityServerHead"><div className="communityServerTitleBlock"><strong>{community?.name||"CHERA Community"} {community?.is_verified&&<BadgeCheck className="cheraVerifiedBadge" size={18} strokeWidth={2.8} aria-label="Verified community"/>}</strong><small>{text("فضای رسمی تماشاگرها","Official viewer space")}</small></div><div className="communityServerHeadActions">{isCommunityOwner&&<button className="communityServerGear" type="button" title={text("تنظیمات سرور","Server settings")} aria-label={text("تنظیمات سرور","Server settings")} onClick={()=>setShowServerSettings(v=>!v)}><Settings size={17}/></button>}<Sparkles size={17}/></div></div>
    <div className="communityWelcome"><span>{text("به جمع ما خوش اومدی","WELCOME IN")}</span><p>{community?.description}</p></div>
    <div className="communitySectionLabel">{text("کانال‌های متنی","TEXT CHANNELS")}{isCommunityOwner&&<button onClick={()=>setShowCreate(v=>!v)} aria-label="Create channel"><Plus size={15}/></button>}</div>
    {channels.filter(c=>c.channel_type==="text").map(c=><button key={c.id} className={"communityChannel "+(channelId===c.id?"selected":"")} onClick={()=>{setChannelId(c.id);setMobilePane("chat")}}><Hash size={16}/><span>{c.name}</span></button>)}
    <div className="communitySectionLabel">{text("اتاق‌های صوتی","VOICE ROOMS")}</div>
    {channels.filter(c=>c.channel_type==="voice").map(c=><div key={c.id} className="communityChannel voice"><Volume2 size={16}/><span>{c.name}</span><small>{text("به‌زودی","SOON")}</small></div>)}
    {showCreate&&<form className="communityCreate" onSubmit={e=>void createChannel(e)}><input value={newChannel} onChange={e=>setNewChannel(e.target.value)} placeholder={text("نام کانال","channel-name")} maxLength={32}/><button disabled={!newChannel.trim()}><Plus size={14}/></button></form>}
    <button className="communityProfile" type="button" onClick={()=>setActivePanel("settings")}><div className="communityAvatar">{(members.find(m=>m.user_id===userId)?.display_name||"Y").slice(0,1).toUpperCase()}</div><div><strong>{members.find(m=>m.user_id===userId)?.display_name||text("شما","You")} {members.find(m=>m.user_id===userId)?.is_verified&&<BadgeCheck className="cheraVerifiedBadge" size={16} strokeWidth={2.8} aria-label="Verified user"/>}</strong><small>{text("عضو کامیونیتی","Community member")}</small></div><span className="communityOnlineDot"/></button>
   </aside>
   <section className="communityChat" dir={fa?"rtl":"ltr"}>
    <div className="communityChatTop"><div><button className="communityMobileBack" type="button" onClick={()=>setMobilePane("channels")} aria-label={text("بازگشت به کانال‌ها","Back to channels")}><span>‹</span></button><div className="communityHash"><Hash size={21}/></div><div><h1>{current?.name||"general"}</h1><p>{text("گفت‌وگوی زنده‌ی اعضای CHERA","A live chat for the CHERA community")}</p></div></div><div className="communityChatStats"><Users size={16}/>{members.length} {text("عضو","members")}</div></div>
    <div className="communityTopic"><Sparkles size={15}/>{text("اینجا درباره فیلم‌ها، اکران‌های بعدی و پیشنهادهای تماشا صحبت کنید.","Talk movies, upcoming premieres and what everyone should watch next.")}</div>
    <div className="communityMessages">
     <div className="communityChannelIntro"><div className="communityBigHash"><Hash size={30}/></div><h2>{current?.name||"general"}</h2><p>{text("این شروع کانال است. اولین پیام را بفرست!","This is the beginning of this channel. Send the first message!")}</p></div>
     {messages.map(m=><article className="communityMessage" key={m.id}><div className="communityMessageAvatar">{(m.display_name||m.username||"U").slice(0,1).toUpperCase()}</div><div className="communityMessageContent"><div><strong>{m.display_name||m.username||(m.sender_id===userId?text("شما","You"):text("عضو","Member"))} {m.is_verified&&<BadgeCheck className="cheraVerifiedBadge" size={14} aria-label="Verified user"/>}</strong><time>{new Date(m.created_at).toLocaleString()}</time></div><p>{m.body}</p></div></article>)}
    </div>
    <form className="communityComposer" onSubmit={e=>void send(e)}><span><Hash size={18}/></span><input value={body} onChange={e=>setBody(e.target.value)} maxLength={2000} placeholder={text("پیام در #"+(current?.name||"general"),"Message #"+(current?.name||"general"))}/><button disabled={!body.trim()||busy} aria-label="Send"><Send size={18}/></button></form>
    {notice&&<p className="communityNotice">{notice}</p>}
   </section>
   <aside className="communityMembers"><div className="communityMembersHead"><strong>{text("اعضا","MEMBERS")}</strong><span>{members.length}</span></div><div className="communityMemberGroup">{text("اعضای کامیونیتی","COMMUNITY MEMBERS")}</div>{sortedMembers.map(m=><div className="communityMember" key={m.user_id}><div className="communityAvatar">{(m.display_name||m.username||"U").slice(0,1).toUpperCase()}</div><div><strong>{m.display_name||m.username||"Viewer"} {m.is_verified&&<BadgeCheck className="cheraVerifiedBadge" size={17} strokeWidth={2.8} aria-label="Verified user"/>}</strong><small>{roleLabel(m.member_role)}</small></div><i/></div>)}</aside>
  </div>
  {showServerSettings&&<div className="communityServerSettingsLayer" dir={fa?"rtl":"ltr"}><form className="communityServerSettings" onSubmit={e=>void saveServerSettings(e)}><header><div><small>CHERA · SERVER CONTROL</small><h2>{text("تنظیمات سرور","Server settings")}</h2></div><button type="button" onClick={()=>setShowServerSettings(false)} aria-label="Close"><X size={18}/></button></header><label>{text("نام سرور","Server name")}<input value={serverName} onChange={e=>setServerName(e.target.value)} maxLength={60} required/></label><label>{text("توضیحات سرور","Server description")}<textarea value={serverDescription} onChange={e=>setServerDescription(e.target.value)} maxLength={240}/></label><label className="communityServerVisibility"><span><b>{text("سرور عمومی","Public server")}</b><small>{text("اعضا می‌توانند سرور را پیدا کنند.","Allow members to discover this server.")}</small></span><input type="checkbox" checked={serverPublic} onChange={e=>setServerPublic(e.target.checked)}/></label><button className="communityServerSave" disabled={savingServer||!serverName.trim()}><Save size={16}/>{savingServer?text("در حال ذخیره…","Saving…"):text("ذخیره تنظیمات","Save changes")}</button></form></div>}
  {activePanel&&<div className={"communityPanelLayer "+(activePanel==="messages"?"messagesLayer":"settingsLayer")} key={activePanel}>{activePanel==="settings"?<AccountPanel onClose={()=>setActivePanel(null)}/>:<DirectMessagesPanel onClose={()=>setActivePanel(null)}/>}</div>}
 </main>;
}
