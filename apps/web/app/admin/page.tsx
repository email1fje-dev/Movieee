"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, Film, CalendarClock, Megaphone, LockKeyhole, Upload, RefreshCw, Clapperboard, Users, Radio, XCircle } from "lucide-react";
import { supabase } from "../../lib/supabase";

type Movie = { id: string; title: string; duration_minutes: number | null; created_at?: string };
type Screening = { id: string; movie_title: string; cinema_slug: string; starts_at: string; ends_at: string; status: string };
type Announcement = { id: string; title: string; body: string; audience: string; publish_at: string | null; published_at: string | null };

const halls = ["Watch Together Room"];
const field = "field";

export default function Admin() {
  const [title, setTitle] = useState("");
  const [hall, setHall] = useState("Watch Together Room");
  const [starts, setStarts] = useState("");
  const [duration, setDuration] = useState("120");
  const [notice, setNotice] = useState("");
  const [movieFile, setMovieFile] = useState<File | null>(null);
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [movieDuration, setMovieDuration] = useState("120");
  const [selectedMovieId, setSelectedMovieId] = useState("");
  const [announcementTitle, setAnnouncementTitle] = useState("");
  const [announcementBody, setAnnouncementBody] = useState("");
  const [announcementTime, setAnnouncementTime] = useState("");
  const [audience, setAudience] = useState("all");
  const [msg, setMsg] = useState("");
  const [uploadMsg, setUploadMsg] = useState("");
  const [announceMsg, setAnnounceMsg] = useState("");
  const [movies, setMovies] = useState<Movie[]>([]);
  const [screenings, setScreenings] = useState<Screening[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");

  const owner = useCallback(async () => {
    if (!supabase) { setMsg("Configure Supabase environment variables first."); return null; }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setMsg("Sign in with the Owner account first."); return null; }
    if (user.app_metadata?.role !== "owner" && user.app_metadata?.role !== "admin") { setMsg("This account does not have CHERA admin permissions."); return null; }
    return user;
  }, []);

  const refresh = useCallback(async () => {
    if (!supabase) { setLoading(false); setMsg("Supabase is not configured."); return; }
    setLoading(true);
    const user = await supabase.auth.getUser();
    if (!user.data.user) { setLoading(false); setMsg("Sign in with the Owner account to view this dashboard."); return; }
    if (user.data.user.app_metadata?.role !== "owner" && user.data.user.app_metadata?.role !== "admin") { setLoading(false); setMsg("This account does not have CHERA admin permissions."); return; }
    const [movieResult, screeningResult, announcementResult] = await Promise.all([
      supabase.from("movies").select("id,title,duration_minutes,created_at").order("created_at", { ascending: false }).limit(8),
      supabase.from("screenings").select("id,movie_title,cinema_slug,starts_at,ends_at,status").order("starts_at", { ascending: true }).limit(12),
      supabase.from("announcements").select("id,title,body,audience,publish_at,published_at").order("publish_at", { ascending: false }).limit(8)
    ]);
    if (movieResult.error) setMsg(movieResult.error.message);
    if (screeningResult.error) setMsg(screeningResult.error.message);
    if (announcementResult.error) setMsg(announcementResult.error.message);
    setMovies((movieResult.data ?? []) as Movie[]);
    setScreenings((screeningResult.data ?? []) as Screening[]);
    setAnnouncements((announcementResult.data ?? []) as Announcement[]);
    setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function uploadMovie() {
    setUploadMsg("");
    const user = await owner();
    if (!user || !supabase) return;
    if (!title.trim() || !movieFile) { setUploadMsg("Enter a movie title and choose a video file."); return; }
    if (!movieFile.type.startsWith("video/")) { setUploadMsg("Choose a supported video file."); return; }
    if (movieFile.size > 2 * 1024 * 1024 * 1024) { setUploadMsg("This upload is over 2 GB. Use a storage workflow designed for large media files."); return; }
    const safe = (name: string) => name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const mediaPath = user.id + "/" + crypto.randomUUID() + "-" + safe(movieFile.name);
    const { error: mediaError } = await supabase.storage.from("movie-media").upload(mediaPath, movieFile, { contentType: movieFile.type, upsert: false });
    if (mediaError) { setUploadMsg(mediaError.message); return; }
    let posterPath: string | null = null;
    if (posterFile) {
      posterPath = user.id + "/" + crypto.randomUUID() + "-" + safe(posterFile.name);
      const { error } = await supabase.storage.from("movie-posters").upload(posterPath, posterFile, { contentType: posterFile.type, upsert: false });
      if (error) { setUploadMsg("Video uploaded, but poster upload failed: " + error.message); return; }
    }
    const { error } = await supabase.from("movies").insert({ title: title.trim(), duration_minutes: Number(movieDuration) || null, media_path: mediaPath, poster_path: posterPath, uploaded_by: user.id });
    setUploadMsg(error ? error.message : "Movie uploaded and added to the library.");
    if (!error) { setTitle(""); setMovieFile(null); setPosterFile(null); await refresh(); }
  }

  async function saveScreening() {
    setMsg("");
    const user = await owner();
    if (!user || !supabase) return;
    const start = new Date(starts);
    const minutes = Number(duration);
    const selectedMovie = movies.find(m => m.id === selectedMovieId);
    if (!selectedMovie || !starts || Number.isNaN(start.getTime()) || !Number.isFinite(minutes) || minutes < 1) { setMsg("Choose a movie from your library, a valid start time and duration."); return; }
    const end = new Date(start.getTime() + minutes * 60000);
    const { error } = await supabase.from("screenings").insert({ movie_id: selectedMovie.id, movie_title: selectedMovie.title, cinema_slug: hall.toLowerCase().replaceAll(" ", "-"), starts_at: start.toISOString(), ends_at: end.toISOString(), announcement: notice, status: "scheduled", created_by: user.id });
    setMsg(error ? error.message : "Screening saved.");
    if (!error) { setNotice(""); setStarts(""); setSelectedMovieId(""); await refresh(); }
  }

  async function publishAnnouncement() {
    setAnnounceMsg("");
    const user = await owner();
    if (!user || !supabase) return;
    if (!announcementTitle.trim() || !announcementBody.trim()) { setAnnounceMsg("Add an announcement title and message."); return; }
    const scheduled = announcementTime ? new Date(announcementTime) : null;
    const now = new Date();
    const { error } = await supabase.from("announcements").insert({ title: announcementTitle.trim(), body: announcementBody.trim(), audience, cinema_slug: audience === "cinema" ? hall.toLowerCase().replaceAll(" ", "-") : null, publish_at: scheduled ? scheduled.toISOString() : null, published_at: !scheduled || scheduled <= now ? now.toISOString() : null, created_by: user.id });
    setAnnounceMsg(error ? error.message : "Announcement saved.");
    if (!error) { setAnnouncementTitle(""); setAnnouncementBody(""); setAnnouncementTime(""); await refresh(); }
  }

  async function setScreeningStatus(id: string,status:"live"|"completed") {
    if (!supabase || busyId) return;
    setBusyId(id);
    const { error } = await supabase.from("screenings").update({ status }).eq("id", id);
    setMsg(error ? error.message : status === "live" ? "The screening is live. Ticket holders can watch." : "Screening completed.");
    await refresh();
    setBusyId("");
  }

  async function cancelScreening(id: string) {
    if (!supabase || busyId) return;
    setBusyId(id);
    const { error } = await supabase.from("screenings").update({ status: "cancelled" }).eq("id", id);
    setMsg(error ? error.message : "Screening cancelled.");
    await refresh();
    setBusyId("");
  }

  const liveCount = screenings.filter((s) => s.status === "live").length;
  const upcomingCount = screenings.filter((s) => s.status === "scheduled").length;

  return <main className="cheraAdmin" dir="ltr">
    <header className="cheraAdminTop">
      <a className="watchBrand" href="/"><span>✦</span> CHERA <small>ADMIN STUDIO</small></a>
      <nav><a href="/app">Watch room ↗</a><a href="/community">Community ↗</a><button className="watchIconBtn" onClick={() => void refresh()} disabled={loading}><RefreshCw size={16}/></button></nav>
    </header>
    <div className="cheraAdminBody">
      <aside className="cheraAdminSide">
        <span className="cheraAdminOverline">WORKSPACE</span>
        <a className="active" href="#overview"><ShieldCheck size={16}/> Overview</a>
        <a href="#library"><Film size={16}/> Movie library</a>
        <a href="#premiere"><CalendarClock size={16}/> Premieres</a>
        <a href="#announcements"><Megaphone size={16}/> Announcements</a>
        <a href="/community"><Users size={16}/> Community</a>
        <div className="cheraAdminSideFoot"><LockKeyhole size={15}/> Owner access<br/><small>Protected by Supabase policies</small></div>
      </aside>
      <div className="cheraAdminContent">
        <section className="cheraAdminWelcome" id="overview">
          <div><span className="cheraAdminOverline">CHERA CONTROL CENTER</span><h1>Good to see you.</h1><p>Your command center for films, premieres and the CHERA community.</p></div>
          <div className="cheraAdminWelcomeActions"><span className="cheraAdminSecure"><span/> SYSTEM SECURE</span><a className="cheraAdminGoldBtn" href="/app">Open watch room ↗</a></div>
        </section>
        {msg&&<div className="cheraAdminNotice" role="status">{msg}</div>}
        <div className="cheraAdminStats">
          <article><span>LIBRARY</span><Film size={18}/><strong>{movies.length}</strong><small>Recent movies</small></article>
          <article><span>ON AIR</span><Radio size={18}/><strong>{liveCount}</strong><small>Live premieres</small></article>
          <article><span>UP NEXT</span><CalendarClock size={18}/><strong>{upcomingCount}</strong><small>Scheduled premieres</small></article>
        </div>
        <div className="cheraAdminSectionHead" id="library"><div><span className="cheraAdminOverline">CONTENT</span><h2>Movie library</h2><p>Upload films and artwork you own or are authorized to distribute.</p></div><span className="cheraAdminCount">{movies.length} ITEMS</span></div>
        <div className="cheraAdminGrid">
          <section className="cheraAdminCard">
            <div className="cheraAdminCardHead"><div className="cheraAdminIcon"><Upload size={19}/></div><div><h3>Add a film</h3><p>Build your CHERA catalog</p></div></div>
            <label>Movie title<input className="cheraAdminField" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Enter movie title"/></label>
            <label>Duration · minutes<input className="cheraAdminField" type="number" min="1" value={movieDuration} onChange={e=>setMovieDuration(e.target.value)}/></label>
            <label>Video file<input className="cheraAdminField cheraAdminFile" type="file" accept="video/mp4,video/webm,video/quicktime" onChange={e=>setMovieFile(e.target.files?.[0]??null)}/></label>
            <label>Poster artwork · optional<input className="cheraAdminField cheraAdminFile" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setPosterFile(e.target.files?.[0]??null)}/></label>
            <button className="cheraAdminGoldBtn" onClick={()=>void uploadMovie()} disabled={!title.trim()||!movieFile||!!busyId}><Upload size={15}/> Upload to library</button>
            {uploadMsg&&<p className="cheraAdminFeedback">{uploadMsg}</p>}
          </section>
          <section className="cheraAdminCard" id="premiere">
            <div className="cheraAdminCardHead"><div className="cheraAdminIcon"><CalendarClock size={19}/></div><div><h3>Schedule a premiere</h3><p>Set the shared room countdown</p></div></div>
            <label>Select a film<select className="cheraAdminField" value={selectedMovieId} onChange={e=>setSelectedMovieId(e.target.value)}><option value="">Choose from your library</option>{movies.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
            <label>Room<select className="cheraAdminField" value={hall} onChange={e=>setHall(e.target.value)}>{halls.map(h=><option key={h}>{h}</option>)}</select></label>
            <label>Premiere date & time<input className="cheraAdminField" type="datetime-local" value={starts} onChange={e=>setStarts(e.target.value)}/></label>
            <label>Duration · minutes<input className="cheraAdminField" type="number" min="1" value={duration} onChange={e=>setDuration(e.target.value)}/></label>
            <label>Room message<textarea className="cheraAdminField" rows={3} value={notice} onChange={e=>setNotice(e.target.value)} placeholder="A short message shown with the countdown."/></label>
            <button className="cheraAdminGoldBtn" disabled={!selectedMovieId} onClick={()=>void saveScreening()}><Clapperboard size={15}/> Schedule premiere</button>
          </section>
        </div>
        <section className="cheraAdminWideCard">
          <div className="cheraAdminSectionHead compact"><div><span className="cheraAdminOverline">SCHEDULE</span><h2>Premiere timeline</h2><p>Manage the shared screening room.</p></div><span className="cheraAdminCount">{screenings.length} EVENTS</span></div>
          {loading?<p className="cheraAdminMuted">Loading schedule…</p>:<div className="cheraAdminRows">{screenings.map(s=><div className="cheraAdminRow" key={s.id}><div className="cheraAdminMovieMark"><Film size={18}/></div><div className="cheraAdminRowInfo"><strong>{s.movie_title}</strong><small>{new Date(s.starts_at).toLocaleString()} · {s.cinema_slug.replaceAll("-"," ")}</small></div><span className={"cheraAdminStatus "+s.status}>{s.status}</span><div className="cheraAdminRowActions">{s.status==="scheduled"&&<><button disabled={busyId===s.id} onClick={()=>void setScreeningStatus(s.id,"live")}><Radio size={13}/> Go live</button><button disabled={busyId===s.id} onClick={()=>void cancelScreening(s.id)}><XCircle size={13}/> Cancel</button></>}{s.status==="live"&&<button disabled={busyId===s.id} onClick={()=>void setScreeningStatus(s.id,"completed")}>Finish</button>}</div></div>)}{screenings.length===0&&<p className="cheraAdminMuted">No premieres yet. Schedule your first one above.</p>}</div>}
        </section>
        <div className="cheraAdminSectionHead" id="announcements"><div><span className="cheraAdminOverline">COMMUNICATION</span><h2>Announcements</h2><p>Publish updates to everyone in CHERA.</p></div></div>
        <div className="cheraAdminGrid">
          <section className="cheraAdminCard">
            <div className="cheraAdminCardHead"><div className="cheraAdminIcon"><Megaphone size={19}/></div><div><h3>Compose announcement</h3><p>Send now or schedule for later</p></div></div>
            <label>Headline<input className="cheraAdminField" value={announcementTitle} onChange={e=>setAnnouncementTitle(e.target.value)} placeholder="Movie night is coming!"/></label>
            <label>Message<textarea className="cheraAdminField" rows={4} value={announcementBody} onChange={e=>setAnnouncementBody(e.target.value)} placeholder="Write an update for the community…"/></label>
            <label>Audience<select className="cheraAdminField" value={audience} onChange={e=>setAudience(e.target.value)}><option value="all">Everyone</option><option value="cinema">Watch Together room</option></select></label>
            {audience==="cinema"&&<label>Room<select className="cheraAdminField" value={hall} onChange={e=>setHall(e.target.value)}>{halls.map(h=><option key={h}>{h}</option>)}</select></label>}
            <label>Publish later · optional<input className="cheraAdminField" type="datetime-local" value={announcementTime} onChange={e=>setAnnouncementTime(e.target.value)}/></label>
            <button className="cheraAdminGoldBtn" onClick={()=>void publishAnnouncement()}><Megaphone size={15}/> Publish announcement</button>
            {announceMsg&&<p className="cheraAdminFeedback">{announceMsg}</p>}
          </section>
          <section className="cheraAdminCard">
            <div className="cheraAdminCardHead"><div className="cheraAdminIcon"><Users size={19}/></div><div><h3>Recent announcements</h3><p>Latest community updates</p></div></div>
            <div className="cheraAdminRows">{announcements.map(a=><div className="cheraAdminRow" key={a.id}><div className="cheraAdminMovieMark"><Megaphone size={16}/></div><div className="cheraAdminRowInfo"><strong>{a.title}</strong><small>{a.audience==="all"?"Everyone":"Watch room"} · {a.published_at?"Published":"Scheduled"}</small></div><span className={"cheraAdminStatus "+(a.published_at?"live":"scheduled")}>{a.published_at?"LIVE":"QUEUED"}</span></div>)}{announcements.length===0&&<p className="cheraAdminMuted">No announcements yet.</p>}</div>
          </section>
        </div>
        <section className="cheraAdminWideCard">
          <div className="cheraAdminSectionHead compact"><div><span className="cheraAdminOverline">CATALOG</span><h2>Recently added films</h2></div><span className="cheraAdminCount">{movies.length} ITEMS</span></div>
          <div className="cheraAdminRows">{movies.map(m=><div className="cheraAdminRow" key={m.id}><div className="cheraAdminMovieMark"><Film size={18}/></div><div className="cheraAdminRowInfo"><strong>{m.title}</strong><small>{m.duration_minutes?m.duration_minutes+" minutes":"Duration not set"}</small></div><span className="cheraAdminStatus live">IN LIBRARY</span></div>)}{movies.length===0&&<p className="cheraAdminMuted">Your library is empty. Upload your first film to get started.</p>}</div>
        </section>
        <footer className="cheraAdminFooter"><LockKeyhole size={14}/> CHERA ADMIN · Owner permissions are enforced by Supabase. Never expose a service-role key in the browser.</footer>
      </div>
    </div>
  </main>;
}
}
