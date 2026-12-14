"use client";
import {useCallback,useEffect,useMemo,useState} from "react";
import {supabase} from "../lib/supabase";
import {Hash,Plus,Users,MessageCircle,Send,Volume2,Compass,RefreshCw} from "lucide-react";

type Community={id:string;name:string;slug:string;description:string;is_public:boolean};
type Channel={id:string;community_id:string;name:string;channel_type:"text"|"voice"};
type ChatMessage={id:string;sender_id:string;recipient_id:string|null;body:string;created_at:string;channel_id:string|null;community_id:string|null};
type Friend={id:string;display_name:string;username:string|null};

export default function CommunityHub(){
 const [userId,setUserId]=useState("");const [communities,setCommunities]=useState<Community[]>([]);
 const [joined,setJoined]=useState<string[]>([]);const [channels,setChannels]=useState<Channel[]>([]);
 const [selectedCommunity,setSelectedCommunity]=useState("");const [selectedChannel,setSelectedChannel]=useState("");
 const [messages,setMessages]=useState<ChatMessage[]>([]);const [profiles,setProfiles]=useState<Record<string,string>>({});
 const [draft,setDraft]=useState("");const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");
 const [friends,setFriends]=useState<Friend[]>([]);const [dmFriend,setDmFriend]=useState<Friend|null>(null);
 const [mode,setMode]=useState<"communities"|"friends">("communities");const [showCreate,setShowCreate]=useState(false);const [newName,setNewName]=useState("");
 const current=communities.find(c=>c.id===selectedCommunity);const channel=channels.find(c=>c.id===selectedChannel);
 const memberCommunities=useMemo(()=>communities.filter(c=>joined.includes(c.id)),[communities,joined]);

 const loadBase=useCallback(async()=>{
  if(!supabase)return;
  const {data:{user}}=await supabase.auth.getUser();if(!user)return;setUserId(user.id);
  const [{data:all},{data:mine},{data:friendRows}]=await Promise.all([
   supabase.from("communities").select("id,name,slug,description,is_public").eq("is_public",true).order("created_at",{ascending:false}).limit(40),
   supabase.from("community_members").select("community_id").eq("user_id",user.id),
   supabase.from("friendships").select("requester_id,addressee_id").eq("status","accepted").or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
  ]);
  const joinedIds=(mine??[]).map(x=>x.community_id);setJoined(joinedIds);
  setCommunities((all??[]) as Community[]);
  const friendIds=(friendRows??[]).map(x=>x.requester_id===user.id?x.addressee_id:x.requester_id);
  if(friendIds.length){const {data:ps}=await supabase.from("profiles").select("id,display_name,username").in("id",friendIds);setFriends((ps??[]) as Friend[]);}
 },[]);

 const loadChannels=useCallback(async(id:string)=>{
  if(!supabase||!id)return;const {data,error}=await supabase.from("community_channels").select("id,community_id,name,channel_type").eq("community_id",id).order("position");
  if(error){setNotice(error.message);return;}const rows=(data??[]) as Channel[];setChannels(rows);setSelectedChannel(old=>rows.some(c=>c.id===old)?old:rows.find(c=>c.channel_type==="text")?.id??"");
 },[]);
 const loadMessages=useCallback(async()=>{
  if(!supabase||!userId)return;
  let q=supabase.from("messages").select("id,sender_id,recipient_id,body,created_at,channel_id,community_id").order("created_at",{ascending:true}).limit(100);
  if(dmFriend)q=q.or(`and(sender_id.eq.${userId},recipient_id.eq.${dmFriend.id}),and(sender_id.eq.${dmFriend.id},recipient_id.eq.${userId})`);
  else if(selectedChannel)q=q.eq("channel_id",selectedChannel);
  else return;
  const {data,error}=await q;if(error){setNotice(error.message);return;}
  const rows=(data??[]) as ChatMessage[];setMessages(rows);
  const ids=[...new Set(rows.map(m=>m.sender_id))];if(ids.length){const {data:ps}=await supabase.from("profiles").select("id,display_name").in("id",ids);setProfiles(Object.fromEntries((ps??[]).map(p=>[p.id,p.display_name])));}
 },[userId,selectedChannel,dmFriend]);

 useEffect(()=>{void loadBase()},[loadBase]);
 useEffect(()=>{if(selectedCommunity&&joined.includes(selectedCommunity))void loadChannels(selectedCommunity)},[selectedCommunity,joined,loadChannels]);
 useEffect(()=>{void loadMessages()},[loadMessages]);
 useEffect(()=>{
  if(!supabase||(!selectedChannel&&!dmFriend))return;
  const ch=supabase.channel("chera-chat-"+(dmFriend?"dm-"+[userId,dmFriend.id].sort().join("-"):selectedChannel))
   .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages"},()=>void loadMessages()).subscribe();
  return()=>{void supabase?.removeChannel(ch)};
 },[selectedChannel,dmFriend,userId,loadMessages]);

 async function joinCommunity(c:Community){
  if(!supabase||busy)return;setBusy(true);setNotice("");
  const {error}=await supabase.from("community_members").insert({community_id:c.id,user_id:userId,member_role:"member"});
  if(error&&error.code!=="23505")setNotice(error.message);else{setJoined(v=>[...v,c.id]);setSelectedCommunity(c.id);setMode("communities");}
  setBusy(false);
 }
 async function createCommunity(){
  if(!supabase||!newName.trim()||busy)return;setBusy(true);const slug=newName.trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"-"+Math.random().toString(36).slice(2,6);
  const {data,error}=await supabase.from("communities").insert({name:newName.trim(),slug,description:"A place to hang out, chat and watch together.",owner_id:userId,is_public:true}).select("id,name,slug,description,is_public").single();
  if(error)setNotice(error.message);else{setCommunities(v=>[data as Community,...v]);setJoined(v=>[...v,data.id]);setSelectedCommunity(data.id);setShowCreate(false);setNewName("");setNotice("Community created. Your general and voice-lounge channels are ready.");}
  setBusy(false);
 }
 async function sendMessage(){
  if(!supabase||!draft.trim()||busy)return;setBusy(true);
  const payload=dmFriend?{sender_id:userId,recipient_id:dmFriend.id,body:draft.trim()}:{sender_id:userId,community_id:selectedCommunity,channel_id:selectedChannel,body:draft.trim()};
  const {error}=await supabase.from("messages").insert(payload);if(error)setNotice(error.message);else setDraft("");setBusy(false);void loadMessages();
 }
 function openDm(friend:Friend){setDmFriend(friend);setMode("friends");setSelectedChannel("");setNotice("");}
 const title=dmFriend?dmFriend.display_name:channel?.name??"Choose a channel";
 return <section className="communityHub">
  <header className="hubHeader"><div><div className="hubEyebrow">CHERA SOCIAL</div><h2>Your communities</h2><p>Friends, text channels and shared movie nights.</p></div><button className="btn" onClick={()=>void loadBase()}><RefreshCw size={15}/> Refresh</button></header>
  <div className="discordShell">
   <aside className="discordRail">
    <button className={mode==="communities"?"railBtn active":"railBtn"} title="Communities" onClick={()=>{setMode("communities");setDmFriend(null)}}><Compass/></button>
    <button className={mode==="friends"?"railBtn active":"railBtn"} title="Friends" onClick={()=>{setMode("friends");setDmFriend(null);setSelectedChannel("")}}><Users/></button>
    <span className="railDivider"/>
    {memberCommunities.slice(0,8).map(c=><button key={c.id} className={selectedCommunity===c.id&&!dmFriend?"communityBubble active": "communityBubble"} title={c.name} onClick={()=>{setDmFriend(null);setMode("communities");setSelectedCommunity(c.id)}}>{c.name.slice(0,2).toUpperCase()}</button>)}
    <button className="communityBubble add" onClick={()=>setShowCreate(v=>!v)} title="Create community"><Plus/></button>
   </aside>
   <aside className="discordChannels">
    {mode==="communities"?<>
      <div className="discordCommunityTitle">{current?.name??"Discover communities"}</div>
      {current&&<><div className="channelSection">TEXT CHANNELS</div>{channels.filter(c=>c.channel_type==="text").map(c=><button key={c.id} className={selectedChannel===c.id?"channelBtn selected":"channelBtn"} onClick={()=>{setSelectedChannel(c.id);setDmFriend(null)}}><Hash size={15}/>{c.name}</button>)}<div className="channelSection">VOICE CHANNELS</div>{channels.filter(c=>c.channel_type==="voice").map(c=><button key={c.id} className="channelBtn voice" onClick={()=>setNotice("Voice rooms are listed here; live voice calling needs a WebRTC media/signalling layer before it can be enabled.")}><Volume2 size={15}/>{c.name}<span className="voiceLive">Join</span></button>)}</>}}
      <div className="channelSection discoverTitle">DISCOVER</div>
      {communities.filter(c=>!joined.includes(c.id)).map(c=><div className="discoverCommunity" key={c.id}><div><strong>{c.name}</strong><small>{c.description}</small></div><button onClick={()=>void joinCommunity(c)} disabled={busy}>Join</button></div>)}
      {!current&&<p className="hubMuted">Choose a community on the left or join one from Discover.</p>}
    </>:<>
      <div className="discordCommunityTitle">Direct messages</div>
      {friends.map(f=><button key={f.id} className={dmFriend?.id===f.id?"channelBtn selected":"channelBtn"} onClick={()=>openDm(f)}><span className="friendAvatar">{f.display_name.slice(0,1).toUpperCase()}</span>{f.display_name}</button>)}
      {!friends.length&&<p className="hubMuted">Accepted friends will appear here. Add friends from your profile.</p>}
    </>}
   </aside>
   <main className="discordChat">
    <div className="chatTop"><div><strong>{dmFriend?"@":channel?"#":""}{title}</strong><small>{dmFriend?"Private conversation":current?.name??"CHERA"}</small></div><span className="onlinePill">● Connected account</span></div>
    <div className="chatMessages">
     {!messages.length&&<div className="emptyChat"><MessageCircle size={34}/><h3>{dmFriend?"Say hello.":channel?"This is the beginning of the channel.":"Welcome to CHERA Social."}</h3><p>Start a conversation and bring your community together.</p></div>}
     {messages.map(m=><article className={m.sender_id===userId?"chatMessage mine":"chatMessage"} key={m.id}><div className="messageAvatar">{(profiles[m.sender_id]??(m.sender_id===userId?"You":"?")).slice(0,1).toUpperCase()}</div><div><div className="messageMeta"><b>{m.sender_id===userId?"You":profiles[m.sender_id]??"Member"}</b><time>{new Date(m.created_at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</time></div><p>{m.body}</p></div></article>)}
    </div>
    <form className="chatComposer" onSubmit={e=>{e.preventDefault();void sendMessage()}}><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder={dmFriend?"Message "+dmFriend.display_name:channel?"Message #"+channel.name:"Select a text channel"} disabled={!dmFriend&&!selectedChannel}/><button type="submit" disabled={busy||!draft.trim()||(!dmFriend&&!selectedChannel)}><Send size={17}/></button></form>
   </main>
  </div>
  {showCreate&&<div className="createCommunity"><input className="field" value={newName} onChange={e=>setNewName(e.target.value)} placeholder="Community name"/><button className="btn primary" disabled={busy||!newName.trim()} onClick={()=>void createCommunity()}>Create</button><button className="btn" onClick={()=>setShowCreate(false)}>Cancel</button></div>}
  {notice&&<p className="hubNotice" role="status">{notice}</p>}
 </section>
}
