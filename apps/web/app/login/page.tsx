"use client";
import {useState} from "react";
import {supabase} from "../../lib/supabase";

export default function Login(){
 const[email,setEmail]=useState("");
 const[password,setPassword]=useState("");
 const[busy,setBusy]=useState(false);
 const[msg,setMsg]=useState("");
 const[mode,setMode]=useState<"signin"|"signup">("signin");
 function friendlyError(error:any){
  const raw=String(error?.message||"");
  const lower=raw.toLowerCase();
  if(lower.includes("invalid login credentials"))return "Email or password is incorrect.";
  if(lower.includes("user already registered"))return "An account with this email already exists. Sign in instead.";
  if(lower.includes("password should be"))return raw;
  return raw||"Something went wrong. Please try again.";
 }
 async function submit(){
  if(!supabase){setMsg("Supabase is not configured.");return}
  if(!email.includes("@")){setMsg("Enter a valid email address.");return}
  if(password.length<(mode==="signup"?8:1)){setMsg(mode==="signup"?"Use at least 8 characters for your password.":"Enter your password.");return}
  setBusy(true);setMsg("");
  if(mode==="signin"){
   const{error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
   setBusy(false);
   if(error){setMsg(friendlyError(error));return}
   setMsg("Signed in. Opening CHERA…");window.location.assign("/community");return;
  }
  const{data,error}=await supabase.auth.signUp({email:email.trim(),password});
  setBusy(false);
  if(error){setMsg(friendlyError(error));return}
  if(!data.session){
   setMode("signin");
   setMsg("Account created. You can now sign in with your email and password.");
   return;
  }
  setMsg("Account created. Opening CHERA…");window.location.assign("/community");
 }
 return <main className="shell loginShell"><section className="loginCard">
  <a className="brand" href="/"><span className="mark">✦</span>CHERA <span className="christmasEdition">Christmas Edition</span></a>
  <div className="hubEyebrow" style={{marginTop:30}}>YOUR WORLD STARTS HERE</div>
  <h1>Welcome to CHERA.</h1><p>Sign in to enter the theater, find your communities and meet your friends.</p>
  <div className="loginTabs"><button className={mode==="signin"?"active":""} onClick={()=>{setMode("signin");setMsg("")}}>Sign in</button><button className={mode==="signup"?"active":""} onClick={()=>{setMode("signup");setMsg("")}}>Create account</button></div>
  <label>Email address<input className="field" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
  <label>Password<input className="field" type="password" autoComplete={mode==="signup"?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode==="signup"?"At least 8 characters":"Your password"}/></label>
  <button className="btn primary loginSubmit" disabled={busy} onClick={()=>void submit()}>{busy?"Please wait…":mode==="signup"?"Create account":"Sign in"}</button>
  {msg&&<p role="status" className="loginMessage">{msg}</p>}
  <a className="loginBack" href="/">← Back to CHERA</a>
 </section></main>
}
