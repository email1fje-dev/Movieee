"use client";
import {useEffect,useState} from "react";
import {ArrowUpRight,Languages,MessageCircle,Play,Radio,Users,Clock3,MonitorPlay} from "lucide-react";
type Lang="en"|"fa";
const words={
 en:{
  nav:["How it works","Community","Watch room"],eyebrow:"MOVIE NIGHT, TOGETHER",title:<>One movie.<br/><em>One shared moment.</em></>,body:"A simple online movie room. Join everyone, chat live, and watch the same film at the same time.",enter:"Enter watch room",how:"How it works",room:"THE SHARED WATCH ROOM",live:"SYNCHRONIZED PLAYBACK",chat:"LIVE CHAT",timer:"NEXT PREMIERE",features:"Everything happens in one room",cards:[["01","Admin uploads","The admin adds a film and schedules the premiere."],["02","Everyone joins","A shared countdown tells everyone when the movie begins."],["03","Watch together","One synchronized player and a live chat for the whole room."]],footer:"One page. One film. One timeline.",availability:"Works in your browser on phone and desktop."
 },
 fa:{
  nav:["روش کار","گفت‌وگو","اتاق تماشا"],eyebrow:"شب فیلم، کنار هم",title:<>یک فیلم.<br/><em>یک لحظهٔ مشترک.</em></>,body:"یک اتاق ساده برای تماشای آنلاین فیلم. همه وارد یک صفحه می‌شویم، چت می‌کنیم و فیلم را هم‌زمان می‌بینیم.",enter:"ورود به اتاق تماشا",how:"روش کار",room:"اتاق تماشای مشترک",live:"پخش هماهنگ برای همه",chat:"گفت‌وگوی زنده",timer:"اکران بعدی",features:"همه‌چیز در یک اتاق اتفاق می‌افتد",cards:[["۰۱","آپلود توسط ادمین","ادمین فیلم را اضافه می‌کند و زمان اکران را تعیین می‌کند."],["۰۲","ورود همه","تایمر مشترک، زمان شروع فیلم را به همه نشان می‌دهد."],["۰۳","تماشای گروهی","یک پلیر هماهنگ و یک چت زنده برای همهٔ افراد اتاق."]],footer:"یک صفحه. یک فیلم. یک زمان مشترک.",availability:"در مرورگر موبایل و کامپیوتر اجرا می‌شود."
 }
} as const;
export default function Home(){
 const [lang,setLang]=useState<Lang>("fa");
 useEffect(()=>{const v=localStorage.getItem("chera-language");if(v==="fa"||v==="en")setLang(v)},[]);
 function toggle(){const next=lang==="fa"?"en":"fa";setLang(next);localStorage.setItem("chera-language",next);document.documentElement.lang=next;document.documentElement.dir=next==="fa"?"rtl":"ltr"}
 const t=words[lang];
 return <main className="watchLanding" dir={lang==="fa"?"rtl":"ltr"}>
  <header className="watchLandingNav"><a href="/" className="watchLandingBrand"><span>✦</span> CHERA <small>WATCH TOGETHER</small></a><nav>{t.nav.map((n,i)=><a key={n} href={["#how","#community","#room"][i]}>{n}</a>)}</nav><div><button className="watchLandingLang" onClick={toggle}><Languages size={15}/>{lang==="fa"?"EN":"FA"}</button><a className="watchLandingEnter" href="/app">{t.enter}<ArrowUpRight size={16}/></a></div></header>
  <section className="watchLandingHero" id="room"><div className="watchLandingCopy"><span className="watchLandingEyebrow"><i/> {t.eyebrow}</span><h1>{t.title}</h1><p>{t.body}</p><div className="watchLandingButtons"><a className="watchLandingEnter big" href="/app">{t.enter}<ArrowUpRight size={17}/></a><a className="watchLandingSecondary" href="#how">{t.how}</a></div><div className="watchLandingProof"><span><Radio size={15}/>{t.live}</span><span><MessageCircle size={15}/>{t.chat}</span></div></div>
   <div className="watchLandingMock"><div className="watchLandingMockTop"><span><i/> CHERA · {t.room}</span><span className="watchLandingLive">● LIVE ROOM</span></div><div className="watchLandingScreen"><div className="watchLandingFilmIcon"><MonitorPlay size={34}/></div><span>{t.timer}</span><strong>00:12:48</strong><small>{lang==="fa"?"تا شروع اکران":"UNTIL THE PREMIERE"}</small><div className="watchLandingPlayBar"><b><Play size={12} fill="currentColor"/></b><i/><em>00:00 / 01:48:00</em></div></div><div className="watchLandingMockBottom"><div><Users size={15}/><span>{lang==="fa"?"همه در یک اتاق":"EVERYONE IN ONE ROOM"}</span></div><div><MessageCircle size={15}/><span>{lang==="fa"?"چت زنده":"LIVE CHAT"}</span></div></div></div>
  </section>
  <section className="watchLandingHow" id="how"><div className="watchLandingSectionTitle"><span>{lang==="fa"?"ساده و هماهنگ":"SIMPLE BY DESIGN"}</span><h2>{t.features}</h2></div><div className="watchLandingCards">{t.cards.map((card)=><article key={card[0]}><span>{card[0]}</span><h3>{card[1]}</h3><p>{card[2]}</p></article>)}</div></section>
  <section className="watchLandingCommunity" id="community"><div><span>{lang==="fa"?"تماشا فقط بخشی از ماجراست":"THE ROOM IS THE MEETING PLACE"}</span><h2>{lang==="fa"?"هم‌زمان ببینیم، همان‌جا حرف بزنیم.":"Watch together. Talk together."}</h2><p>{lang==="fa"?"چت زنده کنار پلیر قرار دارد؛ لازم نیست بین چند صفحه جابه‌جا شوی.":"Live chat sits beside the player, so nobody has to leave the room."}</p></div><a className="watchLandingEnter" href="/app">{t.enter}<ArrowUpRight size={16}/></a></section>
  <footer className="watchLandingFooter"><span>© {new Date().getFullYear()} CHERA</span><span>{t.footer}</span><span>{t.availability}</span></footer>
 </main>
}
