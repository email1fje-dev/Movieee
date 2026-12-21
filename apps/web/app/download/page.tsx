"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, Smartphone, Download as DownloadIcon, RefreshCw } from "lucide-react";

type Lang = "fa" | "en";
const APK_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/chera-app-releases/CHERA.apk`
  : "https://github.com/email1fje-dev/Movieee/releases/latest/download/CHERA.apk";
const copy = {
  fa: {
    back: "بازگشت به CHERA",
    eyebrow: "CHERA · اپلیکیشن موبایل",
    title: "دنیای CHERA همیشه همراهته.",
    body: "اپلیکیشن اندروید CHERA به همان حساب کاربری، سرورها، کانال‌ها، پیام‌های خصوصی و اکران‌های سایت متصل است. اطلاعات بین وب و اپ مشترک است.",
    download: "دانلود اپ اندروید",
    update: "آپدیت داخل اپلیکیشن",
    note: "نسخه‌های جدید از داخل خود اپ دریافت می‌شوند. برای تغییرات سیستمی اندروید ممکن است تأیید نصب توسط خود اندروید لازم باشد.",
    web: "ورود به نسخه وب"
  },
  en: {
    back: "Back to CHERA",
    eyebrow: "CHERA · MOBILE APP",
    title: "Your CHERA world, in your pocket.",
    body: "The CHERA Android app connects to the same account, servers, channels, direct messages and screenings as the website. Your data stays in sync across web and mobile.",
    download: "Download Android app",
    update: "In-app updates",
    note: "Compatible updates arrive inside the app. Android may still require confirmation when a system-level app update is installed.",
    web: "Open the web app"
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
        <div style={{ display: "grid", gap: 12, width: "100%", marginTop: 18 }}>
          <a className="cheraLandingPrimary" href={APK_URL}><DownloadIcon size={17} /> {t.download} <ArrowUpRight size={16} /></a>
          <span className="cheraDownloadSoon"><RefreshCw size={13} /> {t.update}</span>
          <p style={{ fontSize: 12, opacity: .75, lineHeight: 1.8 }}>{t.note}</p>
          <a className="cheraLandingPrimary" href="/community">{t.web} <ArrowUpRight size={16} /></a>
        </div>
      </section>
    </main>
  );
}
