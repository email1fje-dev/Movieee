"use client";

import { useState } from "react";

const endpoint = "https://qxzbhioidozzfwzbuhsr.supabase.co/functions/v1/chera-admin-password-recovery";

export default function AdminRecoveryPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);

  async function submit() {
    setMessage("");
    if (token.length < 32) return setMessage("توکن باید حداقل ۳۲ کاراکتر باشد.");
    if (password.length < 12) return setMessage("رمز جدید باید حداقل ۱۲ کاراکتر باشد.");
    if (password !== confirm) return setMessage("تکرار رمز با رمز جدید یکسان نیست.");
    setBusy(true);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-chera-reset-token": token },
        body: JSON.stringify({ password }),
        cache: "no-store",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "بازیابی رمز انجام نشد.");
      setDone(true);
      setMessage("رمز ادمین با موفقیت تنظیم شد. حالا صفحه و تابع موقت را حذف و توکن را از Secrets پاک کن.");
      setToken(""); setPassword(""); setConfirm("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "خطای نامشخص");
    } finally { setBusy(false); }
  }

  return <main className="shell loginShell"><section className="loginCard">
    <a className="brand" href="/"><span className="mark">✦</span>CHERA</a>
    <div className="hubEyebrow" style={{ marginTop: 30 }}>TEMPORARY ACCOUNT RECOVERY</div>
    <h1>بازیابی رمز ادمین</h1>
    <p>این فرم فقط برای تنظیم رمز حساب مالک CHERA ساخته شده است. اطلاعات فرم مستقیماً به تابع امن Supabase ارسال می‌شود.</p>
    {!done && <>
      <label>توکن موقت بازیابی<input className="field" type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)} placeholder="توکن ثبت‌شده در Supabase" /></label>
      <label>رمز جدید<input className="field" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="حداقل ۱۲ کاراکتر" /></label>
      <label>تکرار رمز جدید<input className="field" type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="رمز جدید را دوباره وارد کن" /></label>
      <button className="btn primary loginSubmit" disabled={busy} onClick={() => void submit()}>{busy ? "در حال تنظیم رمز…" : "تنظیم رمز ادمین"}</button>
    </>}
    {message && <p role="status" className="loginMessage">{message}</p>}
    <a className="loginBack" href="/login">بازگشت به ورود</a>
  </section></main>;
}
