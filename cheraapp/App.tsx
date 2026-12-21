import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, Animated, FlatList, KeyboardAvoidingView, Platform,
  Pressable, RefreshControl, SafeAreaView, ScrollView, StatusBar, StyleSheet,
  Text, TextInput, View
} from "react-native";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";

void SplashScreen.preventAutoHideAsync().catch(() => undefined);
import * as Updates from "expo-updates";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";

type Tab = "Home" | "Servers" | "Cinema" | "Profile";
type Profile = { id: string; display_name: string | null; username?: string | null; avatar_path?: string | null; is_verified?: boolean };
type Community = { id: string; name: string; slug: string; description: string };
type Channel = { id: string; community_id: string; name: string; channel_type: string };
type Message = { id: string; sender_id: string; recipient_id?: string | null; community_id?: string | null; channel_id?: string | null; body: string; created_at: string };
type Screening = { id: string; movie_title: string; cinema_slug: string; starts_at: string; status: string };
type Attendee = { user_id: string; seat_label: string };
const C = { bg: "#09090d", panel: "#12131b", panel2: "#191b25", line: "#292b37", red: "#e23b50", red2: "#a51f35", white: "#f7f5f6", muted: "#9698a5", green: "#58c99a" };
const seats = Array.from({ length: 40 }, (_, i) => String.fromCharCode(65 + Math.floor(i / 8)) + ((i % 8) + 1));

function AppContent() {
  const [session, setSession] = useState<Session | null>(null);
  const [booting, setBooting] = useState(true);
  const [tab, setTab] = useState<Tab>("Home");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"in" | "up">("in");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [communities, setCommunities] = useState<Community[]>([]);
  const [joined, setJoined] = useState<string[]>([]);
  const [communityId, setCommunityId] = useState("");
  const [channels, setChannels] = useState<Channel[]>([]);
  const [channelId, setChannelId] = useState("");
  const [friends, setFriends] = useState<Profile[]>([]);
  const [dm, setDm] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [createName, setCreateName] = useState("");
  const [showCreateServer, setShowCreateServer] = useState(false);
  const [screenings, setScreenings] = useState<Screening[]>([]);
  const [selectedScreening, setSelectedScreening] = useState("");
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [chosenSeat, setChosenSeat] = useState("");
  const [updateReady, setUpdateReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const pulse = useRef(new Animated.Value(0.65)).current;
  const user = session?.user;
  const community = communities.find(x => x.id === communityId);
  const channel = channels.find(x => x.id === channelId);
  const mine = attendees.find(x => x.user_id === user?.id);
  const occupied = useMemo(() => new Set(attendees.map(x => x.seat_label)), [attendees]);

  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 1300, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0.65, duration: 1300, useNativeDriver: true })
    ])).start();
    if (!supabase) { setNotice("Supabase settings are missing. Add the website's Supabase URL and anon key."); setBooting(false); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setBooting(false); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => { setSession(next); setBooting(false); });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user || !supabase) return;
    void loadSocial();
    void loadCinema();
    void checkUpdates();
  }, [user?.id]);

  useEffect(() => {
    if (!supabase || (!channelId && !dm)) return;
    void loadMessages();
    const filter = dm ? "dm-" + [user?.id, dm.id].sort().join("-") : "channel-" + channelId;
    const ch = supabase.channel("chera-mobile-" + filter)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, payload => {
        const m = payload.new as Message;
        const relevant = dm
          ? ((m.sender_id === user?.id && m.recipient_id === dm.id) || (m.sender_id === dm.id && m.recipient_id === user?.id))
          : m.community_id === communityId && m.channel_id === channelId;
        if (relevant) void loadMessages();
      }).subscribe();
    return () => { void supabase?.removeChannel(ch); };
  }, [channelId, dm?.id, user?.id]);

  useEffect(() => {
    if (communityId && joined.includes(communityId)) void loadChannels(communityId);
  }, [communityId, joined]);

  useEffect(() => {
    if (selectedScreening) void loadAttendees(selectedScreening);
  }, [selectedScreening]);

  async function checkUpdates() {
    if (!Updates.isEnabled) return;
    try {
      const result = await Updates.checkForUpdateAsync();
      if (result.isAvailable) {
        setUpdateReady(true);
        Alert.alert("CHERA update", "A new version is ready. Update now?", [
          { text: "Later", style: "cancel" },
          { text: "Update now", onPress: () => void applyUpdate() }
        ]);
      }
    } catch { /* Offline or no update service configured. */ }
  }
  async function applyUpdate() {
    try {
      setBusy(true);
      await Updates.fetchUpdateAsync();
      await Updates.reloadAsync();
    } catch {
      Alert.alert("CHERA", "The update could not be installed right now. Try again later.");
      setBusy(false);
    }
  }

  async function loadSocial() {
    if (!supabase || !user) return;
    const [all, mineRows, friendRows] = await Promise.all([
      supabase.from("communities").select("id,name,slug,description").eq("is_public", true).order("created_at", { ascending: false }).limit(100),
      supabase.from("community_members").select("community_id").eq("user_id", user.id),
      supabase.from("friendships").select("requester_id,addressee_id").eq("status", "accepted").or("requester_id.eq." + user.id + ",addressee_id.eq." + user.id)
    ]);
    const list = (all.data ?? []) as Community[];
    const ids = (mineRows.data ?? []).map(x => x.community_id);
    setCommunities(list);
    setJoined(ids);
    if (!communityId && ids[0]) setCommunityId(ids[0]);
    const friendIds = (friendRows.data ?? []).map(x => x.requester_id === user.id ? x.addressee_id : x.requester_id);
    if (friendIds.length) {
      const { data } = await supabase.from("profiles").select("id,display_name,username,avatar_path,is_verified").in("id", friendIds);
      setFriends((data ?? []) as Profile[]);
    }
  }

  async function loadChannels(id: string) {
    if (!supabase || !id) return;
    const { data, error } = await supabase.from("community_channels").select("id,community_id,name,channel_type").eq("community_id", id).order("position");
    if (error) { setNotice(error.message); return; }
    const rows = (data ?? []) as Channel[];
    setChannels(rows);
    if (!rows.some(x => x.id === channelId)) setChannelId(rows.find(x => x.channel_type === "text")?.id ?? "");
  }

  async function loadMessages() {
    if (!supabase || !user) return;
    let query = supabase.from("messages").select("id,sender_id,recipient_id,body,created_at,community_id,channel_id").order("created_at", { ascending: true }).limit(120);
    if (dm) query = query.is("community_id", null).or("and(sender_id.eq." + user.id + ",recipient_id.eq." + dm.id + "),and(sender_id.eq." + dm.id + ",recipient_id.eq." + user.id + ")");
    else if (channelId) query = query.eq("channel_id", channelId);
    else return;
    const { data, error } = await query;
    if (error) setNotice(error.message);
    else setMessages((data ?? []) as Message[]);
  }

  async function loadCinema() {
    if (!supabase) return;
    const { data, error } = await supabase.from("screenings").select("id,movie_title,cinema_slug,starts_at,status").in("status", ["scheduled", "live"]).order("starts_at");
    if (error) setNotice(error.message);
    setScreenings((data ?? []) as Screening[]);
    setSelectedScreening(old => old || data?.[0]?.id || "");
  }

  async function loadAttendees(id: string) {
    if (!supabase || !id) return;
    const { data, error } = await supabase.from("screening_attendees").select("user_id,seat_label").eq("screening_id", id);
    if (error) setNotice(error.message);
    setAttendees((data ?? []) as Attendee[]);
  }

  async function joinCommunity(c: Community) {
    if (!supabase || !user) return;
    const { error } = await supabase.from("community_members").insert({ community_id: c.id, user_id: user.id, member_role: "member" });
    if (error && error.code !== "23505") { setNotice(error.message); return; }
    setJoined(old => [...old, c.id]);
    setCommunityId(c.id);
  }

  async function createCommunity() {
    if (!supabase || !user || !createName.trim()) return;
    const slug = createName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString(36);
    const { data, error } = await supabase.from("communities").insert({
      name: createName.trim(), slug, description: "A place for your people.", owner_id: user.id, is_public: true
    }).select("id,name,slug,description").single();
    if (error) { setNotice(error.message); return; }
    setCommunities(old => [data as Community, ...old]);
    setJoined(old => [...old, data.id]);
    setCommunityId(data.id);
    setCreateName("");
    setShowCreateServer(false);
    const { error: memberError } = await supabase.from("community_members").insert({ community_id: data.id, user_id: user.id, member_role: "owner" });
    if (memberError) setNotice(memberError.message);
    const { data: firstChannel, error: channelError } = await supabase.from("community_channels").insert({ community_id: data.id, name: "general", channel_type: "text", position: 0 }).select("id").single();
    if (channelError) setNotice(channelError.message);
    else if (firstChannel) { setChannels([{ id: firstChannel.id, community_id: data.id, name: "general", channel_type: "text" }]); setChannelId(firstChannel.id); }
  }

  async function sendMessage() {
    if (!supabase || !user || !draft.trim() || busy) return;
    const body = draft.trim();
    const payload = dm
      ? { sender_id: user.id, recipient_id: dm.id, community_id: null, body }
      : { sender_id: user.id, community_id: communityId, channel_id: channelId, body };
    const { error } = await supabase.from("messages").insert(payload);
    if (error) setNotice(error.message);
    else { setDraft(""); void loadMessages(); }
  }

  async function loadAttendeesAndRefresh() {
    setRefreshing(true);
    await Promise.all([loadSocial(), loadCinema(), selectedScreening ? loadAttendees(selectedScreening) : Promise.resolve()]);
    setRefreshing(false);
  }

  async function reserveSeat() {
    if (!supabase || !user || !selectedScreening || !chosenSeat) return;
    const { error } = await supabase.from("screening_attendees").insert({ screening_id: selectedScreening, user_id: user.id, seat_label: chosenSeat });
    if (error) setNotice(error.code === "23505" ? "That seat is already taken. Choose another." : error.message);
    else setChosenSeat("");
    await loadAttendees(selectedScreening);
  }

  async function signOut() { await supabase?.auth.signOut(); setTab("Home"); setDm(null); }

  if (booting) return <SafeAreaView style={s.safe}><ActivityIndicator color={C.red} size="large" /><Text style={s.loading}>Starting your CHERA world…</Text></SafeAreaView>;
  if (!session) return <SafeAreaView style={s.safe}><ExpoStatusBar style="light" /><KeyboardAvoidingView style={s.auth} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <Animated.View style={[s.logoMark, { opacity: pulse }]}><Text style={s.logoGlyph}>✦</Text></Animated.View>
    <Text style={s.brand}>CHERA</Text><Text style={s.tagline}>YOUR PEOPLE. YOUR WORLD.</Text>
    <Text style={s.authTitle}>{authMode === "in" ? "Welcome back." : "Find your people."}</Text>
    <Text style={s.muted}>One place for conversations, communities and cinema.</Text>
    <TextInput style={s.input} value={email} onChangeText={setEmail} placeholder="Email address" placeholderTextColor={C.muted} autoCapitalize="none" keyboardType="email-address" />
    <TextInput style={s.input} value={password} onChangeText={setPassword} placeholder="Password" placeholderTextColor={C.muted} secureTextEntry />
    <Pressable style={s.primary} disabled={busy} onPress={async () => {
      if (!supabase || !email.includes("@") || password.length < 6) { setNotice("Enter a valid email and password."); return; }
      setBusy(true); setNotice("");
      const result = authMode === "in"
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });
      setBusy(false); setNotice(result.error?.message ?? (authMode === "up" && !result.data.session ? "Check your email to confirm your account." : ""));
    }}><Text style={s.primaryText}>{busy ? "PLEASE WAIT…" : authMode === "in" ? "SIGN IN" : "CREATE ACCOUNT"}</Text></Pressable>
    <Pressable onPress={() => { setAuthMode(authMode === "in" ? "up" : "in"); setNotice(""); }}><Text style={s.switchAuth}>{authMode === "in" ? "New to CHERA?  Create an account" : "Already have an account?  Sign in"}</Text></Pressable>
    {!!notice && <Text style={s.notice}>{notice}</Text>}
  </KeyboardAvoidingView></SafeAreaView>;

  return <SafeAreaView style={s.safe}>
    <ExpoStatusBar style="light" /><StatusBar barStyle="light-content" backgroundColor={C.bg} />
    <View style={s.topbar}>
      <View style={s.brandRow}><View style={s.smallMark}><Text style={s.smallGlyph}>✦</Text></View><View><Text style={s.brandSmall}>CHERA</Text><Text style={s.brandSub}>SOCIAL · CINEMA</Text></View></View>
      <Pressable style={s.avatar} onPress={() => setTab("Profile")}><Text style={s.avatarText}>{(user?.email ?? "C").slice(0, 1).toUpperCase()}</Text></Pressable>
    </View>
    <View style={s.body}>
      {tab === "Home" && <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadAttendeesAndRefresh()} tintColor={C.red} />}>
        <Text style={s.kicker}>YOUR WORLD, CONNECTED</Text><Text style={s.heroTitle}>Everything happens{"\n"}together.</Text>
        <View style={s.heroCard}><View style={s.heroGlow} /><Text style={s.heroOver}>✦ THE CHERA EXPERIENCE</Text><Text style={s.heroHeading}>Your people.{"\n"}Your place.</Text><Text style={s.heroCopy}>Talk, discover communities and make movie nights unforgettable.</Text><Pressable style={s.heroButton} onPress={() => setTab("Servers")}><Text style={s.heroButtonText}>EXPLORE CHERA  →</Text></Pressable></View>
        <View style={s.statsRow}><View style={s.stat}><Text style={s.statNum}>{joined.length}</Text><Text style={s.statLabel}>YOUR SERVERS</Text></View><View style={s.stat}><Text style={s.statNum}>{friends.length}</Text><Text style={s.statLabel}>FRIENDS</Text></View><View style={s.stat}><Text style={s.statNum}>{screenings.length}</Text><Text style={s.statLabel}>SCREENINGS</Text></View></View>
        <Text style={s.section}>QUICK ACCESS</Text><View style={s.quickRow}><Pressable style={s.quickCard} onPress={() => setTab("Servers")}><Text style={s.quickIcon}>◉</Text><Text style={s.quickTitle}>Communities</Text><Text style={s.quickSub}>Servers & messages</Text></Pressable><Pressable style={s.quickCard} onPress={() => setTab("Cinema")}><Text style={s.quickIcon}>▣</Text><Text style={s.quickTitle}>Cinema</Text><Text style={s.quickSub}>Live screenings</Text></Pressable></View>
        {updateReady && <Pressable style={s.updateBanner} onPress={() => void checkUpdates()}><Text style={s.updateText}>✦ An app update is ready · Check again</Text></Pressable>}
      </ScrollView>}
      {tab === "Servers" && <View style={s.flex}>
        <View style={s.pageHeading}><View><Text style={s.kicker}>CHERA SOCIAL</Text><Text style={s.pageTitle}>Your servers</Text></View><Pressable style={s.iconButton} onPress={() => void loadSocial()}><Text style={s.iconButtonText}>↻</Text></Pressable></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.serverStrip}>
          {communities.filter(c => joined.includes(c.id)).map(c => <Pressable key={c.id} style={[s.serverChip, communityId === c.id && s.serverChipActive]} onPress={() => { setDm(null); setCommunityId(c.id); }}><Text style={[s.serverChipText, communityId === c.id && s.serverChipTextActive]}>{c.name}</Text></Pressable>)}
          <Pressable style={s.serverAdd} onPress={() => setShowCreateServer(v => !v)}><Text style={s.serverAddText}>＋</Text></Pressable>
        </ScrollView>
        {showCreateServer && <View style={s.createRow}><TextInput style={s.createInput} value={createName} onChangeText={setCreateName} placeholder="New server name" placeholderTextColor={C.muted} maxLength={50} /><Pressable style={s.createButton} onPress={() => void createCommunity()}><Text style={s.createButtonText}>CREATE</Text></Pressable></View>}
        <View style={s.chatHeader}><Text style={s.sectionNoMargin}>DIRECT MESSAGES</Text><Text style={s.mutedSmall}>Friends</Text></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.friendStrip}>
          {friends.map(f => <Pressable key={f.id} style={[s.friendChip, dm?.id === f.id && s.friendActive]} onPress={() => { setDm(f); setChannelId(""); }}><View style={s.friendDot}><Text style={s.friendInitial}>{(f.display_name ?? "C").slice(0,1).toUpperCase()}</Text></View><Text style={s.friendName}>{f.display_name ?? f.username ?? "Member"}</Text></Pressable>)}
          {!friends.length && <Text style={s.mutedSmall}>Your accepted friends will show up here.</Text>}
        </ScrollView>
        {!dm && <><View style={s.chatHeader}><Text style={s.sectionNoMargin}>{community?.name ?? "CHOOSE A SERVER"}</Text><Text style={s.mutedSmall}>CHANNELS</Text></View><ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.channelStrip}>{channels.filter(c => c.channel_type === "text").map(c => <Pressable key={c.id} style={[s.channelChip, channelId === c.id && s.channelActive]} onPress={() => setChannelId(c.id)}><Text style={s.channelText}># {c.name}</Text></Pressable>)}</ScrollView></>}
        <FlatList style={s.messageList} data={messages} keyExtractor={m => m.id} renderItem={({ item }) => <View style={[s.messageBubble, item.sender_id === user?.id && s.messageMine]}><Text style={s.messageAuthor}>{item.sender_id === user?.id ? "YOU" : "CHERA MEMBER"}</Text><Text style={s.messageBody}>{item.body}</Text><Text style={s.messageTime}>{new Date(item.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</Text></View>} ListEmptyComponent={<View style={s.emptyState}><Text style={s.emptyIcon}>✦</Text><Text style={s.emptyTitle}>{dm ? "Say hello." : "A space for your people."}</Text><Text style={s.mutedSmall}>Select a friend or a text channel to start chatting.</Text></View>} />
        <View style={s.composer}><TextInput style={s.composerInput} value={draft} onChangeText={setDraft} placeholder={dm ? "Message " + (dm.display_name ?? "friend") : "Message this channel…"} placeholderTextColor={C.muted} multiline maxLength={4000} /><Pressable style={s.sendButton} onPress={() => void sendMessage()}><Text style={s.sendGlyph}>➤</Text></Pressable></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.discoverStrip}>{communities.filter(c => !joined.includes(c.id)).slice(0,12).map(c => <Pressable key={c.id} style={s.discoverChip} onPress={() => void joinCommunity(c)}><Text style={s.discoverText}>＋ {c.name}</Text></Pressable>)}</ScrollView>
      </View>}
      {tab === "Cinema" && <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadAttendeesAndRefresh()} tintColor={C.red} />}>
        <Text style={s.kicker}>THE CHERA THEATER</Text><Text style={s.pageTitle}>Now showing.</Text><Text style={s.muted}>The same screenings your friends see on the web.</Text>
        {screenings.map(show => <Pressable key={show.id} style={[s.screeningCard, selectedScreening === show.id && s.screeningSelected]} onPress={() => setSelectedScreening(show.id)}><View style={s.poster}><Text style={s.posterGlyph}>✦</Text></View><View style={s.screeningInfo}><Text style={s.screeningTitle}>{show.movie_title}</Text><Text style={s.screeningMeta}>{show.cinema_slug.toUpperCase()}</Text><Text style={s.screeningMeta}>{new Date(show.starts_at).toLocaleString()}</Text><Text style={s.liveLabel}>{show.status.toUpperCase()}</Text></View></Pressable>)}
        {!screenings.length && <View style={s.emptyState}><Text style={s.emptyIcon}>▣</Text><Text style={s.emptyTitle}>The theater is quiet.</Text><Text style={s.mutedSmall}>New screenings published on CHERA web will appear here automatically.</Text></View>}
        {!!selectedScreening && <><Text style={s.section}>CHOOSE YOUR SEAT</Text><View style={s.screen}><Text style={s.screenLabel}>SCREEN</Text></View><View style={s.seatGrid}>{seats.map(seat => <Pressable key={seat} disabled={occupied.has(seat) && mine?.seat_label !== seat} style={[s.seat, occupied.has(seat) && s.seatTaken, mine?.seat_label === seat && s.seatMine, chosenSeat === seat && s.seatChosen]} onPress={() => setChosenSeat(seat)}><Text style={s.seatText}>{seat}</Text></Pressable>)}</View>{mine ? <Text style={s.notice}>Your seat: {mine.seat_label}</Text> : <Pressable style={s.primary} disabled={!chosenSeat} onPress={() => void reserveSeat()}><Text style={s.primaryText}>RESERVE {chosenSeat || "A SEAT"}</Text></Pressable>}</>}
      </ScrollView>}
      {tab === "Profile" && <ScrollView><Text style={s.kicker}>YOUR ACCOUNT</Text><Text style={s.pageTitle}>Profile.</Text><View style={s.profileCard}><View style={s.profileAvatar}><Text style={s.profileInitial}>{(user?.email ?? "C").slice(0,1).toUpperCase()}</Text></View><Text style={s.profileEmail}>{user?.email}</Text><Text style={s.mutedSmall}>CHERA MEMBER</Text></View><Pressable style={s.secondary} onPress={() => void checkUpdates()}><Text style={s.secondaryText}>↻  CHECK FOR APP UPDATES</Text></Pressable><Pressable style={s.secondary} onPress={() => Alert.alert("CHERA", "Your web and mobile accounts share the same Supabase identity.")}><Text style={s.secondaryText}>◉  ACCOUNT & SYNC INFO</Text></Pressable><Pressable style={s.danger} onPress={() => void signOut()}><Text style={s.dangerText}>SIGN OUT</Text></Pressable></ScrollView>}
    </View>
    <View style={s.tabbar}>{(["Home", "Servers", "Cinema", "Profile"] as Tab[]).map(t => <Pressable key={t} style={s.tabItem} onPress={() => { setTab(t); if (t !== "Servers") setDm(null); }}><Text style={[s.tabIcon, tab === t && s.tabIconActive]}>{({ Home: "⌂", Servers: "◉", Cinema: "▣", Profile: "◎" } as Record<Tab,string>)[t]}</Text><Text style={[s.tabLabel, tab === t && s.tabLabelActive]}>{t}</Text></Pressable>)}</View>
    {!!notice && <Pressable style={s.noticeBar} onPress={() => setNotice("")}><Text style={s.noticeText}>{notice}  ×</Text></Pressable>}
  </SafeAreaView>;
}

const s = StyleSheet.create({
  safe:{flex:1,backgroundColor:C.bg},flex:{flex:1},body:{flex:1,paddingHorizontal:18,paddingTop:17},loading:{color:C.muted,textAlign:"center",marginTop:16},
  auth:{flex:1,justifyContent:"center",paddingHorizontal:28},logoMark:{width:76,height:76,borderRadius:25,backgroundColor:"#251018",borderWidth:1,borderColor:"#6d2736",alignItems:"center",justifyContent:"center",alignSelf:"center",marginBottom:15},logoGlyph:{fontSize:42,color:C.red},brand:{color:C.white,fontSize:32,fontWeight:"900",letterSpacing:9,textAlign:"center"},tagline:{color:C.red,fontSize:9,fontWeight:"900",letterSpacing:3,textAlign:"center",marginTop:9},authTitle:{color:C.white,fontSize:30,fontWeight:"900",marginTop:42},muted:{color:C.muted,fontSize:13,lineHeight:20,marginTop:8,marginBottom:20},input:{height:54,borderWidth:1,borderColor:C.line,borderRadius:15,backgroundColor:C.panel,color:C.white,paddingHorizontal:16,marginBottom:12},primary:{height:54,backgroundColor:C.red,borderRadius:15,alignItems:"center",justifyContent:"center",marginTop:10},primaryText:{color:"#fff",fontSize:12,fontWeight:"900",letterSpacing:1.5},switchAuth:{color:"#f08a99",textAlign:"center",marginTop:20,fontSize:12,fontWeight:"700"},notice:{color:"#ffb3bd",fontSize:12,marginTop:14,textAlign:"center"},
  topbar:{height:68,paddingHorizontal:20,flexDirection:"row",alignItems:"center",justifyContent:"space-between",borderBottomWidth:1,borderBottomColor:C.line},brandRow:{flexDirection:"row",alignItems:"center",gap:10},smallMark:{width:36,height:36,borderRadius:12,backgroundColor:"#291018",borderWidth:1,borderColor:"#6d2736",alignItems:"center",justifyContent:"center"},smallGlyph:{color:C.red,fontSize:23},brandSmall:{color:C.white,fontSize:15,fontWeight:"900",letterSpacing:4},brandSub:{color:C.muted,fontSize:7,letterSpacing:2,marginTop:3},avatar:{width:36,height:36,borderRadius:18,backgroundColor:C.panel2,borderWidth:1,borderColor:C.line,alignItems:"center",justifyContent:"center"},avatarText:{color:C.white,fontWeight:"800"},kicker:{color:C.red,fontSize:9,fontWeight:"900",letterSpacing:2.4,marginBottom:9},heroTitle:{color:C.white,fontSize:32,fontWeight:"900",lineHeight:38},
  heroCard:{marginTop:20,backgroundColor:"#211019",borderRadius:24,borderWidth:1,borderColor:"#642334",padding:22,overflow:"hidden"},heroGlow:{position:"absolute",width:180,height:180,borderRadius:90,backgroundColor:"#7b1d32",opacity:.18,right:-70,top:-80},heroOver:{color:"#f08a99",fontSize:9,fontWeight:"900",letterSpacing:2},heroHeading:{color:C.white,fontSize:32,fontWeight:"900",lineHeight:37,marginTop:14},heroCopy:{color:"#c8aeb5",fontSize:12,lineHeight:19,marginTop:10,maxWidth:260},heroButton:{alignSelf:"flex-start",backgroundColor:C.red,borderRadius:12,paddingHorizontal:16,paddingVertical:13,marginTop:19},heroButtonText:{color:"#fff",fontSize:10,fontWeight:"900",letterSpacing:1},
  statsRow:{flexDirection:"row",gap:9,marginTop:13},stat:{flex:1,backgroundColor:C.panel,borderRadius:15,padding:13,borderWidth:1,borderColor:C.line},statNum:{color:C.white,fontSize:22,fontWeight:"900"},statLabel:{color:C.muted,fontSize:7,letterSpacing:1.2,marginTop:4},section:{color:C.white,fontSize:12,fontWeight:"900",letterSpacing:1.4,marginTop:25,marginBottom:12},quickRow:{flexDirection:"row",gap:10},quickCard:{flex:1,backgroundColor:C.panel,borderRadius:17,padding:15,borderWidth:1,borderColor:C.line},quickIcon:{fontSize:24,color:C.red},quickTitle:{color:C.white,fontSize:13,fontWeight:"800",marginTop:9},quickSub:{color:C.muted,fontSize:10,marginTop:4},
  pageHeading:{flexDirection:"row",alignItems:"center",justifyContent:"space-between"},pageTitle:{color:C.white,fontSize:28,fontWeight:"900",marginBottom:7},iconButton:{width:40,height:40,borderRadius:13,backgroundColor:C.panel2,alignItems:"center",justifyContent:"center"},iconButtonText:{color:C.red,fontSize:23},serverStrip:{maxHeight:48,marginTop:12,marginBottom:14},serverChip:{paddingHorizontal:14,paddingVertical:11,borderRadius:13,backgroundColor:C.panel,borderWidth:1,borderColor:C.line,marginRight:8},serverChipActive:{backgroundColor:"#3a1520",borderColor:C.red},serverChipText:{color:C.muted,fontSize:11,fontWeight:"700"},serverChipTextActive:{color:"#fff"},serverAdd:{width:40,height:40,borderRadius:13,backgroundColor:"#32121d",alignItems:"center",justifyContent:"center"},serverAddText:{color:C.red,fontSize:22},createRow:{flexDirection:"row",gap:8,marginBottom:12},createInput:{flex:1,height:42,borderRadius:12,backgroundColor:C.panel,borderWidth:1,borderColor:C.line,color:C.white,paddingHorizontal:12,fontSize:11},createButton:{paddingHorizontal:14,borderRadius:12,backgroundColor:C.red,alignItems:"center",justifyContent:"center"},createButtonText:{color:"#fff",fontSize:9,fontWeight:"900",letterSpacing:1},
  chatHeader:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:6,marginBottom:8},sectionNoMargin:{color:C.white,fontSize:10,fontWeight:"900",letterSpacing:1.3},mutedSmall:{color:C.muted,fontSize:10},friendStrip:{maxHeight:60,marginBottom:8},friendChip:{alignItems:"center",marginRight:15,width:66},friendActive:{opacity:1},friendDot:{width:36,height:36,borderRadius:18,backgroundColor:C.panel2,borderWidth:1,borderColor:C.line,alignItems:"center",justifyContent:"center"},friendInitial:{color:C.white,fontSize:12,fontWeight:"800"},friendName:{color:C.muted,fontSize:9,marginTop:4},channelStrip:{maxHeight:38,marginBottom:7},channelChip:{paddingHorizontal:12,paddingVertical:8,backgroundColor:C.panel,borderRadius:10,marginRight:7,borderWidth:1,borderColor:C.line},channelActive:{backgroundColor:"#35141f",borderColor:C.red},channelText:{color:C.white,fontSize:10,fontWeight:"700"},messageList:{flex:1,marginTop:5},messageBubble:{backgroundColor:C.panel,borderWidth:1,borderColor:C.line,borderRadius:14,padding:12,marginBottom:8,maxWidth:"92%",alignSelf:"flex-start"},messageMine:{alignSelf:"flex-end",backgroundColor:"#2a121b",borderColor:"#5b2332"},messageAuthor:{color:C.red,fontSize:8,fontWeight:"900",letterSpacing:1},messageBody:{color:C.white,fontSize:13,lineHeight:19,marginTop:5},messageTime:{color:C.muted,fontSize:8,marginTop:6,textAlign:"right"},emptyState:{alignItems:"center",justifyContent:"center",padding:24},emptyIcon:{color:C.red,fontSize:30},emptyTitle:{color:C.white,fontSize:16,fontWeight:"800",marginVertical:8},composer:{flexDirection:"row",alignItems:"center",gap:8,backgroundColor:C.panel,borderWidth:1,borderColor:C.line,borderRadius:16,padding:7,marginTop:8,marginBottom:6},composerInput:{flex:1,color:C.white,paddingHorizontal:9,maxHeight:100,fontSize:12},sendButton:{width:40,height:40,borderRadius:13,backgroundColor:C.red,alignItems:"center",justifyContent:"center"},sendGlyph:{color:"#fff",fontSize:18},discoverStrip:{maxHeight:36,marginBottom:5},discoverChip:{backgroundColor:C.panel2,paddingHorizontal:11,paddingVertical:8,borderRadius:10,marginRight:7},discoverText:{color:"#f08a99",fontSize:9,fontWeight:"700"},
  screeningCard:{flexDirection:"row",padding:12,borderRadius:18,backgroundColor:C.panel,borderWidth:1,borderColor:C.line,marginTop:12},screeningSelected:{borderColor:C.red,backgroundColor:"#20131a"},poster:{width:72,height:94,borderRadius:12,backgroundColor:"#29141d",alignItems:"center",justifyContent:"center",marginRight:13},posterGlyph:{color:C.red,fontSize:35},screeningInfo:{flex:1,justifyContent:"center"},screeningTitle:{color:C.white,fontSize:16,fontWeight:"900"},screeningMeta:{color:C.muted,fontSize:10,marginTop:5},liveLabel:{color:C.red,fontSize:9,fontWeight:"900",letterSpacing:1.4,marginTop:7},screen:{height:32,marginTop:18,marginBottom:15,borderTopWidth:2,borderTopColor:C.red,borderRadius:30,alignItems:"center",justifyContent:"center"},screenLabel:{color:C.muted,fontSize:8,letterSpacing:3},seatGrid:{flexDirection:"row",flexWrap:"wrap",justifyContent:"center",gap:7,marginBottom:18},seat:{width:"10.5%",aspectRatio:1.1,backgroundColor:C.panel2,borderRadius:7,alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:C.line},seatTaken:{backgroundColor:"#292b32",opacity:.5},seatMine:{backgroundColor:"#4c1725",borderColor:C.red},seatChosen:{borderColor:"#fff",borderWidth:2},seatText:{color:C.white,fontSize:9,fontWeight:"700"},
  profileCard:{backgroundColor:C.panel,borderRadius:20,borderWidth:1,borderColor:C.line,padding:24,alignItems:"center",marginTop:16,marginBottom:14},profileAvatar:{width:70,height:70,borderRadius:24,backgroundColor:"#35141f",alignItems:"center",justifyContent:"center"},profileInitial:{color:C.white,fontSize:28,fontWeight:"900"},profileEmail:{color:C.white,fontSize:14,fontWeight:"800",marginTop:12},secondary:{height:50,borderRadius:14,borderWidth:1,borderColor:C.line,backgroundColor:C.panel,alignItems:"center",justifyContent:"center",marginTop:10},secondaryText:{color:C.white,fontSize:10,fontWeight:"800",letterSpacing:1},danger:{height:50,borderRadius:14,backgroundColor:"#31121b",alignItems:"center",justifyContent:"center",marginTop:20},dangerText:{color:"#ff8293",fontSize:11,fontWeight:"900",letterSpacing:1.5},
  tabbar:{height:68,flexDirection:"row",backgroundColor:"#0e0f15",borderTopWidth:1,borderTopColor:C.line,paddingBottom:Platform.OS==="ios"?7:0},tabItem:{flex:1,alignItems:"center",justifyContent:"center",gap:3},tabIcon:{color:C.muted,fontSize:20},tabIconActive:{color:C.red},tabLabel:{color:C.muted,fontSize:9,fontWeight:"700"},tabLabelActive:{color:C.red},noticeBar:{position:"absolute",left:12,right:12,bottom:78,backgroundColor:"#35141f",borderWidth:1,borderColor:C.red,borderRadius:12,padding:12},noticeText:{color:"#ffdce1",fontSize:11},updateBanner:{marginTop:16,backgroundColor:"#2a1420",padding:13,borderRadius:13},updateText:{color:"#ff9cab",fontSize:11,fontWeight:"800"},
});

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: string | null }> {
  state = { error: null as string | null };

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error.message : String(error) };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("CHERA render error", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <View style={{ flex: 1, backgroundColor: "#080809", justifyContent: "center", padding: 28 }}>
          <Text style={{ color: "#ffffff", fontSize: 22, fontWeight: "900", marginBottom: 12 }}>CHERA couldn't start</Text>
          <Text selectable style={{ color: "#ff9aa5", fontSize: 13, lineHeight: 20 }}>{this.state.error}</Text>
          <Text style={{ color: "#a7a1a8", fontSize: 12, marginTop: 18 }}>Please close and reopen the app.</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => undefined);
  }, []);

  return <AppErrorBoundary><AppContent /></AppErrorBoundary>;
}
