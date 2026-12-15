"use client";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {supabase} from "../../lib/supabase";
import {Clapperboard,Upload,ImagePlus,Film,CheckCircle2,Clock3,ShieldCheck,Sparkles,ArrowRight,LoaderCircle} from "lucide-react";

type Submission={id:string,title:string,description:string,status:string,created_at:string};
export default function SubmitMoviePage(){
 const router=useRouter();
 const [userId,setUserId]=useState("");
 const [title,setTitle]=useState("");
 const [description,setDescription]=useState("");
 const [video,setVideo]=useState<File|null>(null);
 const [poster,setPoster]=useState<File|null>(null);
 const [videoPreview,setVideoPreview]=useState("");
 const [posterPreview,setPosterPreview]=useState("");
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [mine,setMine]=useState<Submission[]>([]);
 const [lang,setLang]=useState<"fa"|"en">("fa");
 const fa=lang==="fa";
 useEffect(()=>{const l=localStorage.getItem("chera-language");if(l==="en")setLang("en");(async()=>{if(!supabase){router.replace("/login");return;}const {data:{user}}=await supabase.auth.getUser();if(!user){router.replace("/login");return;}setUserId(user.id);const {data}=await supabase.from("movie_submissions").select("id,title,description,status,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(10);setMine(data??[]);})();},[router]);
 useEffect(()=>{if(video){const u=URL.createObjectURL(video);setVideoPreview(u);return()=>URL.revokeObjectURL(u)}setVideoPreview("")},[video]);
 useEffect(()=>{if(poster){const u=URL.createObjectURL(poster);setPosterPreview(u);return()=>URL.revokeObjectURL(u)}setPosterPreview("")},[poster]);
 async function submit(){
  setNotice("");
  if(!supabase||!userId)return;
  if(title.trim().length<2||description.trim().length<20||!video||!poster){setNotice(fa?"عنوان، توضیحات حداقل ۲۰ کاراکتری، فایل فیلم و کاور لازمه.":"Add a title, a description of at least 20 characters, video and poster.");return;}
  if(!video.type.startsWith("video/")||video.size>1024*1024*1024){setNotice(fa?"فرمت ویدئو معتبر نیست یا حجمش بیشتر از ۱ گیگابایته.":"Video must be a supported video file under 1 GB.");return;}
  if(!poster.type.startsWith("image/")||poster.size>10*1024*1024){setNotice(fa?"کاور باید تصویر و حداکثر ۱۰ مگابایت باشه.":"Poster must be an image under 10 MB.");return;}
  setBusy(true);
  const safe=(n:string)=>n.replace(/[^a-zA-Z0-9._-]/g,"_").slice(-100);
  const base="submissions/"+userId+"/"+crypto.randomUUID();
  const mediaPath=base+"/film-"+safe(video.name);
  const posterPath=base+"/poster-"+safe(poster.name);
  const m=await supabase.storage.from("movie-media").upload(mediaPath,video,{contentType:video.type,upsert:false});
  if(m.error){setNotice(m.error.message);setBusy(false);return;}
  const p=await supabase.storage.from("movie-posters").upload(posterPath,poster,{contentType:poster.type,upsert:false});
  if(p.error){await supabase.storage.from("movie-media").remove([mediaPath]);setNotice(p.error.message);setBusy(false);return;}
  const {error}=await supabase.from("movie_submissions").insert({user_id:userId,title:title.trim(),description:description.trim(),media_path:mediaPath,poster_path:posterPath});
  if(error){await supabase.storage.from("movie-media").remove([mediaPath]);await supabase.storage.from("movie-posters").remove([posterPath]);setNotice(error.message.includes("Daily movie")?(fa?"سقف ارسال روزانه‌ات پر شده؛ فردا دوباره امتحان کن.":"Daily submission limit reached. Try again tomorrow."):error.message);setBusy(false);return;}
  setNotice(fa?"فیلمت با موفقیت برای بررسی ارسال شد!":"Your film has been submitted for review!");
  setTitle("");setDescription("");setVideo(null);setPoster(null);
  const {data}=await supabase.from("movie_submissions").select("id,title,description,status,created_at").eq("user_id",userId).order("created_at",{ascending:false}).limit(10);setMine(data??[]);setBusy(false);
 }
 return <main className="submitCinema" dir={fa?"rtl":"ltr"}>
  <header className="submitNav"><a href="/" className="submitBrand"><span>✦</span> CHERA <span className="christmasEdition">Christmas Edition</span> <small>STUDIOS</small></a><button onClick={()=>router.push("/community")}>{fa?"بازگشت به کامیونیتی":"Back to community"} <ArrowRight size={15}/></button></header>
  <section className="submitHero"><div className="submitHeroGlow"/><span className="submitEyebrow"><Sparkles size={14}/> {fa?"استودیوی سازندگان CHERA":"THE CHERA CREATOR STUDIO"}</span><h1>{fa?<>داستانت رو<br/><em>روی پرده بیار.</em></>:<>Your story.<br/><em>Our big screen.</em></>}</h1><p>{fa?"فیلمت رو برای نمایش در سینمای CHERA بفرست. تیم ما بررسیش می‌کنه و در صورت تأیید، برای یک اکران رسمی آماده می‌شه.":"Submit your film to CHERA. Our team reviews every submission and may select it for an official screening."}</p><div className="submitHeroStats"><span><ShieldCheck size={16}/> {fa?"بررسی توسط ادمین":"Curated by admins"}</span><span><Clapperboard size={16}/> {fa?"اکران با برنامه‌ریزی":"Scheduled premieres"}</span><span><CheckCircle2 size={16}/> {fa?"رایگان برای ارسال":"Free to submit"}</span></div></section>
  <section className="submitLayout"><div className="submitFormCard"><div className="submitSectionTitle"><div><span>{fa?"فرصت دیده‌شدن":"YOUR MOMENT"}</span><h2>{fa?"فیلمت رو معرفی کن":"Pitch your film"}</h2></div><Clapperboard size={26}/></div>
   <label className="submitLabel">{fa?"نام فیلم":"Film title"}<input value={title} maxLength={100} onChange={e=>setTitle(e.target.value)} placeholder={fa?"مثلاً: آخرین ایستگاه":"e.g. The Last Stop"}/></label>
   <label className="submitLabel">{fa?"درباره فیلم":"Synopsis"}<textarea value={description} maxLength={2000} rows={5} onChange={e=>setDescription(e.target.value)} placeholder={fa?"داستان فیلم، ژانر و چیزی که خاصش می‌کنه رو بنویس...":"Tell us the story, genre and what makes it special..."}/><small>{description.length}/2000</small></label>
   <div className="submitUploadGrid"><label className="submitUploadBox"><input type="file" accept="video/*" onChange={e=>setVideo(e.target.files?.[0]??null)}/><span className="submitUploadIcon"><Film size={24}/></span><b>{fa?"فایل اصلی فیلم":"Film file"}</b><small>{video?video.name:(fa?"MP4، MOV و ... · حداکثر ۱ گیگابایت":"MP4, MOV etc · up to 1 GB")}</small>{videoPreview&&<video src={videoPreview} muted className="submitVideoPreview"/>}<span className="submitUploadAction"><Upload size={15}/> {fa?"انتخاب ویدئو":"Choose video"}</span></label>
   <label className="submitUploadBox submitPosterBox"><input type="file" accept="image/*" onChange={e=>setPoster(e.target.files?.[0]??null)}/>{posterPreview?<img src={posterPreview} alt="Poster preview"/>:<span className="submitUploadIcon"><ImagePlus size={24}/></span>}<b>{fa?"پوستر فیلم":"Film poster"}</b><small>{poster?poster.name:(fa?"تصویر عمودی و باکیفیت · حداکثر ۱۰ مگابایت":"Portrait artwork · up to 10 MB")}</small><span className="submitUploadAction"><ImagePlus size={15}/> {fa?"انتخاب کاور":"Choose poster"}</span></label></div>
   <div className="submitRules"><ShieldCheck size={18}/><p>{fa?"هر کاربر حداکثر ۳ فیلم در ۲۴ ساعت ارسال می‌کنه و فقط یک درخواست در انتظار بررسی می‌تونه داشته باشه. ارسال فیلم به معنی تضمین اکران نیست.":"Limit: 3 submissions per 24 hours, with only one pending review at a time. Submission does not guarantee a screening."}</p></div>
   {notice&&<div className="submitNotice">{notice}</div>}<button className="submitSend" disabled={busy} onClick={()=>void submit()}>{busy?<LoaderCircle className="submitSpin"/>:<Clapperboard size={19}/>} {busy?(fa?"در حال ارسال...":"Submitting..."):(fa?"ارسال برای بررسی":"Submit for review")}</button>
  </div><aside className="submitSide"><div className="submitSteps"><span>{fa?"مراحل بعدی":"WHAT HAPPENS NEXT"}</span><h3>{fa?"از آپلود تا اکران":"From upload to premiere"}</h3>{[[Upload,fa?"ارسال فیلم":"Submit your film",fa?"ویدئو، پوستر و توضیحاتت رو بفرست.":"Send your video, poster and synopsis."],[Clock3,fa?"بررسی تیم CHERA":"Team review",fa?"ادمین فیلم رو از نظر کیفیت و قوانین بررسی می‌کنه.":"An admin checks quality and guidelines."],[CheckCircle2,fa?"ورود به کتابخانه":"Added to the library",fa?"با تأیید، فیلم به کتابخانه اضافه می‌شه.":"Approved films join the movie library."],[Clapperboard,fa?"اکران رسمی":"Official screening",fa?"ادمین زمان اکران رو انتخاب می‌کنه.":"Admins choose when to schedule it."]].map(([I,t,d]:any,i)=><div className="submitStep" key={i}><i><I size={17}/></i><div><b>{t}</b><p>{d}</p></div></div>)}</div><div className="submitSideNote"><Sparkles size={18}/><b>{fa?"هر فیلم، یک فرصت تازه":"Every film deserves a chance"}</b><p>{fa?"بهترین نسخه از اثرت رو بفرست؛ پوستر جذاب و توضیحات کامل به تیم بررسی کمک می‌کنه.":"A clear poster and thoughtful synopsis help our team review your work."}</p></div></aside></section>
  <section className="submitHistory"><div><span>{fa?"پیگیری درخواست‌ها":"YOUR SUBMISSIONS"}</span><h2>{fa?"وضعیت فیلم‌های ارسالی":"Submission history"}</h2></div>{mine.length?mine.map(x=><article key={x.id}><div><b>{x.title}</b><small>{new Date(x.created_at).toLocaleDateString(fa?"fa-IR":"en-US")}</small></div><span className={"submitStatus "+x.status}>{x.status==="pending"?(fa?"در انتظار بررسی":"Pending"):x.status==="approved"?(fa?"تأیید شده":"Approved"):(fa?"رد شده":"Rejected")}</span></article>):<p>{fa?"هنوز فیلمی ارسال نکردی.":"You haven't submitted a film yet."}</p>}</section>
  <footer className="submitFooter">CHERA STUDIOS · YOUR STORY ON THE BIG SCREEN</footer>
 </main>
}
