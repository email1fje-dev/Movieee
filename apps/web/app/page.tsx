"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Compass, Download, Film, Hash, Languages, MessageCircle, Monitor, Play, ShieldCheck, Smartphone, Sparkles, Users } from "lucide-react";

type Lang = "fa" | "en";
const copy = {
  fa: {
    nav: ["انجمن‌ها", "تماشای گروهی", "دربارهٔ CHERA"],
    eyebrow: "جایی برای آدم‌هایی که علایق مشترک دارند",
    title: <>فقط تماشا نکن.<br /><em>عضو یک جمع شو.</em></>,
    body: "با دوست‌های قدیمی گپ بزن، آدم‌های تازه پیدا کن، سرور خودت را بساز و هر وقت خواستی، با هم فیلم ببین.",
    web: "ورود به نسخهٔ وب",
    mobile: "دانلود اپ موبایل",
    soon: "به‌زودی",
    preview: "پیش‌نمایش انجمن",
    servers: "سرورها",
    channels: "کانال‌ها",
    chat: "گفت‌وگوی عمومی",
    members: "آنلاین",
    welcome: "به جمع CHERA خوش اومدی!",
    message: "امشب برای فیلم دیدن برنامه داریم؟",
    reply: "آره! بعد از گپ اینجا می‌ریم اتاق تماشا 🍿",
    communityTag: "هستهٔ اصلی CHERA",
    communityTitle: "سرور خودت را بساز؛ جمع خودت را پیدا کن.",
    communityBody: "برای هر علاقه یک فضای جدا داشته باش. کانال متنی بساز، پیام بده، فایل به اشتراک بگذار و با اعضای سرور در ارتباط بمان.",
    features: [["سرورهای عمومی و خصوصی", "برای دوست‌ها، گروه‌ها و کامیونیتی‌های بزرگ"], ["کانال‌های متنوع", "گفت‌وگوها را مرتب و موضوعی نگه دار"], ["پیام و ارتباط زنده", "در لحظه با اعضای جمع در ارتباط باش"]],
    cinemaTag: "یک تجربهٔ ویژه در کنار انجمن",
    cinemaTitle: "وقتی وقت فیلمه، پرده رو بالا ببر.",
    cinemaBody: "از فضای گفت‌وگو خارج شو و وارد اتاق تماشای CHERA شو؛ فیلم‌ها را با هم و هماهنگ تماشا کنید.",
    cinemaButton: "آشنایی با اتاق تماشا",
    footer: "یک جمع، هزاران گفت‌وگو، و کلی لحظهٔ مشترک.",
    mobileTitle: "CHERA روی موبایل هم میاد.",
    mobileBody: "اپلیکیشن اندروید و iOS در حال آماده‌سازیه. فعلاً از نسخهٔ وب روی موبایل، تبلت یا کامپیوتر استفاده کن."
  },
  en: {
    nav: ["Communities", "Watch together", "About CHERA"],
    eyebrow: "A place for people with shared interests",
    title: <>Don't just watch.<br /><em>Find your people.</em></>,
    body: "Catch up with friends, meet new people, build your own server, and whenever you're ready, watch a film together.",
    web: "Open the web app",
    mobile: "Get the mobile app",
    soon: "Coming soon",
    preview: "COMMUNITY PREVIEW",
    servers: "SERVERS",
    channels: "CHANNELS",
    chat: "general-chat",
    members: "ONLINE",
    welcome: "Welcome to CHERA!",
    message: "Are we planning a movie night?",
    reply: "Absolutely. Let's meet in the watch room 🍿",
    communityTag: "THE HEART OF CHERA",
    communityTitle: "Build your server. Find your people.",
    communityBody: "Give every interest its own space. Create text channels, chat, share files, and stay connected with your community.",
    features: [["Public and private servers", "For friends, groups, and growing communities"], ["Organized channels", "Keep every conversation in the right place"], ["Live conversations", "Stay close to your community in real time"]],
    cinemaTag: "A special experience alongside community",
    cinemaTitle: "When it's movie time, take your seats.",
    cinemaBody: "Step from the conversation into a CHERA watch room and enjoy films together, in sync.",
    cinemaButton: "Explore the watch room",
    footer: "One community, endless conversations, and moments worth sharing.",
    mobileTitle: "CHERA is coming to mobile.",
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
        <a className="cheraLandingBrand" href="/"><span>✦</span><b>CHERA<small>COMMUNITY & CINEMA</small></b></a>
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
            <aside className="cheraLandingServers"><span className="cheraLandingServerLogo active">✦</span><span className="cheraLandingServerLogo">G</span><span className="cheraLandingServerLogo">🎬</span><span className="cheraLandingServerAdd">+</span></aside>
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
              <div className="cheraLandingComposer"><span>{lang === "fa" ? "پیامت رو اینجا بنویس..." : "Message #general-chat..."}</span><b>＋</b></div>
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
      <footer className="cheraLandingFooter"><a className="cheraLandingBrand" href="/"><span>✦</span><b>CHERA<small>COMMUNITY & CINEMA</small></b></a><p>{t.footer}</p><span>© {new Date().getFullYear()} CHERA</span></footer>
    </main>
  );
}
