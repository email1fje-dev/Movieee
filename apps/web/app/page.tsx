"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Compass, Download, Film, Hash, Languages, MessageCircle, Play, ShieldCheck, Smartphone, Sparkles, Users, Plus } from "lucide-react";

type Lang = "fa" | "en";
const copy = {
  fa: {
    nav: ["پیام‌رسان", "سینما", "اپلیکیشن موبایل"],
    eyebrow: "پیام‌رسانی برای ساختن جمع‌های واقعی",
    title: <>با هم در ارتباط باش.<br /><em>جمع خودت رو بساز.</em></>,
    body: "در سرورهای مختلف عضو شو، کانال‌های مخصوص هر موضوع بساز، با دوست‌هات پیام خصوصی ردوبدل کن و کامیونیتی خودت رو شکل بده. هر وقت هم خواستی، کنار هم فیلم ببین.",
    web: "ورود به پیام‌رسان وب",
    mobile: "دانلود اپلیکیشن موبایل",
    soon: "به‌زودی",
    preview: "پیش‌نمایش انجمن",
    servers: "سرورها",
    channels: "کانال‌ها",
    chat: "گفت‌وگوی عمومی",
    members: "آنلاین",
    welcome: "به جمع CHERA خوش اومدی!",
    message: "امشب برای فیلم دیدن برنامه داریم؟",
    reply: "آره! بعد از گپ اینجا می‌ریم اتاق تماشا 🍿",
    communityTag: "قلب CHERA · پیام‌رسان اجتماعی",
    communityTitle: "هر علاقه، یک سرور؛ هر گفت‌وگو، یک کانال.",
    communityBody: "سرورهای عمومی و خصوصی بساز یا به جمع‌های دیگران بپیوند. در کانال‌های موضوعی گفت‌وگو کن، پیام خصوصی بفرست، فایل و تصویر به اشتراک بگذار و پروفایل خودت رو داشته باش.",
    features: [["سرورها و کانال‌های موضوعی", "برای دوست‌ها، گروه‌ها و کامیونیتی‌های بزرگ"], ["پیام خصوصی و پروفایل", "گفت‌وگوی دونفره و هویت مخصوص خودت"], ["کشف و ساخت کامیونیتی", "جمع‌های تازه پیدا کن یا فضای خودت رو بساز"]],
    cinemaTag: "در کنار پیام‌رسان · بخش سرگرمی CHERA",
    cinemaTitle: "بعد از گپ، با هم فیلم ببین.",
    cinemaBody: "سینمای CHERA همچنان در دسترسه؛ وارد اتاق تماشا شو و فیلم رو با دوستانت به‌صورت هماهنگ تماشا کن. سینما یک قابلیت جانبی در کنار تجربهٔ اصلی پیام‌رسانه.",
    cinemaButton: "آشنایی با اتاق تماشا",
    footer: "پیام‌رسانی، کامیونیتی و لحظه‌هایی که با هم می‌سازیم.",
    mobileTitle: "پیام‌رسان CHERA به‌زودی روی موبایل.",
    mobileBody: "اپلیکیشن اندروید و iOS در حال آماده‌سازیه. فعلاً از نسخهٔ وب روی موبایل، تبلت یا کامپیوتر استفاده کن."
  },
  en: {
    nav: ["Messaging", "Cinema", "Mobile app"],
    eyebrow: "A social messaging space built around your communities",
    title: <>Stay connected.<br /><em>Build your community.</em></>,
    body: "Join servers, create topic-based channels, message friends privately, and build communities around what you love. When it is time to relax, watch a film together too.",
    web: "Open the messaging app",
    mobile: "Download the mobile app",
    soon: "Coming soon",
    preview: "COMMUNITY PREVIEW",
    servers: "SERVERS",
    channels: "CHANNELS",
    chat: "general-chat",
    members: "ONLINE",
    welcome: "Welcome to CHERA!",
    message: "Are we planning a movie night?",
    reply: "Absolutely. Let's meet in the watch room 🍿",
    communityTag: "THE HEART OF CHERA · SOCIAL MESSAGING",
    communityTitle: "One interest, one server. Every conversation, its own channel.",
    communityBody: "Create public or private servers, join other communities, talk in organized channels, send direct messages, share files and images, and make your profile yours.",
    features: [["Servers and topic channels", "Spaces for friends, groups, and growing communities"], ["Direct messages and profiles", "Private one-to-one chats and your own identity"], ["Discover and build communities", "Find new groups or create a space of your own"]],
    cinemaTag: "ALSO IN CHERA · THE ENTERTAINMENT SPACE",
    cinemaTitle: "After the conversation, watch together.",
    cinemaBody: "The CHERA cinema is still here. Step into a watch room and enjoy synchronized movie nights with friends — an extra experience alongside the main messaging platform.",
    cinemaButton: "Explore the watch room",
    footer: "Messaging, communities, and moments worth sharing.",
    mobileTitle: "CHERA messaging is coming to mobile.",
    mobileBody: "Our Android and iOS apps are in the works. Until then, enjoy the web app on your phone, tablet, or computer."
  }
} as const;

export default function Home() {
  const [lang, setLang] = useState<Lang>("fa");
  useEffect(() => {
    const saved = localStorage.getItem("chera-language");
    const next: Lang = saved === "en" ? "en" : "fa";
    setLang(next);
    document.documentElement.lang = next;
    document.documentElement.dir = next === "fa" ? "rtl" : "ltr";
  }, []);
  function toggleLanguage() {
    const next: Lang = lang === "fa" ? "en" : "fa";
    setLang(next);
    localStorage.setItem("chera-language", next);
    document.documentElement.lang = next;
    document.documentElement.dir = next === "fa" ? "rtl" : "ltr";
  }
  const t = copy[lang];
  return (
    <main className="cheraLanding" dir={lang === "fa" ? "rtl" : "ltr"}>
      <header className="cheraLandingNav">
        <a className="cheraLandingBrand" href="/"><span><Play size={22} fill="currentColor" /></span><b>CHERA<small>CONNECT · CHAT · WATCH · MORE</small></b></a>
        <nav>{t.nav.map((item, i) => <a key={item} href={["#community", "#cinema", "#about"][i]}>{item}</a>)}</nav>
        <div className="cheraLandingNavActions">
          <button className="cheraLandingLanguage" onClick={toggleLanguage}><Languages size={16} />{lang === "fa" ? "EN" : "FA"}</button>
          <a className="cheraLandingNavCta" href="/community">{t.web}<ArrowUpRight size={16} /></a>
        </div>
      </header>

      <section className="cheraLandingHero">
        <div className="cheraLandingGlow" />
        <div className="cheraLandingHeroCopy">
          <span className="cheraLandingEyebrow"><i />{t.eyebrow}</span>
          <h1>{t.title}</h1>
          <p>{t.body}</p>
          <div className="cheraLandingActions">
            <a className="cheraLandingPrimary" href="/community"><Compass size={18} />{t.web}<ArrowUpRight size={17} /></a>
            <a className="cheraLandingSecondary" href="/download"><Download size={17} />{t.mobile}<span>{t.soon}</span></a>
          </div>
          <div className="cheraLandingTrust"><span><Users size={15} />{lang === "fa" ? "ساختن جمع‌های جدید" : "Create new communities"}</span><span><ShieldCheck size={15} />{lang === "fa" ? "فضای اختصاصی برای هر جمع" : "A space for every community"}</span></div>
        </div>

        <div className="cheraLandingPreview" aria-label={t.preview}>
          <div className="cheraLandingPreviewTop"><span className="cheraLandingWindowDots"><i /><i /><i /></span><b>{t.preview}</b><span className="cheraLandingPreviewLive"><i /> LIVE</span></div>
          <div className="cheraLandingMock">
            <aside className="cheraLandingServers"><span className="cheraLandingServerLogo active"><MessageCircle size={16} /></span><span className="cheraLandingServerLogo"><Users size={16} /></span><span className="cheraLandingServerLogo"><Film size={16} /></span><span className="cheraLandingServerAdd"><Plus size={16} /></span></aside>
            <aside className="cheraLandingChannels">
              <b>CHERA COMMUNITY</b><small>{t.channels}</small>
              <span className="selected"><Hash size={13} />{t.chat}</span>
              <span><Hash size={13} />movie-talk</span>
              <span><Hash size={13} />introductions</span>
              <div className="cheraLandingMiniProfile"><i> K </i><span><b>Kylo</b><small>online</small></span><span>•••</span></div>
            </aside>
            <div className="cheraLandingChat">
              <div className="cheraLandingChatHead"><span><Hash size={15} />{t.chat}</span><small><i />{t.members} · 24</small></div>
              <div className="cheraLandingChatMessages">
                <div className="cheraLandingMessage"><i className="avatar red">M</i><span><b>marco <small>Today, 14:32</small></b><p>{t.welcome}</p></span></div>
                <div className="cheraLandingMessage"><i className="avatar gold">A</i><span><b>alex <small>Today, 14:34</small></b><p>{t.message}</p></span></div>
                <div className="cheraLandingMessage"><i className="avatar blue">S</i><span><b>sky <small>Today, 14:35</small></b><p>{t.reply}</p></span></div>
              </div>
              <div className="cheraLandingComposer"><span>{lang === "fa" ? "پیامت رو اینجا بنویس..." : "Message #general-chat..."}</span><b><Plus size={15} /></b></div>
            </div>
          </div>
          <div className="cheraLandingPreviewFoot"><span><i />{lang === "fa" ? "یک جمع فعال" : "A lively community"}</span><span><MessageCircle size={13} />{lang === "fa" ? "گفت‌وگو همیشه ادامه دارد" : "The conversation keeps going"}</span></div>
        </div>
        <div className="cheraLandingScroll"><span>01</span><i />SCROLL TO EXPLORE</div>
      </section>

      <section className="cheraLandingCommunity" id="community">
        <div className="cheraLandingSectionHead"><span className="cheraLandingKicker">{t.communityTag}</span><h2>{t.communityTitle}</h2><p>{t.communityBody}</p></div>
        <div className="cheraLandingFeatureGrid">
          {t.features.map((feature, i) => <article className="cheraLandingFeature" key={feature[0]}><span className="cheraLandingFeatureIcon">{i === 0 ? <Users size={21} /> : i === 1 ? <Hash size={21} /> : <MessageCircle size={21} />}</span><small>0{i + 1}</small><h3>{feature[0]}</h3><p>{feature[1]}</p></article>)}
        </div>
      </section>

      <section className="cheraLandingCinema" id="cinema">
        <div className="cheraLandingCinemaArt"><div className="cheraLandingCinemaScreen"><Play size={26} fill="currentColor" /><span>CHERA WATCH ROOM</span></div><div className="cheraLandingCinemaSeat seatOne" /><div className="cheraLandingCinemaSeat seatTwo" /><div className="cheraLandingCinemaSeat seatThree" /></div>
        <div className="cheraLandingCinemaCopy"><span className="cheraLandingKicker">{t.cinemaTag}</span><h2>{t.cinemaTitle}</h2><p>{t.cinemaBody}</p><a className="cheraLandingSecondary" href="/app"><Film size={17} />{t.cinemaButton}<ArrowUpRight size={16} /></a></div>
      </section>

      <section className="cheraLandingMobile" id="about"><div><span className="cheraLandingKicker">{t.soon}</span><h2>{t.mobileTitle}</h2><p>{t.mobileBody}</p></div><a href="/download" className="cheraLandingMobileIcon"><Smartphone size={30} /><span>{t.soon}</span></a></section>
      <footer className="cheraLandingFooter"><a className="cheraLandingBrand" href="/"><span><Play size={22} fill="currentColor" /></span><b>CHERA<small>CONNECT · CHAT · WATCH · MORE</small></b></a><p>{t.footer}</p><span>© {new Date().getFullYear()} CHERA</span></footer>
    </main>
  );
}
