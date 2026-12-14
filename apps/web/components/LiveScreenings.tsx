"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Armchair, Users, RefreshCw } from "lucide-react";
import { supabase } from "../lib/supabase";

type Screening = {
  id: string;
  movie_title: string;
  cinema_slug: string;
  starts_at: string;
  status: "scheduled" | "live" | "completed" | "cancelled" | "draft" | "paused";
};
type Attendee = { user_id: string; seat_label: string };

const seats = Array.from({ length: 40 }, (_, i) => `${String.fromCharCode(65 + Math.floor(i / 8))}${(i % 8) + 1}`);

export default function LiveScreenings() {
  const [screenings, setScreenings] = useState<Screening[]>([]);
  const [selected, setSelected] = useState("");
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [userId, setUserId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const mine = attendees.find((a) => a.user_id === userId);
  const occupied = useMemo(() => new Set(attendees.map((a) => a.seat_label)), [attendees]);

  async function loadScreenings() {
    if (!supabase) { setMessage("برای فعال‌شدن اکران زنده، Supabase را متصل کنید."); setLoading(false); return; }
    const [{ data: auth }, { data, error }] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from("screenings").select("id,movie_title,cinema_slug,starts_at,status").in("status", ["scheduled", "live"]).order("starts_at", { ascending: true })
    ]);
    if (error) setMessage(error.message);
    setUserId(auth.user?.id ?? "");
    setScreenings((data ?? []) as Screening[]);
    setSelected((current) => current || data?.[0]?.id || "");
    setLoading(false);
  }

  async function loadAttendees(screeningId: string) {
    if (!supabase || !screeningId) return;
    const { data, error } = await supabase.from("screening_attendees").select("user_id,seat_label").eq("screening_id", screeningId);
    if (error) setMessage(error.message);
    else setAttendees((data ?? []) as Attendee[]);
  }

  useEffect(() => { void loadScreenings(); }, []);
  useEffect(() => {
    if (!selected || !supabase) return;
    void loadAttendees(selected);
    const channel = supabase.channel(`screening-attendees-${selected}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "screening_attendees", filter: `screening_id=eq.${selected}` }, () => void loadAttendees(selected))
      .subscribe();
    return () => { void supabase?.removeChannel(channel); };
  }, [selected]);

  async function chooseSeat(seat: string) {
    if (!supabase || !userId || !selected || occupied.has(seat) || busy) return;
    setBusy(true); setMessage("");
    const { error } = await supabase.from("screening_attendees").insert({ screening_id: selected, user_id: userId, seat_label: seat });
    setMessage(error ? (error.code === "23505" ? "این صندلی همین الان رزرو شد؛ یکی دیگر انتخاب کن." : error.message) : `صندلی ${seat} برایت ثبت شد.`);
    await loadAttendees(selected);
    setBusy(false);
  }

  async function leaveSeat() {
    if (!supabase || !userId || !selected || busy) return;
    setBusy(true);
    const { error } = await supabase.from("screening_attendees").delete().eq("screening_id", selected).eq("user_id", userId);
    setMessage(error ? error.message : "رزرو صندلی لغو شد.");
    await loadAttendees(selected);
    setBusy(false);
  }

  return <section className="card" style={{ marginTop: 18 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
      <div><p style={{ color: "#d9b979", fontSize: 11, letterSpacing: ".14em" }}>LIVE CINEMA</p><h2 style={{ margin: "5px 0" }}>Choose your seat</h2><p style={{ color: "#9eacc2", margin: 0 }}>Seats update live as viewers join the screening.</p></div>
      <button className="btn" onClick={() => { void loadScreenings(); if (selected) void loadAttendees(selected); }}><RefreshCw size={15}/> Refresh</button>
    </div>
    {loading ? <p>Loading screenings…</p> : screenings.length === 0 ? <p style={{ color: "#a9b5ca" }}>No upcoming screenings yet. The next premiere will appear here.</p> : <>
      <label style={{ display: "block", marginTop: 16, color: "#c5cfdf" }}>Screening
        <select className="field" value={selected} onChange={(e) => setSelected(e.target.value)}>
          {screenings.map((s) => <option key={s.id} value={s.id}>{s.movie_title} · {s.cinema_slug} · {new Date(s.starts_at).toLocaleString()}</option>)}
        </select>
      </label>
      <div style={{ display: "flex", justifyContent: "center", margin: "24px 0 16px" }}><div style={{ border: "1px solid #d9b97988", borderRadius: "50% 50% 8px 8px", padding: "8px 28px", color: "#e5c27d", letterSpacing: ".2em", fontSize: 11 }}>SCREEN</div></div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(8,minmax(24px,1fr))", gap: 7 }}>
        {seats.map((seat) => {
          const isMine = mine?.seat_label === seat;
          const isTaken = occupied.has(seat) && !isMine;
          return <button key={seat} disabled={isTaken || busy || !userId || !!mine} title={isTaken ? "Occupied" : isMine ? "Your seat" : `Choose seat ${seat}`} onClick={() => void chooseSeat(seat)} style={{ minWidth: 0, padding: "9px 2px", borderRadius: 8, border: isMine ? "1px solid #e5c27d" : "1px solid #35435e", background: isMine ? "#8c6b36" : isTaken ? "#293246" : "#17243a", color: isMine || !isTaken ? "#f5e6c6" : "#73819a", cursor: isTaken || busy || !userId || !!mine ? "not-allowed" : "pointer", fontSize: 11 }}>{seat}</button>;
        })}
      </div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 14, color: "#9eacc2", fontSize: 12 }}>
        <span><Armchair size={13} style={{ verticalAlign: "middle" }}/> {attendees.length}/40 seats reserved</span>
        <span><Users size={13} style={{ verticalAlign: "middle" }}/> {attendees.length} viewers joined</span>
        <span><CalendarClock size={13} style={{ verticalAlign: "middle" }}/> {screenings.find((s) => s.id === selected)?.status ?? ""}</span>
      </div>
      {mine && <button className="btn" style={{ marginTop: 12 }} onClick={() => void leaveSeat()} disabled={busy}>Leave seat {mine.seat_label}</button>}
      {!userId && <p style={{ color: "#e5c27d" }}>Sign in to reserve a seat.</p>}
    </>}
    {message && <p role="status" style={{ color: "#e5c27d", marginTop: 12 }}>{message}</p>}
  </section>;
}
