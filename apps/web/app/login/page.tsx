"use client";
import {useState} from "react";
import {supabase} from "../../lib/supabase";

export default function Login(){
 const[email,setEmail]=useState("");
 const[password,setPassword]=useState("");
 const[busy,setBusy]=useState(false);
 const[msg,setMsg]=useState("");
 const[mode,setMode]=useState<"signin"|"signup"|"link">("signin");
 const[needsResend,setNeedsResend]=useState(false);
 function friendlyEmailError(error:any){
  const raw=String(error?.message||"");
  const lower=raw.toLowerCase();
  if(lower.includes("email address not authorized")||lower.includes("email_address_not_authorized")){
   return "Email delivery is not configured for this address. CHERA needs a custom SMTP sender in Supabase Auth before confirmation emails and sign-in links can reach everyone.";
  }
  if(lower.includes("rate limit")||lower.includes("too many requests")||lower.includes("only request this after")){
   return "Too many email attempts. Please wait a little before trying again.";
  }
  return raw||"Something went wrong. Please try again.";
 }
 async function submit(){
  if(!supabase){setMsg("Supabase is not configured.");return}
  if(!email.includes("@")){setMsg("Enter a valid email address.");return}
  if(mode!=="link"&&password.length<(mode==="signup"?8:6)){setMsg(mode==="signup"?"Use at least 8 characters for your password.":"Enter your password.");return}
  setBusy(true);setMsg("");setNeedsResend(false);
  if(mode==="signin"){
   const{error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
   setBusy(false);
   if(error){setMsg(friendlyEmailError(error));return}
   setMsg("Signed in. Opening CHERA…");window.location.assign("/community");return;
  }
  if(mode==="signup"){
   const{data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:window.location.origin+"/auth/callback"}});
   setBusy(false);
   if(error){setMsg(friendlyEmailError(error));setNeedsResend(true);return}
   if(!data.session){setNeedsResend(true);setMsg("Account created. Check your inbox and spam folder for the confirmation email. If no email arrives, CHERA's Supabase SMTP sender needs to be configured.");return}
   setMsg("Account created. Opening CHERA…");window.location.assign("/community");return;
  }
  const{error}=await supabase.auth.signInWithOtp({email:email.trim(),options:{emailRedirectTo:window.location.origin+"/auth/callback"}});
  setBusy(false);
  setMsg(error?friendlyEmailError(error):"Check your inbox and spam folder for your secure sign-in link.");
 }
 async function resend(){
  if(!supabase||!email.trim())return;
  setBusy(true);setMsg("");
  const{error}=await supabase.auth.resend({type:"signup",email:email.trim(),options:{emailRedirectTo:window.location.origin+"/auth/callback"}});
  setBusy(false);
  setMsg(error?friendlyEmailError(error):"Confirmation email requested again. Check your inbox and spam folder.");
 }
 return <main className="shell loginShell"><section className="loginCard">
  <a className="brand" href="/"><span className="mark">✦</span>CHERA</a>
  <div className="hubEyebrow" style={{marginTop:30}}>YOUR WORLD STARTS HERE</div>
  <h1>Welcome to CHERA.</h1><p>Sign in to enter the theater, find your communities and meet your friends.</p>
  <div className="loginTabs"><button className={mode==="signin"?"active":""} onClick={()=>{setMode("signin");setMsg("");setNeedsResend(false)}}>Sign in</button><button className={mode==="signup"?"active":""} onClick={()=>{setMode("signup");setMsg("");setNeedsResend(false)}}>Create account</button></div>
  <label>Email address<input className="field" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
  {mode!=="link"&&<label>Password<input className="field" type="password" autoComplete={mode==="signup"?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode==="signup"?"At least 8 characters":"Your password"}/></label>}
  <button className="btn primary loginSubmit" disabled={busy} onClick={()=>void submit()}>{busy?"Please wait…":mode==="signup"?"Create account":mode==="link"?"Send sign-in link":"Sign in"}</button>
  <button className="loginLink" onClick={()=>{setMode(mode==="link"?"signin":"link");setMsg("");setNeedsResend(false)}}>{mode==="link"?"Use password instead":"Sign in with email link"}</button>
  {needsResend&&mode==="signup"&&<button className="loginLink" disabled={busy||!email.trim()} onClick={()=>void resend()}>{busy?"Please wait…":"Resend confirmation email"}</button>}
  {msg&&<p role="status" className="loginMessage">{msg}</p>}
  <a className="loginBack" href="/">← Back to CHERA</a>
 </section></main>
}
