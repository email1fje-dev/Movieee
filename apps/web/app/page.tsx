"use client";
import {useEffect,useState} from "react";
import {ArrowUpRight,Languages,MessageCircle,Play,Radio,Users,Clock3,Sparkles,Film,ChevronDown} from "lucide-react";
type Lang="en"|"fa";
const words={
 en:{
  nav:["Discover","How it works","Community"],eyebrow:"YOUR PRIVATE MOVIE CLUB",title:<>Some stories<br/><em>are better shared.</em></>,body:"A shared screen. A room full of friends. Every laugh, every twist, every moment — together, wherever you are.",enter:"Enter CHERA",how:"Explore the experience",featured:"THE CHERA EXPERIENCE",live:"IN SYNC, ALWAYS",chat:"A LITTLE ROOM TO TALK",timer:"YOUR NEXT MOVIE NIGHT",features:"Everything you need for a perfect movie night",cards:[["01","One shared premiere","Pick a film, set a time, and let everyone join the same countdown."],["02","Always in sync","Playback moves together, so no one gets ahead or left behind."],["03","The conversation stays","React, chat, and share the moment without leaving the movie."]],footer:"A little closer, one movie at a time.",availability:"Made for your browser · Phone, tablet and desktop"
 },
 fa:{
  nav:["معرفی","چطور کار می‌کند","انجمن"],eyebrow:"باشگاه خصوصی فیلم شما",title:<>بعضی داستان‌ها،<br/><em>با هم دیدنی‌ترند.</em></>,body:"یک صفحهٔ مشترک، یک اتاق پر از دوست و تمام لحظه‌ها کنار هم؛ فرقی نمی‌کند هرکدام کجا باشید.",enter:"ورود به CHERA",how:"آشنایی با تجربه",featured:"تجربهٔ تماشای CHERA",live:"همیشه هماهنگ",chat:"گفت‌وگو در کنار فیلم",timer:"شب فیلم بعدی شما",features:"همه‌چیز برای یک شب فیلم عالی",cards:[["۰۱","یک اکران مشترک","فیلم را انتخاب کنید، زمان را مشخص کنید و همه با یک شمارش معکوس وارد شوید."],["۰۲","همیشه هماهنگ","پخش برای همه با هم جلو می‌رود؛ نه کسی جلو می‌افتد، نه جا می‌ماند."],["۰۳","گفت‌وگو ادامه دارد","بدون ترک فیلم، واکنش نشان دهید، چت کنید و لحظه‌ها را شریک شوید."]],footer:"با هر فیلم، کمی نزدیک‌تر.",availability:"برای مرورگر · موبایل، تبلت و کامپیوتر"
 }
} as const;
export default function Home(){
 const [lang,setLang]=useState<Lang>("fa");
 const [languageSwitching,setLanguageSwitching]=useState(false);
 useEffect(()=>{const v=localStorage.getItem("chera-language");if(v==="fa"||v==="en")setLang(v)},[]);
 function toggle(){const next=lang==="fa"?"en":"fa";setLanguageSwitching(true);setLang(next);localStorage.setItem("chera-language",next);document.documentElement.lang=next;document.documentElement.dir=next==="fa"?"rtl":"ltr";window.setTimeout(()=>setLanguageSwitching(false),620)}
 const t=words[lang];
 return <main className={"cheraHome "+(languageSwitching?"languageSwitching":"")} dir={lang==="fa"?"rtl":"ltr"}>
  <header className="cheraHomeNav">
   <a href="/" className="cheraHomeBrand"><span className="cheraHomeMark">✦</span><span>CHERA <span className="christmasEdition">Christmas Edition</span><small>WATCH TOGETHER</small></span></a>
   <nav>{t.nav.map((n,i)=><a key={n} href={["#discover","#how","#community"][i]}>{n}</a>)}</nav>
   <div className="cheraHomeNavActions"><button className="cheraHomeLanguage" onClick={toggle}><Languages size={16}/>{lang==="fa"?"EN":"FA"}</button><a className="cheraHomeNavCta" href="/community">{t.enter}<ArrowUpRight size={16}/></a></div>
  </header>
  <section className="cheraHomeHero" id="discover">
   <div className="cheraHomeHeroBackdrop"><div className="cheraHomeOrb one"/><div className="cheraHomeOrb two"/><div className="cheraHomePoster posterA"><span>CHAPTER<br/>ONE</span><b>THE<br/>UNKNOWN</b></div><div className="cheraHomePoster posterB"><span>TONIGHT</span><b>AFTER<br/>DARK</b></div><div className="cheraHomePoster posterC"><span>A CHERA ORIGINAL</span><b>THE<br/>LAST<br/>FRAME</b></div></div>
   <div className="cheraHomeHeroContent"><span className="cheraHomeEyebrow"><i/>{t.eyebrow}</span><h1>{t.title}</h1><p>{t.body}</p><div className="cheraHomeHeroActions"><a className="cheraHomePrimary" href="/community"><Play size={16} fill="currentColor"/>{t.enter}<ArrowUpRight size={16}/></a><a className="cheraHomeSecondary" href="#how">{t.how}</a></div><div className="cheraHomeSignals"><span><Radio size={15}/>{t.live}</span><span><MessageCircle size={15}/>{t.chat}</span></div></div>
   <div className="cheraHomeHeroBottom"><span>01 — 03</span><div><i/><i/><i/></div><span>SCROLL TO DISCOVER <ChevronDown size={14}/></span></div>
  </section>
  <section className="cheraHomeFeature" id="how">
   <div className="cheraHomeSectionIntro"><span className="cheraHomeKicker">{t.featured}</span><h2>{t.features}</h2><p>{lang==="fa"?"از انتخاب فیلم تا آخرین صحنه، همه‌چیز برای تماشای گروهی طراحی شده است.":"From choosing the film to the final scene, every detail is made for watching together."}</p></div>
   <div className="cheraHomeFeatureGrid">
    <article className="cheraHomeFeatureVisual"><div className="cheraHomeVisualTop"><span><i/> CHERA PREMIERE</span><span>LIVE ROOM</span></div><div className="cheraHomeVisualCenter"><div className="cheraHomePlay"><Play size={25} fill="currentColor"/></div><span>{t.timer}</span><strong>00:12:48</strong><small>{lang==="fa"?"تا شروع اکران":"UNTIL THE PREMIERE"}</small></div><div className="cheraHomeVisualFoot"><span><Users size={15}/> {lang==="fa"?"همه در یک اتاق":"EVERYONE IN ONE ROOM"}</span><span><MessageCircle size={15}/> LIVE CHAT</span></div></article>
    <div className="cheraHomeSteps">{t.cards.map((card,i)=><article key={card[0]}><span className="cheraHomeStepNum">{card[0]}</span><div><h3>{card[1]}</h3><p>{card[2]}</p></div><span className="cheraHomeStepIcon">{i===0?<Film size={19}/>:i===1?<Clock3 size={19}/>:<MessageCircle size={19}/>}</span></article>)}</div>
   </div>
  </section>
  <section className="cheraHomeCommunity" id="community"><div className="cheraHomeCommunityGlow"/><div><span className="cheraHomeKicker">{lang==="fa"?"بعد از تیتراژ هم کنار هم":"THE STORY CONTINUES"}</span><h2>{lang==="fa"?"فیلم تمام می‌شود؛ گفت‌وگو نه.":"The credits roll. The conversation doesn't."}</h2><p>{lang==="fa"?"به انجمن CHERA سر بزنید، دربارهٔ فیلم‌ها حرف بزنید و برای اکران بعدی قرار بگذارید.":"Drop into the CHERA community, talk about films and plan your next premiere."}</p></div><a className="cheraHomePrimary" href="/community">{lang==="fa"?"رفتن به انجمن":"Visit the community"}<ArrowUpRight size={16}/></a></section>
  <footer className="cheraHomeFooter"><a href="/" className="cheraHomeBrand"><span className="cheraHomeMark">✦</span><span>CHERA <span className="christmasEdition">Christmas Edition</span><small>WATCH TOGETHER</small></span></a><span>{t.footer}</span><span>{t.availability}</span><span>© {new Date().getFullYear()} CHERA</span></footer>
 </main>
}
