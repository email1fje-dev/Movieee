"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, Film, CalendarClock, Megaphone, LockKeyhole, Upload, RefreshCw, Clapperboard, Users, Radio, XCircle } from "lucide-react";
import { supabase } from "../../lib/supabase";

type Movie = { id: string; title: string; duration_minutes: number | null; created_at?: string };
type Screening = { id: string; movie_title: string; cinema_slug: string; starts_at: string; ends_at: string; status: string };
type Announcement = { id: string; title: string; body: string; audience: string; publish_at: string | null; published_at: string | null };

const halls = ["Grand Hall", "Moonlight Hall", "Royal Hall"];
const field = "field";

export default function Admin() {
  const [title, setTitle] = useState("");
  const [hall, setHall] = useState("Grand Hall");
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

  return <main className="adminShell"><div className="adminWrap">
    <div className="adminTop"><a className="brand" href="/"><span className="mark">✦</span>CHERA <ShieldCheck color="#72a9e8" /></a><div style={{ display: "flex", gap: 10, alignItems: "center" }}><span className="adminTag">OWNER ACCESS</span><button className="btn" onClick={() => void refresh()} disabled={loading}><RefreshCw size={15}/> Refresh</button><a className="btn" href="/app">Open cinema ↗</a></div></div>
    <section className="adminHero"><p style={{ color: "#e9c987", letterSpacing: ".18em", fontSize: 11, margin: 0 }}>CHERA · CONTROL ROOM</p><h1 style={{ fontSize: "clamp(34px,5vw,54px)", margin: "13px 0 8px" }}>Premiere Control</h1><p style={{ color: "#c0ccdc", maxWidth: 650, lineHeight: 1.8, margin: 0 }}>Your cinema, your schedule. Manage the movie library, upcoming premieres and messages from one place.</p>
      <div className="adminStats"><div className="adminStat"><Film size={18} color="#e9c987"/><strong>{movies.length}</strong><small>Recent movies</small></div><div className="adminStat"><Radio size={18} color="#e9c987"/><strong>{liveCount}</strong><small>Live screenings</small></div><div className="adminStat"><CalendarClock size={18} color="#e9c987"/><strong>{upcomingCount}</strong><small>Upcoming premieres</small></div></div>
    </section>
    <div className="adminGrid">
      <section className="adminPanel"><h2><Upload size={19} style={{ verticalAlign: "middle", color: "#e9c987" }}/> Add to movie library</h2><p>Upload films and artwork that you own or are authorized to distribute.</p>
        <label>Movie title<input className={field} value={title} onChange={e => setTitle(e.target.value)} placeholder="The Magic Kingdom"/></label>
        <label>Duration (minutes)<input className={field} type="number" min="1" value={movieDuration} onChange={e => setMovieDuration(e.target.value)}/></label>
        <label>Video file<input className={field} type="file" accept="video/mp4,video/webm,video/quicktime" onChange={e => setMovieFile(e.target.files?.[0] ?? null)}/></label>
        <label>Poster image<input className={field} type="file" accept="image/png,image/jpeg,image/webp" onChange={e => setPosterFile(e.target.files?.[0] ?? null)}/></label>
        <button className="btn primary" style={{ marginTop: 10 }} onClick={() => void uploadMovie()}><Upload size={15}/> Upload movie</button>{uploadMsg && <p role="status">{uploadMsg}</p>}
      </section>
      <section className="adminPanel"><h2><CalendarClock size={19} style={{ verticalAlign: "middle", color: "#e9c987" }}/> Schedule a premiere</h2><p>Choose a hall and set the opening time for your next screening.</p>
        <label>Movie from library<select className={field} value={selectedMovieId} onChange={e => setSelectedMovieId(e.target.value)}><option value="">Choose an uploaded movie</option>{movies.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
        <label>Cinema hall<select className={field} value={hall} onChange={e => setHall(e.target.value)}>{halls.map(h => <option key={h}>{h}</option>)}</select></label>
        <label>Start time<input className={field} type="datetime-local" value={starts} onChange={e => setStarts(e.target.value)}/></label>
        <label>Duration (minutes)<input className={field} type="number" min="1" value={duration} onChange={e => setDuration(e.target.value)}/></label>
        <label>Screening note<textarea className={field} rows={3} value={notice} onChange={e => setNotice(e.target.value)} placeholder="A short message shown with the premiere."/></label>
        <button className="btn primary" style={{ marginTop: 10 }} disabled={!selectedMovieId} onClick={() => void saveScreening()}><Clapperboard size={15}/> Create screening</button>{msg && <p role="status">{msg}</p>}
      </section>
      <section className="adminPanel"><h2><Megaphone size={19} style={{ verticalAlign: "middle", color: "#e9c987" }}/> Announcements</h2><p>Send a message to everyone or target a specific cinema.</p>
        <label>Announcement title<input className={field} value={announcementTitle} onChange={e => setAnnouncementTitle(e.target.value)} placeholder="Movie night is coming!"/></label>
        <label>Message<textarea className={field} rows={3} value={announcementBody} onChange={e => setAnnouncementBody(e.target.value)} placeholder="Write your announcement..."/></label>
        <label>Audience<select className={field} value={audience} onChange={e => setAudience(e.target.value)}><option value="all">Everyone</option><option value="cinema">Selected cinema hall</option></select></label>
        {audience === "cinema" && <label>Hall<select className={field} value={hall} onChange={e => setHall(e.target.value)}>{halls.map(h => <option key={h}>{h}</option>)}</select></label>}
        <label>Publish later (optional)<input className={field} type="datetime-local" value={announcementTime} onChange={e => setAnnouncementTime(e.target.value)}/></label>
        <button className="btn primary" style={{ marginTop: 10 }} onClick={() => void publishAnnouncement()}><Megaphone size={15}/> Save announcement</button>{announceMsg && <p role="status">{announceMsg}</p>}
      </section>
      <section className="adminPanel"><h2><Users size={19} style={{ verticalAlign: "middle", color: "#e9c987" }}/> Recent activity</h2><p>Quick overview of your latest content and events.</p>
        {loading ? <p>Loading dashboard…</p> : <div className="adminList">{announcements.slice(0,4).map(a => <div className="adminListItem" key={a.id}><div><strong>{a.title}</strong><small>{a.audience === "all" ? "Everyone" : "Cinema audience"} · {a.published_at ? "Published" : "Scheduled"}</small></div><span className="adminTag">{a.published_at ? "LIVE" : "QUEUED"}</span></div>)}{announcements.length === 0 && <p>No announcements yet.</p>}</div>}
      </section>
    </div>
    <section className="adminPanel" style={{ marginTop: 18 }}><h2><CalendarClock size={19} style={{ verticalAlign: "middle", color: "#e9c987" }}/> Screening schedule</h2><p>Review upcoming events and cancel a screening if plans change.</p>
      {loading ? <p>Loading screenings…</p> : <div className="adminList">{screenings.map(s => <div className="adminListItem" key={s.id}><div><strong>{s.movie_title}</strong><small>{s.cinema_slug.replaceAll("-", " ")} · {new Date(s.starts_at).toLocaleString()} · {s.status}</small></div><div style={{ display: "flex", gap: 8, alignItems: "center" }}><span className="adminTag">{s.status.toUpperCase()}</span>{s.status === "scheduled" && <><button className="adminAction" disabled={busyId === s.id} onClick={() => void setScreeningStatus(s.id,"live")}><Radio size={13} style={{ verticalAlign: "middle" }}/> Go live</button><button className="adminAction" disabled={busyId === s.id} onClick={() => void cancelScreening(s.id)}><XCircle size={13} style={{ verticalAlign: "middle" }}/> Cancel</button></>}{s.status === "live" && <button className="adminAction" disabled={busyId === s.id} onClick={() => void setScreeningStatus(s.id,"completed")}>Finish</button>}</div></div>)}{screenings.length === 0 && <p>No screenings created yet.</p>}</div>}
    </section>
    <section className="adminPanel" style={{ marginTop: 18 }}><h2><Film size={19} style={{ verticalAlign: "middle", color: "#e9c987" }}/> Movie library</h2>
      {loading ? <p>Loading movies…</p> : <div className="adminList">{movies.map(m => <div className="adminListItem" key={m.id}><div><strong>{m.title}</strong><small>{m.duration_minutes ? m.duration_minutes + " minutes" : "Duration not set"}</small></div><span className="adminTag">LIBRARY</span></div>)}{movies.length === 0 && <p>Your library is empty. Upload your first film above.</p>}</div>}
    </section>
    <p style={{ color: "#8998af", fontSize: 12, marginTop: 24, display: "flex", alignItems: "center", gap: 8 }}><LockKeyhole size={14}/> Owner permissions are enforced by Supabase policies. Never expose a service-role key in the browser.</p>
  </div></main>;
}
