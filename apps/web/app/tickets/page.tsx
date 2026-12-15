"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarDays, CheckCircle2, Clock3, Copy, Film, Ticket, TicketCheck, Users } from "lucide-react";
import { supabase } from "../../lib/supabase";

type Screening = { id:string; movie_title:string; starts_at:string; ends_at:string|null; status:string; announcement:string; ticket_price_cents:number; ticket_capacity:number };
type TicketData = { ticket_id:string; ticket_code:string; seat_label:string; movie_title:string; starts_at:string; already_owned?:boolean };
type OwnedTicket = { id:string; screening_id:string; ticket_code:string; seat_label:string };

export default function TicketBoothPage(){
  const router=useRouter();
  const [loading,setLoading]=useState(true);
  const [screenings,setScreenings]=useState<Screening[]>([]);
  const [sales,setSales]=useState<Record<string,number>>({});
  const [owned,setOwned]=useState<Record<string,OwnedTicket>>({});
  const [issued,setIssued]=useState<TicketData|null>(null);
  const [confirming,setConfirming]=useState<Screening|null>(null);
  const [busy,setBusy]=useState("");
  const [notice,setNotice]=useState("");
  const [copied,setCopied]=useState(false);
  const [now,setNow]=useState(Date.now());

  const refresh=useCallback(async()=>{
    if(!supabase){router.replace("/login");return;}
    const {data:{session}}=await supabase.auth.getSession();
    if(!session?.user){router.replace("/login");return;}
    const {data,error}=await supabase.from("screenings").select("id,movie_title,starts_at,ends_at,status,announcement,ticket_price_cents,ticket_capacity").in("status",["scheduled","live"]).order("starts_at",{ascending:true});
    if(error){setNotice(error.message);setLoading(false);return;}
    const nowTime=Date.now();
    const rows=((data??[]) as Screening[]).filter(s=>s.status==="scheduled"&&new Date(s.starts_at).getTime()>nowTime&&(!s.ends_at||new Date(s.ends_at).getTime()>nowTime));
    setScreenings(rows);
    const [tickets,...counts]=await Promise.all([
      supabase.from("screening_tickets").select("id,screening_id,ticket_code,seat_label").eq("user_id",session.user.id),
      ...rows.map(s=>supabase!.rpc("screening_ticket_sales",{p_screening_id:s.id}))
    ]);
    if(tickets.error)setNotice(tickets.error.message);
    const own:Record<string,OwnedTicket>={};
    for(const t of tickets.data??[])own[t.screening_id]=t as OwnedTicket;
    setOwned(own);
    const next:Record<string,number>={};
    rows.forEach((s,i)=>{const n=counts[i]?.data;next[s.id]=typeof n==="number"?n:0;});
    setSales(next);
    setLoading(false);
  },[router]);

  useEffect(()=>{
    void refresh();
    const clock=window.setInterval(()=>setNow(Date.now()),1000);
    const poll=window.setInterval(()=>void refresh(),15000);
    if(!supabase)return;
    const channel=supabase.channel("ticket-office-live")
      .on("postgres_changes",{event:"*",schema:"public",table:"screenings"},()=>void refresh())
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"screening_tickets"},()=>void refresh())
      .subscribe();
    return()=>{window.clearInterval(clock);window.clearInterval(poll);void supabase!.removeChannel(channel)};
  },[refresh]);

  async function buy(screening:Screening){
    if(!supabase||busy)return;
    if(new Date(screening.starts_at).getTime()<=Date.now()||(screening.ends_at&&new Date(screening.ends_at).getTime()<=Date.now())){setConfirming(null);setNotice("زمان فروش این اکران به پایان رسیده است.");await refresh();return;}
    setBusy(screening.id);setNotice("");setIssued(null);
    const {data,error}=await supabase.rpc("purchase_screening_ticket",{p_screening_id:screening.id});
    if(error){setNotice(error.message);setBusy("");return;}
    const ticket=data as TicketData;
    setIssued(ticket);setConfirming(null);
    await refresh();
    setBusy("");
  }

  async function copyCode(code:string){
    try{await navigator.clipboard.writeText(code);setCopied(true);window.setTimeout(()=>setCopied(false),1600);}
    catch{setNotice("Clipboard access is unavailable in this browser.");}
  }

  if(loading)return <main className="communityLoading" dir="rtl"><div className="communityLoadingBackdrop"><i/><i/><i/></div><section className="communityLoadingCard"><div className="communityLoadingBrand"><span>✦</span><b>CHERA</b><small>CINEMA</small></div><div className="communityLoadingOrb"><div className="communityLoadingRing"/><div className="communityLoadingCore"><span>✦</span></div><i/><i/><i/></div><div className="communityLoadingCopy"><span className="communityLoadingEyebrow">THE CHERA TICKET OFFICE</span><h1>داریم سالن رو آماده می‌کنیم</h1><p>در حال دریافت برنامهٔ اکران و ظرفیت بلیت‌ها…</p></div><div className="communityLoadingProgress"><span/><span/><span/></div><small className="communityLoadingFoot">YOUR MOVIE NIGHT STARTS HERE</small></section></main>;

  return <main className="ticketOffice" dir="rtl">
    <header className="ticketOfficeTop"><a className="ticketOfficeBrand" href="/"><span>✦</span><b>CHERA</b><small>CINEMA</small></a><div><a href="/community">کامیونیتی</a><a href="/app">اتاق اکران <ArrowLeft size={14}/></a></div></header>
    <section className="ticketOfficeHero"><div className="ticketOfficeHeroGlow"/><span>THE CHERA TICKET OFFICE</span><h1>باجه بلیت‌فروشی</h1><p>فیلمت رو انتخاب کن، بلیت اختصاصی بگیر و برای ورود به سالن آماده شو.</p><div className="ticketOfficeHeroMeta"><span><TicketCheck size={15}/> بلیت با کد یکتا</span><span><Users size={15}/> ظرفیت هر اکران طبق تنظیم مدیریت</span><span><CheckCircle2 size={15}/> بررسی کد هنگام ورود</span></div></section>
    {notice&&<div className="ticketOfficeNotice">{notice}</div>}
    {issued&&<section className="ticketIssuedWrap"><div className="ticketIssuedHeading"><CheckCircle2 size={19}/> بلیت شما صادر شد</div><article className="cinemaTicket">
      <div className="cinemaTicketMain"><div className="cinemaTicketTop"><b>✦ CHERA CINEMA</b><span>ADMIT ONE</span></div><div className="cinemaTicketTitle">{issued.movie_title}</div><div className="cinemaTicketDetails"><div><small>DATE & TIME</small><b>{new Date(issued.starts_at).toLocaleString("fa-IR")}</b></div><div><small>YOUR SEAT</small><b>{issued.seat_label}</b></div></div><div className="cinemaTicketCode"><small>UNIQUE ADMISSION CODE</small><strong>{issued.ticket_code}</strong></div></div>
      <div className="cinemaTicketStub"><div className="ticketStubMark">✦</div><b>CHERA</b><span>ONE NIGHT<br/>ONE MOVIE</span><div className="ticketStubBarcode"/><small>{issued.seat_label} · ADMIT ONE</small></div>
    </article><div className="ticketIssuedActions"><button onClick={()=>void copyCode(issued.ticket_code)}><Copy size={15}/>{copied?"کپی شد":"کپی کد بلیت"}</button><a href="/app">ورود به سالن اکران <ArrowLeft size={15}/></a></div></section>}
    <section className="ticketScreenings"><div className="ticketSectionHeading"><div><span>NOW BOOKING</span><h2>اکران‌های پیش‌رو</h2></div><small>{screenings.length} PREMIERES</small></div>
      {loading?<div className="ticketEmpty">در حال دریافت برنامهٔ اکران…</div>:screenings.filter(s=>new Date(s.starts_at).getTime()>now&&(!s.ends_at||new Date(s.ends_at).getTime()>now)).length===0?<div className="ticketEmpty"><Film size={30}/><b>فعلاً اکرانی برای فروش وجود نداره.</b><span>به‌محض ثبت اکران جدید، بلیت‌ها اینجا قرار می‌گیرن.</span></div>:<div className="ticketScreeningGrid">{screenings.filter(s=>new Date(s.starts_at).getTime()>now&&(!s.ends_at||new Date(s.ends_at).getTime()>now)).map(s=>{const count=sales[s.id]??0;const mine=owned[s.id];const full=count>=s.ticket_capacity;const paid=(s.ticket_price_cents??0)>0;return <article className="ticketScreeningCard" key={s.id}><div className="ticketCardTop"><span className="ticketCardIcon"><Film size={20}/></span><span className={s.status==="live"?"ticketLive":"ticketUpcoming"}>{s.status==="live"?"در حال اکران":"به‌زودی"}</span></div><h3>{s.movie_title}</h3><div className="ticketCardDate"><CalendarDays size={15}/>{new Date(s.starts_at).toLocaleString("fa-IR",{dateStyle:"medium",timeStyle:"short"})}</div><div className="ticketCardCapacity"><div><span>ظرفیت سالن</span><b>{count} / {s.ticket_capacity}</b></div><div className="ticketCapacityTrack"><i style={{width:Math.min(100,count/s.ticket_capacity*100)+"%"}}/></div></div><div className="ticketCardBottom"><div><small>قیمت بلیت</small><b>{paid?(s.ticket_price_cents/100).toLocaleString("fa-IR")+" تومان":"رایگان"}</b></div>{mine?<span className="ticketOwned"><CheckCircle2 size={15}/> بلیت داری</span>:<button disabled={full||paid||busy===s.id} onClick={()=>setConfirming(s)}>{full?"ظرفیت تکمیل":"انتخاب و ادامه"}</button>}</div>{mine&&<button className="ticketShowOwned" onClick={()=>setIssued({ticket_id:mine.id,ticket_code:mine.ticket_code,seat_label:mine.seat_label,movie_title:s.movie_title,starts_at:s.starts_at,already_owned:true})}>نمایش بلیت من</button>}{paid&&<small className="ticketPaymentNote">پرداخت آنلاین هنوز فعال نشده است.</small>}</article>})}</div>}
    </section>
    {confirming&&<div className="ticketConfirmOverlay"><section className="ticketConfirmCard"><span>CONFIRM YOUR BOOKING</span><h2>{confirming.movie_title}</h2><p>برای این اکران یک بلیت رایگان و کد ورود اختصاصی به نام حساب شما صادر می‌شود.</p><div><small>تاریخ اکران</small><b>{new Date(confirming.starts_at).toLocaleString("fa-IR")}</b></div><div><small>قیمت نهایی</small><b>رایگان · ۰ تومان</b></div><div><small>ظرفیت باقی‌مانده</small><b>{Math.max(0,confirming.ticket_capacity-(sales[confirming.id]??0))} صندلی از {confirming.ticket_capacity}</b></div><footer><button onClick={()=>setConfirming(null)}>بازگشت</button><button disabled={busy===confirming.id} onClick={()=>void buy(confirming)}>{busy===confirming.id?"در حال صدور…":"تأیید و صدور بلیت"}</button></footer></section></div>}
    <footer className="ticketOfficeFooter">CHERA CINEMA · YOUR SEAT IS WAITING</footer>
  </main>;
}
