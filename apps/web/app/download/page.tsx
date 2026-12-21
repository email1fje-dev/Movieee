"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, Smartphone } from "lucide-react";

type Lang = "fa" | "en";
const copy = {
  fa: {
    back: "بازگشت به CHERA",
    eyebrow: "CHERA · اپلیکیشن موبایل",
    title: "اپلیکیشن CHERA به‌زودی منتشر می‌شه.",
    body: "نسخهٔ موبایل CHERA برای اندروید و iOS در حال آماده‌سازیه. فعلاً می‌تونی از تمام قابلیت‌های پیام‌رسان اجتماعی CHERA، از جمله سرورها، کانال‌ها و پیام خصوصی، در نسخهٔ وب روی موبایل، تبلت یا کامپیوتر استفاده کنی.",
    soon: "به‌زودی",
    web: "ورود به پیام‌رسان وب"
  },
  en: {
    back: "Back to CHERA",
    eyebrow: "CHERA · MOBILE APP",
    title: "The CHERA mobile app is coming soon.",
    body: "The CHERA app for Android and iOS is in development. Until launch, you can use the full social messaging experience — servers, channels, and direct messages — in the web app on your phone, tablet, or computer.",
    soon: "COMING SOON",
    web: "Open the messaging app"
  }
} as const;

export default function Download() {
  const [lang, setLang] = useState<Lang>("fa");
  useEffect(() => {
    const saved = localStorage.getItem("chera-language");
    const next: Lang = saved === "en" ? "en" : "fa";
    setLang(next);
    document.documentElement.lang = next;
    document.documentElement.dir = next === "fa" ? "rtl" : "ltr";
  }, []);
  const t = copy[lang];
  return (
    <main className="cheraDownloadPage" dir={lang === "fa" ? "rtl" : "ltr"}>
      <a className="cheraDownloadBack" href="/"><ArrowLeft size={16} /> {t.back}</a>
      <section className="cheraDownloadCard">
        <span className="cheraDownloadIcon"><Smartphone size={32} /></span>
        <span className="cheraDownloadEyebrow">{t.eyebrow}</span>
        <h1>{t.title}</h1>
        <p>{t.body}</p>
        <span className="cheraDownloadSoon">{t.soon}</span>
        <a className="cheraLandingPrimary" href="/community">{t.web} <ArrowUpRight size={16} /></a>
      </section>
    </main>
  );
}
