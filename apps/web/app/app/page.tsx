"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { CalendarClock, Check, Clock3, Film, Languages, LogOut, MessageCircle, Pause, Play, Send, Settings2, Volume2, VolumeX, Maximize2, Expand, Ticket } from "lucide-react";

type Screening = { id:string; movie_id:string|null; movie_title:string; starts_at:string; ends_at:string|null; status:string; announcement:string; cinema_slug:string };
type WatchState = { screening_id:string; media_time_seconds:number; is_playing:boolean; updated_at:string; updated_by:string|null };
type ChatMessage = { id:string; user_id:string; body:string; created_at:string; profiles?:{display_name?:string;username?:string}|null };

const fmt = (seconds:number) => {
  const s = Math.max(0, Math.floor(seconds));
  return [Math.floor(s/3600), Math.floor((s%3600)/60), s%60].map((n,i)=>i===0?String(n).padStart(2,"0"):String(n).padStart(2,"0")).join(":");
};

export default function WatchTogetherPage(){
  const router=useRouter();
  const videoRef=useRef<HTMLVideoElement>(null);
  const autoStartedRef=useRef("");
  const programmaticSeekRef=useRef(false);
  const chatEndRef=useRef<HTMLDivElement>(null);
  const [userId,setUserId]=useState("");
  const [email,setEmail]=useState("");
  const [isAdmin,setIsAdmin]=useState(false);
  const [checking,setChecking]=useState(true);
  const [lang,setLang]=useState<"fa"|"en">("fa");
  const [screenings,setScreenings]=useState<Screening[]>([]);
  const [selected,setSelected]=useState("");
  const [videoUrl,setVideoUrl]=useState("");
  const [watch,setWatch]=useState<WatchState|null>(null);
  const [ticketAccessFor,setTicketAccessFor]=useState("");
  const [ticketCode,setTicketCode]=useState("");
  const [ticketError,setTicketError]=useState("");
  const [expanded,setExpanded]=useState(false);
  const [messages,setMessages]=useState<ChatMessage[]>([]);
  const [message,setMessage]=useState("");
  const [notice,setNotice]=useState("");
  const [now,setNow]=useState(Date.now());
  const [duration,setDuration]=useState(0);
  const [localTime,setLocalTime]=useState(0);
  const [muted,setMuted]=useState(false);
  const [busy,setBusy]=useState(false);
  const [needsTap,setNeedsTap]=useState(false);
  const [showSettings,setShowSettings]=useState(false);
  const current=screenings.find(s=>s.id===selected)??null;
  const fa=lang==="fa";
  const remaining=current?Math.max(0,new Date(current.starts_at).getTime()-now):0;
  const isUpcoming=!!current&&current.status==="scheduled"&&remaining>0;
  const isLive=!!current&&(current.status==="live"||(current.status==="scheduled"&&remaining<=0));
  const canControl=isAdmin||!!current;
  const schedulePlaying=!!current&&(current.status==="live"||(current.status==="scheduled"&&remaining<=0));
  const watchIsPlaying=!isUpcoming&&(watch?watch.is_playing:schedulePlaying);
  const watchPosition=useMemo(()=>{
    if(!watch)return schedulePlaying&&current?Math.max(0,(now-new Date(current.starts_at).getTime())/1000):0;
    const base=Number(watch.media_time_seconds)||0;
    return watch.is_playing?base+Math.max(0,(now-new Date(watch.updated_at).getTime())/1000):base;
  },[watch,schedulePlaying,current?.starts_at,now]);

  const loadScreenings=useCallback(async()=>{
    if(!supabase)return;
    const {data,error}=await supabase.from("screenings").select("id,movie_id,movie_title,starts_at,ends_at,status,announcement,cinema_slug").in("status",["scheduled","live"]).order("starts_at",{ascending:true});
    if(error){setNotice(error.message);return;}
    const rows=(data??[]) as Screening[];
    setScreenings(rows);
    setSelected(old=>rows.some(s=>s.id===old)?old:(rows.find(s=>s.status==="live")??rows[0])?.id??"");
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
    if(!supabase||!selected||ticketAccessFor!==selected)return;
    let active=true;
    setVideoUrl("");setWatch(null);setMessages([]);setNeedsTap(false);
    const load=async()=>{
      const [stateResult,chatResult,movieResult]=await Promise.all([
        supabase!.from("screening_watch_state").select("*").eq("screening_id",selected).maybeSingle(),
        supabase!.from("screening_chat_messages").select("id,user_id,body,created_at,profiles(display_name,username)").eq("screening_id",selected).order("created_at",{ascending:true}).limit(150),
        supabase!.from("screenings").select("movie_id,status").eq("id",selected).single()
      ]);
      if(!active)return;
      if(stateResult.data)setWatch(stateResult.data as WatchState);
      setMessages((chatResult.data??[]) as unknown as ChatMessage[]);
      if(movieResult.data?.movie_id&&["scheduled","live"].includes(movieResult.data.status)){
        const {data:movie}=await supabase!.from("movies").select("media_path").eq("id",movieResult.data.movie_id).single();
        if(movie?.media_path){
          const {data:signed,error}=await supabase!.storage.from("movie-media").createSignedUrl(movie.media_path,21600);
          if(active){if(signed?.signedUrl)setVideoUrl(signed.signedUrl);else if(error)setNotice(error.message);}
        }
      }
    };
    void load();
    const channel=supabase.channel("watch-together-"+selected)
      .on("postgres_changes",{event:"*",schema:"public",table:"screening_watch_state",filter:"screening_id=eq."+selected},payload=>{
        if(payload.new&&Object.keys(payload.new).length)setWatch(payload.new as WatchState);
      })
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"screening_chat_messages",filter:"screening_id=eq."+selected},async()=>{
        const {data}=await supabase!.from("screening_chat_messages").select("id,user_id,body,created_at,profiles(display_name,username)").eq("screening_id",selected).order("created_at",{ascending:true}).limit(150);
        if(active)setMessages((data??[]) as unknown as ChatMessage[]);
      })
      .subscribe();
    const screeningChannel=supabase.channel("watch-screening-status-"+selected)
      .on("postgres_changes",{event:"UPDATE",schema:"public",table:"screenings",filter:"id=eq."+selected},()=>void loadScreenings())
      .subscribe();
    return()=>{active=false;void supabase!.removeChannel(channel);void supabase!.removeChannel(screeningChannel)};
  },[selected,loadScreenings,ticketAccessFor]);

  useEffect(()=>{
    const v=videoRef.current;
    if(!v||!videoUrl)return;
    const target=Math.max(0,watchPosition);
    if(Number.isFinite(v.duration)&&v.duration>0&&Math.abs(v.currentTime-target)>1.8){
      try{programmaticSeekRef.current=true;v.currentTime=Math.min(target,Math.max(0,v.duration-0.25))}catch{}
    }
    if(watchIsPlaying){
      void v.play().then(()=>setNeedsTap(false)).catch(()=>setNeedsTap(true));
    }else if(!v.paused){v.pause()}
    setLocalTime(target);
  },[watch,watchIsPlaying,watchPosition,videoUrl]);

  useEffect(()=>{chatEndRef.current?.scrollIntoView({behavior:"smooth"})},[messages.length]);

  async function publishState(is_playing:boolean,media_time_seconds:number){
    if(!supabase||!current||!isAdmin)return;
    setBusy(true);setNotice("");
    const payload={screening_id:current.id,media_time_seconds:Math.max(0,media_time_seconds),is_playing,updated_by:userId,updated_at:new Date().toISOString()};
    const {error}=await supabase.from("screening_watch_state").upsert(payload,{onConflict:"screening_id"});
    if(error)setNotice(error.message);else setWatch(payload as WatchState);
    setBusy(false);
  }

  async function togglePlayback(){
    const v=videoRef.current;if(!v||!current||isUpcoming)return;
    if(!isAdmin){if(watchIsPlaying){void v.play().then(()=>setNeedsTap(false)).catch(()=>setNeedsTap(true));}return;}
    const next=!watchIsPlaying;
    const at=v.currentTime||watchPosition;
    if(next){try{await v.play()}catch{setNeedsTap(true)}}
    else v.pause();
    await publishState(next,at);
  }


  useEffect(()=>{
    if(!supabase||!isAdmin||!current||current.status!=="scheduled"||remaining>0||autoStartedRef.current===current.id)return;
    autoStartedRef.current=current.id;
    void (async()=>{
      const {error}=await supabase!.from("screenings").update({status:"live"}).eq("id",current.id);
      if(error){setNotice(error.message);return;}
      const payload={screening_id:current.id,media_time_seconds:Math.max(0,(Date.now()-new Date(current.starts_at).getTime())/1000),is_playing:true,updated_by:userId,updated_at:new Date().toISOString()};
      const {error:stateError}=await supabase!.from("screening_watch_state").upsert(payload,{onConflict:"screening_id"});
      if(stateError)setNotice(stateError.message);else setWatch(payload as WatchState);
    })();
  },[current?.id,current?.status,remaining,isAdmin,userId]);

  async function enterWithTicket(){
    if(!supabase||!selected||!ticketCode.trim())return;
    setTicketError("");
    const {data,error}=await supabase.rpc("enter_screening_with_ticket",{p_screening_id:selected,p_ticket_code:ticketCode.trim()});
    if(error){setTicketError(error.message);return;}
    if(data!==true){setTicketError(fa?"کد بلیت معتبر نیست یا برای این اکران صادر نشده.":"That ticket code is invalid for this screening.");return;}
    setTicketAccessFor(selected);setTicketCode("");setTicketError("");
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

  if(checking)return <main className="watchLoading">CHERA · {fa?"در حال آماده‌سازی اتاق تماشا…":"Preparing your watch room…"}</main>;

  return <main className="watchApp" dir={fa?"rtl":"ltr"}>
    <header className="watchTopbar">
      <a className="watchBrand" href="/"><span>✦</span> CHERA <small>WATCH TOGETHER</small></a>
      <div className="watchTopActions"><span className="watchEmail">{email}</span><a className="watchAdminLink" href="/community">{fa?"کامیونیتی":"Community"}</a><a className="watchAdminLink" href="/tickets"><Ticket size={14}/>{fa?"باجه بلیت":"Ticket booth"}</a>{isAdmin&&<a className="watchAdminLink" href="/admin">{fa?"پنل مدیریت":"Admin panel"}</a>}<button className="watchIconBtn" onClick={()=>setLang(fa?"en":"fa")} aria-label="Change language"><Languages size={17}/></button><button className="watchIconBtn" onClick={()=>void signOut()} aria-label="Sign out"><LogOut size={17}/></button></div>
    </header>

    <section className="watchIntro">
      <div><div className="watchEyebrow">{fa?"یک فیلم، یک زمان، همه با هم":"ONE MOVIE · ONE TIMELINE · EVERYONE TOGETHER"}</div><h1>{fa?"تماشای گروهی":"Watch Together"}</h1><p>{fa?"همه در یک اتاق، با پخش هماهنگ و گفت‌وگوی زنده.":"One shared room, synchronized playback and live chat."}</p></div>
      <div className="watchPeople"><span className="watchLiveDot"/>{isLive?(fa?"در حال پخش":"LIVE"):(fa?"اتاق مشترک":"SHARED ROOM")}</div>
    </section>

    {screenings.length>1&&<div className="watchScreeningPicker"><CalendarClock size={17}/><select value={selected} onChange={e=>setSelected(e.target.value)}>{screenings.map(s=><option key={s.id} value={s.id}>{s.movie_title} · {new Date(s.starts_at).toLocaleString()}</option>)}</select></div>}

    {current&&ticketAccessFor!==selected?<section className="ticketEntryGate"><div className="ticketGateIcon"><Ticket size={28}/></div><span className="watchEyebrow">{fa?"ورود به سالن اکران":"SCREENING ADMISSION"}</span><h2>{fa?"بلیتت رو آماده کن":"Your ticket, please"}</h2><p>{fa?"برای ورود به سالن، کد اختصاصی روی بلیت همین اکران رو وارد کن.":"Enter the unique code printed on your ticket for this screening."}</p><form onSubmit={e=>{e.preventDefault();void enterWithTicket()}}><input value={ticketCode} onChange={e=>setTicketCode(e.target.value.toUpperCase())} placeholder={fa?"کد ۱۲ رقمی بلیت":"12-character ticket code"} maxLength={12} autoComplete="off"/><button disabled={ticketCode.trim().length!==12}><Ticket size={16}/>{fa?"بررسی و ورود":"Verify & enter"}</button></form>{ticketError&&<p className="ticketError">{ticketError}</p>}<a href={"/tickets?screening="+selected}>{fa?"هنوز بلیت نداری؟ برو باجه بلیت‌فروشی":"Need a ticket? Visit the ticket booth"}</a></section>:current?<section className="watchLayout">
      <div className="watchMainColumn">
        <div className="watchMovieHeading"><div><span className="watchEyebrow">{current.status==="live"?(fa?"اکران زنده":"NOW SHOWING"):(fa?"اکران بعدی":"UP NEXT")}</span><h2>{current.movie_title}</h2></div><span className={"watchStatus "+(isLive?"live":"")}>{isLive?(fa?"پخش زنده":"LIVE"):(fa?"به‌زودی":"UPCOMING")}</span></div>
        <div className={"watchPlayerShell "+(expanded?"expanded":"")}>
          {videoUrl?<video ref={videoRef} className="watchVideo" src={videoUrl} playsInline preload="metadata" muted={muted} onLoadedMetadata={e=>{setDuration(e.currentTarget.duration||0);const target=Math.max(0,watchPosition);if(Math.abs(e.currentTarget.currentTime-target)>1.8){programmaticSeekRef.current=true;e.currentTarget.currentTime=target;}setLocalTime(target)}} onTimeUpdate={e=>setLocalTime(e.currentTarget.currentTime)} onSeeking={e=>{if(!programmaticSeekRef.current){programmaticSeekRef.current=true;e.currentTarget.currentTime=Math.max(0,watchPosition);}}} onSeeked={()=>{programmaticSeekRef.current=false}} onEnded={e=>{if(isAdmin)void publishState(false,e.currentTarget.currentTime)}}/>:<div className="watchPlayerPlaceholder"><Film size={42}/><strong>{isUpcoming?(fa?"فیلم برای شروع زمان‌بندی شده":"The film is scheduled"):(fa?"ویدئویی برای این اکران پیدا نشد":"No movie file is available for this screening")}</strong><span>{isUpcoming?(fa?"با رسیدن تایمر، اکران شروع می‌شود.":"The room opens when the countdown ends."):(fa?"ادمین باید فیلم را آپلود کند و اکران را فعال کند.":"An admin needs to upload a film and activate this screening.")}</span></div>}
          {isUpcoming&&<div className="watchCountdownOverlay"><span>{fa?"شروع اکران در":"PREMIERE STARTS IN"}</span><strong>{fmt(remaining/1000)}</strong><small>{current.announcement|| (fa?"همه در همین اتاق منتظر شروع فیلم باشید.":"Stay in this room for the premiere.")}</small></div>}
          {needsTap&&<button className="watchTapToSync" onClick={()=>{const v=videoRef.current;if(v)void v.play().then(()=>setNeedsTap(false)).catch(()=>setNotice(fa?"برای پخش، یک بار روی دکمهٔ پخش بزن.":"Tap play to enable playback."))}}>{fa?"برای هماهنگ‌شدن ضربه بزن":"Tap to sync playback"}</button>}
        </div>
        <div className="watchControls">
          <button className="watchPlayBtn" disabled={!videoUrl||isUpcoming||(!isAdmin&&!watchIsPlaying)} onClick={()=>void togglePlayback()}>{watchIsPlaying?<Pause size={18}/>:<Play size={18}/>}</button>
          <span className="watchTime">{fmt(localTime)} / {fmt(duration)}</span><span className="watchNoSeek">{fa?"جلو و عقب‌بردن غیرفعال است":"Seeking is disabled"}</span>
          <button className="watchIconBtn" onClick={()=>void toggleExpanded()} aria-label="Expand player"><Expand size={18}/></button>
          <button className="watchIconBtn" onClick={()=>void toggleFullscreen()} aria-label="Fullscreen"><Maximize2 size={18}/></button>
          <button className="watchIconBtn" onClick={()=>setMuted(v=>!v)} aria-label="Toggle mute">{muted?<VolumeX size={18}/>:<Volume2 size={18}/>}</button>
          {isAdmin&&<button className="watchIconBtn" onClick={()=>setShowSettings(v=>!v)} aria-label="Admin controls"><Settings2 size={18}/></button>}
        </div>
        {showSettings&&isAdmin&&<div className="watchAdminControls"><span>{fa?"کنترل پخش فقط برای ادمین":"Playback controls are admin-only"}</span><button className="watchSmallBtn" onClick={()=>void loadScreenings()}>{fa?"به‌روزرسانی":"Refresh room"}</button></div>}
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
