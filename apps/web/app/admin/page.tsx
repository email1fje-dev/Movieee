"use client";

import { useCallback, useEffect, useState } from "react";
import { Film, CalendarClock, Megaphone, LockKeyhole, Upload, RefreshCw, Clapperboard, Users, Radio, XCircle, ArrowUpRight, LayoutDashboard, Sparkles, HardDrive, CheckCircle2, BadgeCheck, Search } from "lucide-react";
import { supabase } from "../../lib/supabase";

type Movie = { id: string; title: string; duration_minutes: number | null; created_at?: string };
type Screening = { id: string; movie_title: string; cinema_slug: string; starts_at: string; ends_at: string; status: string; ticket_capacity:number };
type Announcement = { id: string; title: string; body: string; audience: string; publish_at: string | null; published_at: string | null };
type AdminProfile = { id: string; username: string | null; display_name: string; is_verified: boolean };
type AdminCommunity = { id: string; name: string; slug: string; is_verified: boolean; owner_id: string; is_public: boolean; created_at: string };
const halls = ["Watch Together Room"];

export default function Admin() {
  const [title, setTitle] = useState("");
  const [hall, setHall] = useState("Watch Together Room");
  const [starts, setStarts] = useState("");
  const [duration, setDuration] = useState("120");
  const [ticketCapacity, setTicketCapacity] = useState("40");
  const [notice, setNotice] = useState("");
  const [movieFile, setMovieFile] = useState<File | null>(null);
  const [movieUrl, setMovieUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState("");
  const [importProgress, setImportProgress] = useState(0);
  const [importBytes, setImportBytes] = useState(0);
  const [importTotalBytes, setImportTotalBytes] = useState(0);
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [movieDuration, setMovieDuration] = useState("120");
  const [selectedMovieId, setSelectedMovieId] = useState("");
  const [announcementTitle, setAnnouncementTitle] = useState("");
  const [announcementBody, setAnnouncementBody] = useState("");
  const [announcementTime, setAnnouncementTime] = useState("");
  const [audience, setAudience] = useState("all");
  const [msg, setMsg] = useState("");
  const [uploadMsg, setUploadMsg] = useState("");
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [announceMsg, setAnnounceMsg] = useState("");
  const [movies, setMovies] = useState<Movie[]>([]);
  const [screenings, setScreenings] = useState<Screening[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [profiles, setProfiles] = useState<AdminProfile[]>([]);
  const [adminCommunities, setAdminCommunities] = useState<AdminCommunity[]>([]);
  const [verificationSearch, setVerificationSearch] = useState("");
  const [verificationMsg, setVerificationMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [busyId, setBusyId] = useState("");

  const owner = useCallback(async () => {
    if (!supabase) { setMsg("Configure Supabase environment variables first."); return null; }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setMsg("Sign in with the Owner account first."); return null; }
    if (user.app_metadata?.role !== "owner" && user.app_metadata?.role !== "admin") { setMsg("This account does not have CHERA admin permissions."); return null; }
    return user;
  }, []);

  const refresh = useCallback(async () => {
    if (!supabase) { setLoading(false); setAuthorized(false); setMsg("Supabase is not configured."); return; }
    setLoading(true);
    const user = await supabase.auth.getUser();
    if (!user.data.user) { setLoading(false); setAuthorized(false); setMsg("Sign in with the Owner account to view this dashboard."); return; }
    if (user.data.user.app_metadata?.role !== "owner" && user.data.user.app_metadata?.role !== "admin") { setLoading(false); setAuthorized(false); setMsg("This account does not have CHERA admin permissions."); return; }
    setAuthorized(true);
    const [movieResult, screeningResult, announcementResult, profileResult, communityResult] = await Promise.all([
      supabase.from("movies").select("id,title,duration_minutes,created_at").order("created_at", { ascending: false }).limit(8),
      supabase.from("screenings").select("id,movie_title,cinema_slug,starts_at,ends_at,status,ticket_capacity").order("starts_at", { ascending: true }).limit(12),
      supabase.from("announcements").select("id,title,body,audience,publish_at,published_at").order("publish_at", { ascending: false }).limit(8),
      supabase.from("profiles").select("id,username,display_name,is_verified").order("display_name", { ascending: true }).limit(150),
      supabase.from("communities").select("id,name,slug,is_verified,owner_id,is_public,created_at").order("created_at", { ascending: false }).limit(200)
    ]);
    if (movieResult.error) setMsg(movieResult.error.message);
    if (screeningResult.error) setMsg(screeningResult.error.message);
    if (announcementResult.error) setMsg(announcementResult.error.message);
    if (profileResult.error) setVerificationMsg(profileResult.error.message);
    if (communityResult.error) setVerificationMsg(communityResult.error.message);
    setMovies((movieResult.data ?? []) as Movie[]);
    setScreenings((screeningResult.data ?? []) as Screening[]);
    setAnnouncements((announcementResult.data ?? []) as Announcement[]);
    setProfiles((profileResult.data ?? []) as AdminProfile[]);
    setAdminCommunities((communityResult.data ?? []) as AdminCommunity[]);
    setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if(!supabase||!authorized)return;
    const channel=supabase.channel("chera-admin-live")
      .on("postgres_changes",{event:"*",schema:"public",table:"screenings"},()=>void refresh())
      .on("postgres_changes",{event:"*",schema:"public",table:"movies"},()=>void refresh())
      .on("postgres_changes",{event:"*",schema:"public",table:"announcements"},()=>void refresh())
      .on("postgres_changes",{event:"*",schema:"public",table:"profiles"},()=>void refresh())
      .on("postgres_changes",{event:"*",schema:"public",table:"communities"},()=>void refresh())
      .subscribe();
    return()=>{void supabase!.removeChannel(channel)};
  },[refresh,authorized]);

  async function uploadMovie() {
    setUploadMsg("");
    const user = await owner();
    if (!user || !supabase) return;
    if (!title.trim() || !movieFile) { setUploadMsg("Enter a movie title and choose a video file."); return; }
    const videoExtension = /\.(mp4|m4v|mov|webm|mkv|avi|mpeg|mpg|ogv)$/i.test(movieFile.name);
    if (!movieFile.type.startsWith("video/") && !videoExtension) { setUploadMsg("Choose a video file from your device files."); return; }
    if (movieFile.size > 5 * 1024 * 1024 * 1024) { setUploadMsg("This file exceeds the single-request upload limit. Use a smaller file or the direct-link importer."); return; }
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) { setUploadMsg("Please sign in again."); return; }
    setUploadProgress(0);
    try {
      const signedResponse = await fetch("/api/admin/import-movie", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: "presign-put", fileName: movieFile.name, contentType: movieFile.type || "application/octet-stream" })
      });
      const signed = await signedResponse.json();
      if (!signedResponse.ok) throw new Error(signed.error || "Could not prepare Railway upload.");
      const uploadError = await new Promise<string | null>((resolve) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", signed.uploadUrl);
        xhr.setRequestHeader("Content-Type", movieFile.type || "application/octet-stream");
        xhr.upload.onprogress = (event) => { if (event.lengthComputable) setUploadProgress(Math.min(99, Math.round(event.loaded / event.total * 100))); };
        xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300 ? null : `Railway upload failed (${xhr.status}): ${xhr.responseText.slice(0, 250)}`);
        xhr.onerror = () => resolve("Network error while uploading the video.");
        xhr.onabort = () => resolve("Upload was cancelled.");
        xhr.send(movieFile);
      });
      if (uploadError) throw new Error(uploadError);
      setUploadProgress(100);
      let posterPath: string | null = null;
      if (posterFile) {
        posterPath = user.id + "/" + crypto.randomUUID() + "-" + posterFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const { error } = await supabase.storage.from("movie-posters").upload(posterPath, posterFile, { contentType: posterFile.type, upsert: false });
        if (error) throw new Error("Video uploaded, but poster upload failed: " + error.message);
      }
      const { error } = await supabase.from("movies").insert({ title: title.trim(), duration_minutes: Number(movieDuration) || null, media_path: signed.mediaPath, poster_path: posterPath, uploaded_by: user.id });
      if (error) throw new Error("Video uploaded, but adding it to the library failed: " + error.message);
      setUploadMsg("Movie uploaded to Railway Storage and added to the library.");
      setTitle(""); setMovieFile(null); setPosterFile(null); await refresh();
    } catch (error) {
      setUploadMsg(error instanceof Error ? error.message : "Movie upload failed.");
    } finally {
      window.setTimeout(() => setUploadProgress(null), 1800);
    }
  }

  async function importMovieFromUrl() {
    setUploadMsg("");
    if (!title.trim() || !movieUrl.trim()) { setUploadMsg("Enter the movie title and a direct video URL."); return; }
    setImporting(true);
    setImportProgress(0);
    setImportBytes(0);
    try {
      const user = await owner();
      if (!user || !supabase) throw new Error("Admin sign-in or permission check failed. Please sign in again.");
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Please sign in again.");
      const sourceUrl = movieUrl.trim();
      const fileName = sourceUrl.split(/[?#]/)[0].split("/").pop() || "movie.mp4";
      const requestApi = async (payload: Record<string, unknown>) => {
        const response = await fetch("/api/admin/import-movie", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify(payload)
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || `Import failed (HTTP ${response.status}).`);
        return result;
      };

      const sessionKey = "chera-resumable-movie-import";
      type ImportSession = { sourceUrl: string; fileName: string; uploadId: string; mediaPath: string; contentType: string; totalBytes: number; chunkBytes: number; offset: number; parts: { PartNumber: number; ETag: string }[] };
      let saved: ImportSession | null = null;
      try {
        const raw = sessionStorage.getItem(sessionKey);
        if (raw) {
          const parsed = JSON.parse(raw) as ImportSession;
          if (parsed.sourceUrl === sourceUrl && parsed.fileName === fileName && parsed.uploadId && Array.isArray(parsed.parts)) saved = parsed;
        }
      } catch { saved = null; }
      let session = saved;
      if (!session) {
        setImportStatus("Checking the source link and creating a resumable upload…");
        const initialized = await requestApi({ action: "init", url: sourceUrl, fileName });
        session = { sourceUrl, fileName, uploadId: initialized.uploadId, mediaPath: initialized.mediaPath, contentType: initialized.contentType, totalBytes: initialized.totalBytes, chunkBytes: initialized.chunkBytes, offset: 0, parts: [] };
        try { sessionStorage.setItem(sessionKey, JSON.stringify(session)); } catch {}
      } else {
        setImportStatus("Resuming the previous transfer…");
      }
      setImportBytes(session.offset);
      setImportTotalBytes(session.totalBytes);
      setImportProgress(Math.floor((session.offset / session.totalBytes) * 100));

      while (session.offset < session.totalBytes) {
        const startOffset = session.offset;
        const chunkNumber = Math.floor(startOffset / session.chunkBytes) + 1;
        const chunkCount = Math.ceil(session.totalBytes / session.chunkBytes);
        setImportStatus(`Downloading and saving chunk ${chunkNumber} of ${chunkCount}…`);
        let result: any = null;
        let lastError: unknown = null;
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            result = await requestApi({
              action: "chunk",
              url: session.sourceUrl,
              uploadId: session.uploadId,
              mediaPath: session.mediaPath,
              totalBytes: session.totalBytes,
              offset: startOffset
            });
            lastError = null;
            break;
          } catch (error) {
            lastError = error;
            if (attempt < 2) {
              setImportStatus(`Connection interrupted. Checking saved progress and retrying (${attempt + 1}/2)…`);
              await new Promise(resolve => window.setTimeout(resolve, 1200 * (attempt + 1)));
            }
          }
        }
        if (lastError) throw lastError;
        if (!result || !Number.isSafeInteger(result.offset) || result.offset <= startOffset && !result.complete) throw new Error("The upload did not advance. Please retry the import.");
        if (result.etag && result.partNumber) { session.parts = session.parts.filter(part => part.PartNumber !== result.partNumber); session.parts.push({ PartNumber: result.partNumber, ETag: result.etag }); }
        session.offset = result.offset;
        setImportBytes(session.offset);
        setImportProgress(Math.min(100, Math.floor((session.offset / session.totalBytes) * 100)));
        try { sessionStorage.setItem(sessionKey, JSON.stringify(session)); } catch {}
      }

      setImportStatus("Finalizing the video in Railway Storage…");
      await requestApi({ action: "complete", mediaPath: session.mediaPath, uploadId: session.uploadId, parts: session.parts });
      setImportStatus("Saving the movie details…");
      let posterPath: string | null = null;
      if (posterFile) {
        posterPath = user.id + "/" + crypto.randomUUID() + "-" + posterFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const { error } = await supabase.storage.from("movie-posters").upload(posterPath, posterFile, { contentType: posterFile.type, upsert: false });
        if (error) throw new Error("Video saved, but poster upload failed: " + error.message);
      }
      const { error } = await supabase.from("movies").insert({ title: title.trim(), duration_minutes: Number(movieDuration) || null, media_path: session.mediaPath, poster_path: posterPath, uploaded_by: user.id });
      if (error) throw new Error("Video saved, but adding it to the library failed: " + error.message);
      try { sessionStorage.removeItem(sessionKey); } catch {}
      setUploadMsg("Movie imported and saved to your library.");
      setTitle(""); setMovieUrl(""); setPosterFile(null);
      await refresh();
    } catch (error) {
      setUploadMsg(error instanceof Error ? error.message : "Movie import failed. You can retry to resume the saved transfer.");
    } finally {
      setImporting(false);
      setImportStatus("");
    }
  }

  async function saveScreening() {
    setMsg("");
    const user = await owner();
    if (!user || !supabase) return;
    const start = new Date(starts);
    const minutes = Number(duration);
    const selectedMovie = movies.find(m => m.id === selectedMovieId);
    if (!selectedMovie || !starts || Number.isNaN(start.getTime()) || !Number.isFinite(minutes) || minutes < 1 || !Number.isInteger(Number(ticketCapacity)) || Number(ticketCapacity)<1 || Number(ticketCapacity)>40) { setMsg("Choose a movie, valid start time and duration, and a ticket capacity from 1 to 40."); return; }
    const end = new Date(start.getTime() + minutes * 60000);
    const { error } = await supabase.from("screenings").insert({ movie_id: selectedMovie.id, movie_title: selectedMovie.title, cinema_slug: hall.toLowerCase().replaceAll(" ", "-"), starts_at: start.toISOString(), ends_at: end.toISOString(), announcement: notice, ticket_capacity:Number(ticketCapacity), status: "scheduled", created_by: user.id });
    setMsg(error ? error.message : "Screening saved.");
    if (!error) { setNotice(""); setStarts(""); setSelectedMovieId(""); setTicketCapacity("40"); await refresh(); }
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

  async function setUserVerified(id: string, is_verified: boolean) {
    if (!supabase || busyId) return;
    setBusyId(id); setVerificationMsg("");
    const { error } = await supabase.from("profiles").update({ is_verified }).eq("id", id);
    if (error) setVerificationMsg("Could not update verification: " + error.message);
    else setProfiles(old => old.map(p => p.id === id ? { ...p, is_verified } : p));
    setBusyId("");
  }

  async function setCommunityVerified(id: string, is_verified: boolean) {
    if (!supabase || busyId) return;
    setBusyId("community:" + id); setVerificationMsg("");
    const { error } = await supabase.from("communities").update({ is_verified }).eq("id", id);
    if (error) setVerificationMsg("Could not update server verification: " + error.message);
    else setAdminCommunities(old => old.map(c => c.id === id ? { ...c, is_verified } : c));
    setBusyId("");
  }

  const filteredProfiles = profiles.filter(p => ((p.display_name || "") + " " + (p.username || "")).toLowerCase().includes(verificationSearch.toLowerCase()));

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


  if(!authorized&&loading)return <main className="communityLoading" dir="ltr"><div className="communityLoadingBackdrop"><i/><i/><i/></div><section className="communityLoadingCard"><div className="communityLoadingBrand"><span>✦</span><b>CHERA</b><small>STUDIO</small></div><div className="communityLoadingOrb"><div className="communityLoadingRing"/><div className="communityLoadingCore"><span>✦</span></div><i/><i/><i/></div><div className="communityLoadingCopy"><span className="communityLoadingEyebrow">CHERA · SECURE WORKSPACE</span><h1>Preparing your studio</h1><p>Verifying administrator access and loading your workspace…</p></div><div className="communityLoadingProgress"><span/><span/><span/></div><small className="communityLoadingFoot">AUTHORIZED ACCESS ONLY</small></section></main>;
  if(!authorized)return <main className="adminStudio" dir="ltr"><section className="adminStudioNotice" role="status">{msg||"This area is restricted to CHERA administrators."}</section></main>;

  return <main className="adminStudio" dir="ltr">
    <header className="adminStudioTop">
      <a className="adminStudioBrand" href="/"><span>✦</span><b>CHERA</b><small>STUDIO</small></a>
      <div className="adminStudioTopRight"><span className="adminStudioSecure"><i/>OWNER WORKSPACE</span><a href="/admin/submissions"><Film size={15}/> Movie submissions</a><a href="/app">Watch room <ArrowUpRight size={15}/></a><button onClick={()=>void refresh()} disabled={loading} aria-label="Refresh dashboard"><RefreshCw size={16}/></button></div>
    </header>
    <div className="adminStudioLayout">
      <aside className="adminStudioSidebar">
        <div className="adminStudioSideLabel">WORKSPACE</div>
        <a className="selected" href="#overview"><LayoutDashboard size={17}/>Overview</a>
        <a href="#library"><Film size={17}/>Movie library</a>
        <a href="#premieres"><CalendarClock size={17}/>Premieres</a>
        <a href="#announcements"><Megaphone size={17}/>Announcements</a>
        <a href="#verification"><BadgeCheck size={17}/>Verification</a>
        <a href="/community"><Users size={17}/>Community</a>
        <div className="adminStudioSideBottom"><div className="adminStudioLock"><LockKeyhole size={17}/></div><b>Protected workspace</b><span>Owner access is verified by Supabase.</span></div>
      </aside>
      <div className="adminStudioMain">
        <section className="adminStudioHero" id="overview">
          <div className="adminStudioHeroArt"><div className="adminStudioHeroOrb"/><span>CHERA / CONTROL ROOM</span><strong>MAKE<br/>MOVIE NIGHT<br/><em>HAPPEN.</em></strong><div className="adminStudioHeroStamp"><Sparkles size={16}/> YOUR STUDIO</div></div>
          <div className="adminStudioWelcome"><span className="adminStudioEyebrow">YOUR CONTROL CENTER</span><h1>Good evening.</h1><p>Everything you need to bring the next CHERA premiere to life.</p><div><a href="#library" className="adminStudioPrimary"><Upload size={16}/>Add a film</a><a href="/app" className="adminStudioGhost">Open watch room <ArrowUpRight size={15}/></a></div></div>
        </section>
        {msg&&<div className="adminStudioNotice" role="status">{msg}</div>}
        <section className="adminStudioStats">
          <article><span>IN YOUR LIBRARY</span><div><strong>{movies.length}</strong><Film size={19}/></div><small><HardDrive size={13}/> Recent movie uploads</small></article>
          <article><span>LIVE RIGHT NOW</span><div><strong>{liveCount}</strong><Radio size={19}/></div><small><span className="adminStudioLiveDot"/> Active premieres</small></article>
          <article><span>COMING UP</span><div><strong>{upcomingCount}</strong><CalendarClock size={19}/></div><small>Scheduled premieres</small></article>
        </section>
        <section className="adminStudioSection" id="library">
          <div className="adminStudioSectionHeading"><div><span className="adminStudioEyebrow">CONTENT MANAGEMENT</span><h2>Your movie library</h2><p>Upload films and the artwork that introduces them.</p></div><span className="adminStudioCount">{movies.length} TITLES</span></div>
          <div className="adminStudioCards">
            <article className="adminStudioCard">
              <div className="adminStudioCardTitle"><span className="adminStudioIcon"><Upload size={19}/></span><div><h3>Add a film</h3><p>Bring a new title to CHERA</p></div></div>
              <label>Movie title<input className="adminStudioField" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Enter movie title"/></label>
              <label>Duration · minutes<input className="adminStudioField" type="number" min="1" value={movieDuration} onChange={e=>setMovieDuration(e.target.value)}/></label>
              <label>Video file · choose from Files<input className="adminStudioField adminStudioFile" type="file" accept="*/*" onChange={e=>setMovieFile(e.target.files?.[0]??null)}/>{movieFile&&<small className="adminStudioFileName">Selected: {movieFile.name} · {(movieFile.size/1024/1024).toFixed(1)} MB</small>}</label>
              <div className="adminStudioImportDivider"><span>OR IMPORT FROM A LINK</span></div>
              <label>Direct video URL · public HTTPS link<input className="adminStudioField" type="url" value={movieUrl} onChange={e=>setMovieUrl(e.target.value)} placeholder="https://example.com/movie.mp4"/></label>
              <p className="adminStudioImportHint">CHERA's server downloads the video. Use only a direct link to a file you own or have permission to store and stream.</p>
              <button className="adminStudioPrimary adminStudioFull" onClick={()=>void importMovieFromUrl()} disabled={!title.trim()||!movieUrl.trim()||importing||!!busyId}><HardDrive size={15}/>{importing?"Importing on CHERA server…":"Import video from link"}</button>
              {importing&&<div className="adminStudioImportProgress" role="status" aria-live="polite"><div className="adminStudioImportProgressTop"><span>{importStatus}</span><b>{importProgress}%</b></div><div className="adminStudioImportTrack"><span style={{width:`${importProgress}%`}}/></div><small>{(importBytes/1024/1024).toFixed(1)} MB of {(importTotalBytes/1024/1024).toFixed(1)} MB saved · Chunked server-side transfer · No video upload from your phone</small></div>}
              <label>Poster artwork · optional<input className="adminStudioField adminStudioFile" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setPosterFile(e.target.files?.[0]??null)}/></label>
              <button className="adminStudioPrimary adminStudioFull" onClick={()=>void uploadMovie()} disabled={!title.trim()||!movieFile||!!busyId}><Upload size={15}/>Upload to library</button>
              {uploadProgress!==null&&<div className="adminStudioUploadProgress" role="status" aria-live="polite"><div className="adminStudioUploadProgressTop"><span>{uploadProgress===100?"Upload complete":"Uploading video…"}</span><b>{uploadProgress}%</b></div><div className="adminStudioUploadTrack"><span style={{width:`${uploadProgress}%`}}/></div></div>}{uploadMsg&&<p className="adminStudioFeedback">{uploadMsg}</p>}
            </article>
            <article className="adminStudioCard adminStudioCardAccent" id="premieres">
              <div className="adminStudioCardTitle"><span className="adminStudioIcon"><CalendarClock size={19}/></span><div><h3>Schedule a premiere</h3><p>Set the room's shared countdown</p></div></div>
              <label>Select a film<select className="adminStudioField" value={selectedMovieId} onChange={e=>setSelectedMovieId(e.target.value)}><option value="">Choose from your library</option>{movies.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
              <label>Room<select className="adminStudioField" value={hall} onChange={e=>setHall(e.target.value)}>{halls.map(h=><option key={h}>{h}</option>)}</select></label>
              <label>Premiere date & time<input className="adminStudioField" type="datetime-local" value={starts} onChange={e=>setStarts(e.target.value)}/></label>
              <label>Duration · minutes<input className="adminStudioField" type="number" min="1" value={duration} onChange={e=>setDuration(e.target.value)}/></label>
              <label>Ticket capacity · maximum 40<input className="adminStudioField" type="number" min="1" max="40" step="1" value={ticketCapacity} onChange={e=>setTicketCapacity(e.target.value)}/></label>
              <label>Room message<textarea className="adminStudioField" rows={3} value={notice} onChange={e=>setNotice(e.target.value)} placeholder="A short message shown with the countdown."/></label>
              <button className="adminStudioPrimary adminStudioFull" disabled={!selectedMovieId} onClick={()=>void saveScreening()}><Clapperboard size={15}/>Schedule premiere</button>
            </article>
          </div>
        </section>
        <section className="adminStudioSection" id="premiere-timeline">
          <div className="adminStudioSectionHeading"><div><span className="adminStudioEyebrow">WHAT'S ON</span><h2>Premiere timeline</h2><p>Keep an eye on every upcoming screening.</p></div><span className="adminStudioCount">{screenings.length} EVENTS</span></div>
          <div className="adminStudioPanel">{loading?<p className="adminStudioEmpty">Loading your schedule…</p>:<div className="adminStudioRows">{screenings.map(s=><div className="adminStudioRow" key={s.id}><div className="adminStudioRowIcon"><Film size={18}/></div><div className="adminStudioRowInfo"><b>{s.movie_title}</b><span>{new Date(s.starts_at).toLocaleString()} · {s.cinema_slug.replaceAll("-"," ")}</span></div><span className={"adminStudioStatus "+s.status}>{s.status}</span><div className="adminStudioRowActions">{s.status==="scheduled"&&<button disabled={busyId===s.id} onClick={()=>void cancelScreening(s.id)}><XCircle size={13}/>Cancel</button>}{<span className="adminStudioCapacity">{s.ticket_capacity} tickets</span>}</div></div>)}{screenings.length===0&&<p className="adminStudioEmpty">No premieres yet. Schedule your first one above.</p>}</div>}</div>
        </section>
        <section className="adminStudioSection" id="announcements">
          <div className="adminStudioSectionHeading"><div><span className="adminStudioEyebrow">STAY CONNECTED</span><h2>Announcements</h2><p>Keep your community in the loop.</p></div></div>
          <div className="adminStudioCards">
            <article className="adminStudioCard">
              <div className="adminStudioCardTitle"><span className="adminStudioIcon"><Megaphone size={19}/></span><div><h3>New announcement</h3><p>Publish now or schedule for later</p></div></div>
              <label>Headline<input className="adminStudioField" value={announcementTitle} onChange={e=>setAnnouncementTitle(e.target.value)} placeholder="Movie night is coming!"/></label>
              <label>Message<textarea className="adminStudioField" rows={4} value={announcementBody} onChange={e=>setAnnouncementBody(e.target.value)} placeholder="Write an update for the community…"/></label>
              <label>Audience<select className="adminStudioField" value={audience} onChange={e=>setAudience(e.target.value)}><option value="all">Everyone</option><option value="cinema">Watch Together room</option></select></label>
              {audience==="cinema"&&<label>Room<select className="adminStudioField" value={hall} onChange={e=>setHall(e.target.value)}>{halls.map(h=><option key={h}>{h}</option>)}</select></label>}
              <label>Publish later · optional<input className="adminStudioField" type="datetime-local" value={announcementTime} onChange={e=>setAnnouncementTime(e.target.value)}/></label>
              <button className="adminStudioPrimary adminStudioFull" onClick={()=>void publishAnnouncement()}><Megaphone size={15}/>Publish announcement</button>
              {announceMsg&&<p className="adminStudioFeedback">{announceMsg}</p>}
            </article>
            <article className="adminStudioCard">
              <div className="adminStudioCardTitle"><span className="adminStudioIcon"><Users size={19}/></span><div><h3>Recent announcements</h3><p>Latest community updates</p></div></div>
              <div className="adminStudioRows">{announcements.map(a=><div className="adminStudioRow" key={a.id}><div className="adminStudioRowIcon"><Megaphone size={17}/></div><div className="adminStudioRowInfo"><b>{a.title}</b><span>{a.audience==="all"?"Everyone":"Watch room"} · {a.published_at?"Published":"Scheduled"}</span></div><span className={"adminStudioStatus "+(a.published_at?"live":"scheduled")}>{a.published_at?"LIVE":"QUEUED"}</span></div>)}{announcements.length===0&&<p className="adminStudioEmpty">No announcements yet.</p>}</div>
            </article>
          </div>
        </section>
        <section className="adminStudioSection" id="verification">
          <div className="adminStudioSectionHeading"><div><span className="adminStudioEyebrow">TRUST & IDENTITY</span><h2>Verification center</h2><p>Give or remove the blue verified badge for CHERA members and communities.</p></div><span className="adminStudioCount"><BadgeCheck size={14}/> BLUE CHECKS</span></div>
          {verificationMsg && <div className="adminStudioNotice">{verificationMsg}</div>}
          <div className="adminStudioCards">
            <article className="adminStudioCard">
              <div className="adminStudioCardTitle"><span className="adminStudioIcon"><BadgeCheck size={19}/></span><div><h3>Community verification</h3><p>Verified server badge</p></div></div>
              {adminCommunities.length ? <div className="adminStudioRows adminVerifyList">{adminCommunities.map(c=><div className="adminVerifyRow" key={c.id}><div className="adminVerifyIdentity"><span className="adminVerifyAvatar">{(c.name||"S").slice(0,1).toUpperCase()}</span><div><b>{c.name} {c.is_verified && <BadgeCheck className="adminBlueCheck" size={16}/>}</b><small>/{c.slug} · {c.is_public ? "Public" : "Private"}</small></div></div><button className={c.is_verified ? "adminVerifyButton remove" : "adminVerifyButton"} disabled={busyId === "community:" + c.id} onClick={() => void setCommunityVerified(c.id, !c.is_verified)}>{c.is_verified ? "Remove badge" : "Give blue check"}</button></div>)}</div> : <p className="adminStudioEmpty">No communities have been created yet.</p>}
            </article>
            <article className="adminStudioCard">
              <div className="adminStudioCardTitle"><span className="adminStudioIcon"><Users size={19}/></span><div><h3>Member verification</h3><p>Search accounts and manage their badge</p></div></div>
              <label className="adminVerifySearch"><Search size={16}/><input className="adminStudioField" value={verificationSearch} onChange={e=>setVerificationSearch(e.target.value)} placeholder="Search name or username"/></label>
              <div className="adminStudioRows adminVerifyList">{filteredProfiles.map(p=><div className="adminVerifyRow" key={p.id}><div className="adminVerifyIdentity"><span className="adminVerifyAvatar">{(p.display_name || p.username || "U").slice(0,1).toUpperCase()}</span><div><b>{p.display_name || p.username || "CHERA member"} {p.is_verified && <BadgeCheck className="adminBlueCheck" size={16} fill="currentColor"/>}</b><small>@{p.username || "member"}</small></div></div><button className={p.is_verified ? "adminVerifyButton remove" : "adminVerifyButton"} disabled={busyId === p.id} onClick={() => void setUserVerified(p.id, !p.is_verified)}>{p.is_verified ? "Remove" : "Verify"}</button></div>)}{filteredProfiles.length===0&&<p className="adminStudioEmpty">No matching members.</p>}</div>
            </article>
          </div>
        </section>
        <section className="adminStudioSection">
          <div className="adminStudioSectionHeading"><div><span className="adminStudioEyebrow">YOUR CATALOG</span><h2>Recently added films</h2><p>The latest titles in your library.</p></div><span className="adminStudioCount">{movies.length} TITLES</span></div>
          <div className="adminStudioPanel"><div className="adminStudioRows">{movies.map(m=><div className="adminStudioRow" key={m.id}><div className="adminStudioRowIcon"><Film size={18}/></div><div className="adminStudioRowInfo"><b>{m.title}</b><span>{m.duration_minutes?m.duration_minutes+" minutes":"Duration not set"}</span></div><span className="adminStudioStatus live">IN LIBRARY</span></div>)}{movies.length===0&&<p className="adminStudioEmpty">Your library is empty. Upload your first film to get started.</p>}</div></div>
        </section>
        <footer className="adminStudioFooter"><LockKeyhole size={14}/> CHERA STUDIO · Owner permissions are enforced by Supabase. Never expose a service-role key in the browser.</footer>
      </div>
    </div>
  </main>;
}
