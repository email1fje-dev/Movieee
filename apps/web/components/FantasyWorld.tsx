"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, RoundedBox, Text, ContactShadows, useVideoTexture } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

export const THEATER_SEATS = Array.from({length:5},(_,row)=>Array.from({length:8},(_,col)=>({
  label:String.fromCharCode(65+row)+(col+1),
  row,col,
  x:col<4?-4.7+col*1.05:1.55+(col-4)*1.05,
  z:-3.1+row*1.42
}))).flat();

function Seat({position,label,occupied=false,mine=false,baseColor="#7d253d"}:{position:[number,number,number];label:string;occupied?:boolean;mine?:boolean;baseColor?:string}){
  const fabric=occupied?"#3b3e4b":mine?"#d6ae68":baseColor;
  return <group position={position}>
    <RoundedBox args={[.78,.18,.78]} radius={.09} smoothness={4} position={[0,.58,0]} castShadow receiveShadow>
      <meshStandardMaterial color={fabric} roughness={.78}/>
    </RoundedBox>
    <RoundedBox args={[.78,1.04,.18]} radius={.1} smoothness={5} position={[0,1.13,.31]} castShadow>
      <meshStandardMaterial color={fabric} roughness={.8}/>
    </RoundedBox>
    <RoundedBox args={[.2,.22,.78]} radius={.08} smoothness={4} position={[-.47,.65,0]} castShadow>
      <meshStandardMaterial color="#271e27" metalness={.25} roughness={.55}/>
    </RoundedBox>
    <RoundedBox args={[.2,.22,.78]} radius={.08} smoothness={4} position={[.47,.65,0]} castShadow>
      <meshStandardMaterial color="#271e27" metalness={.25} roughness={.55}/>
    </RoundedBox>
    <mesh position={[.48,.88,-.18]} castShadow><cylinderGeometry args={[.075,.075,.12,16]}/><meshStandardMaterial color="#b99b62" metalness={.7} roughness={.25}/></mesh>
    <mesh position={[0,.12,0]}><boxGeometry args={[.12,.24,.12]}/><meshStandardMaterial color="#28242a" metalness={.55}/></mesh>
    <Text position={[0,.08,-.42]} rotation={[-Math.PI/2,0,0]} fontSize={.13} color="#d7c6a5" anchorX="center" anchorY="middle">{label}</Text>
  </group>
}
function WallLamp({position}:{position:[number,number,number]}){
 return <group position={position}>
  <mesh><boxGeometry args={[.12,.48,.18]}/><meshStandardMaterial color="#8f7048" metalness={.65}/></mesh>
  <mesh position={[0,0,.12]}><sphereGeometry args={[.09,16,16]}/><meshStandardMaterial color="#ffd89a" emissive="#ffb45c" emissiveIntensity={2.2}/></mesh>
  <pointLight position={[0,0,.35]} color="#ffbd72" intensity={2.2} distance={4}/>
 </group>
}
function LobbyRoom(){
 const doors=[{x:-5.5,name:"GRAND HALL",color:"#c89a5d"},{x:0,name:"MOONLIGHT",color:"#8ca9d9"},{x:5.5,name:"ROYAL HALL",color:"#80c5a1"}];
 return <group>
  <mesh position={[0,-.18,0]} rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[20,28]}/><meshStandardMaterial color="#29212a" roughness={.82}/></mesh>
  <mesh position={[0,6.2,-.2]}><boxGeometry args={[20,.4,27]}/><meshStandardMaterial color="#15131d" roughness={.9}/></mesh>
  {[-9.6,9.6].map(x=><group key={x}><mesh position={[x,3,0]}><boxGeometry args={[.45,6,27]}/><meshStandardMaterial color="#211d28" roughness={.9}/></mesh>{[-7,-1,5,10].map(z=><WallLamp key={z} position={[x*.96,3.3,z]}/>)}</group>)}
  {[-7,7].map(x=><group key={x} position={[x,0,1]}><mesh position={[0,2.7,0]}><cylinderGeometry args={[.38,.46,5.4,24]}/><meshStandardMaterial color="#4b3540" roughness={.7}/></mesh><mesh position={[0,5.45,0]}><torusGeometry args={[.55,.09,12,32]}/><meshStandardMaterial color="#bd955d" metalness={.65}/></mesh></group>)}
  {/* warm ticket and concession counter */}
  <mesh position={[0,.72,1.3]} castShadow><boxGeometry args={[9.8,1.35,1.15]}/><meshStandardMaterial color="#4a2d32" roughness={.65}/></mesh>
  <mesh position={[0,1.43,1.3]}><boxGeometry args={[10.1,.13,1.25]}/><meshStandardMaterial color="#c59b63" metalness={.65} roughness={.3}/></mesh>
  <mesh position={[0,2.5,1.05]}><boxGeometry args={[4.2,1.15,.16]}/><meshStandardMaterial color="#202b3d" emissive="#243e5c" emissiveIntensity={.5}/></mesh>
  <Text position={[0,2.52,.94]} fontSize={.3} color="#f0d39a" anchorX="center">CHERA · CONCESSIONS</Text>
  {[-3.4,0,3.4].map(x=><group key={x} position={[x,1.5,.1]}>
    <mesh position={[0,.48,0]}><boxGeometry args={[.85,.9,.72]}/><meshStandardMaterial color="#302a32" metalness={.25}/></mesh>
    <mesh position={[0,.98,0]}><boxGeometry args={[.82,.12,.7]}/><meshStandardMaterial color="#d3a25e" metalness={.65}/></mesh>
    <mesh position={[0,1.42,0]}><boxGeometry args={[.55,.7,.5]}/><meshStandardMaterial color="#f0c77d" emissive="#9b6030" emissiveIntensity={.65} transparent opacity={.88}/></mesh>
    <mesh position={[0,1.85,0]}><boxGeometry args={[.58,.12,.52]}/><meshStandardMaterial color="#7d263c" roughness={.8}/></mesh>
    <pointLight position={[0,1.4,.4]} color="#ffcb7a" intensity={1.4} distance={3}/>
  </group>)}
  {/* three real hall entrances */}
  {doors.map(d=><group key={d.name} position={[d.x,0,-7.2]}>
    <mesh position={[0,2.25,0]}><boxGeometry args={[3.5,4.6,.4]}/><meshStandardMaterial color="#8c6745" metalness={.45} roughness={.4}/></mesh>
    <mesh position={[0,2.15,.25]}><boxGeometry args={[2.9,4.1,.2]}/><meshStandardMaterial color="#1a1b29" roughness={.75}/></mesh>
    <mesh position={[-1.42,2.2,.42]}><boxGeometry args={[.12,4.3,.14]}/><meshStandardMaterial color={d.color} emissive={d.color} emissiveIntensity={.55}/></mesh>
    <mesh position={[1.42,2.2,.42]}><boxGeometry args={[.12,4.3,.14]}/><meshStandardMaterial color={d.color} emissive={d.color} emissiveIntensity={.55}/></mesh>
    <mesh position={[0,4.45,.42]}><boxGeometry args={[3,.15,.14]}/><meshStandardMaterial color={d.color} emissive={d.color} emissiveIntensity={.7}/></mesh>
    <mesh position={[0,3.95,.38]}><boxGeometry args={[2.4,.55,.12]}/><meshStandardMaterial color="#11131d" emissive="#101725" emissiveIntensity={.25}/></mesh>
    <Text position={[0,3.97,.47]} fontSize={.19} color={d.color} anchorX="center">{d.name}</Text>
    <pointLight position={[0,4.5,1]} color={d.color} intensity={3} distance={5}/>
  </group>)}
  <mesh position={[0,5.65,0]}><torusGeometry args={[1.1,.08,16,48]}/><meshStandardMaterial color="#c39b63" metalness={.7} emissive="#8d623b" emissiveIntensity={.4}/></mesh>
  <pointLight position={[0,5.1,0]} color="#f3c987" intensity={4} distance={10}/>
  <Text position={[0,4.9,5.7]} fontSize={.28} color="#e5c58d" anchorX="center">WELCOME TO CHERA</Text>
 </group>
}
function VideoScreen({url,playing}:{url:string;playing:boolean}){
 const texture=useVideoTexture(url,{start:false,muted:false,playsInline:true});
 useEffect(()=>{const video=texture.image as HTMLVideoElement;if(playing){void video.play().catch(()=>{});}else video.pause();},[texture,playing]);
 return <mesh position={[0,3,-10.73]}><planeGeometry args={[10.85,5.72]}/><meshBasicMaterial map={texture} toneMapped={false}/></mesh>;
}
function TheaterRoom({occupied,videoUrl,playing,hallSlug}:{occupied:Set<string>;videoUrl?:string|null;playing:boolean;hallSlug:string}){
 const moon=hallSlug.includes("moon");const royal=hallSlug.includes("royal");const seatColor=moon?"#314d78":royal?"#28634f":"#7d253d";const carpetColor=moon?"#1b2b48":royal?"#142d27":"#42202f";const curtainColor=moon?"#172f55":royal?"#164b3b":"#6d263d";
 return <group>
  {/* raised carpeted floor and side aisles */}
  <mesh position={[0,-.18,1]} rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[19,27]}/><meshStandardMaterial color="#211a23" roughness={.95}/></mesh>
  <mesh position={[0,-.06,-.6]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[10.8,13]}/><meshStandardMaterial color={carpetColor} roughness={.9}/></mesh>
  {Array.from({length:5},(_,i)=><mesh key={i} position={[0,-.04+i*.2,-3.7+i*1.42]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[11,.12]}/><meshStandardMaterial color={moon?"#31496d":royal?"#28634f":"#694052"} roughness={.95}/></mesh>)}
  {/* walls with acoustic panels */}
  {[-9.1,9.1].map(x=><group key={x}>
    <mesh position={[x,3,0]}><boxGeometry args={[.45,6,25]}/><meshStandardMaterial color="#211d28" roughness={.9}/></mesh>
    {Array.from({length:8},(_,i)=><mesh key={i} position={[x*.985,2.3,-9+i*2.7]}><boxGeometry args={[.06,2.8,1.6]}/><meshStandardMaterial color={i%2?"#402b38":"#342632"} roughness={.88}/></mesh>)}
    {Array.from({length:6},(_,i)=><WallLamp key={i} position={[x*.96,3.2,-9+i*3.4]}/>)}
  </group>)}
  <mesh position={[0,6.15,0]}><boxGeometry args={[18.5,.4,26]}/><meshStandardMaterial color="#15131d" roughness={1}/></mesh>
  {/* ceiling coffers */}
  {[-6,-2,2,6].map(x=><mesh key={x} position={[x,5.92,-.2]}><boxGeometry args={[.12,.12,23]}/><meshStandardMaterial color="#806044" metalness={.35} roughness={.5}/></mesh>)}
  {/* proscenium, screen and velvet curtains */}
  <mesh position={[0,3,-11.2]}><boxGeometry args={[12.5,7.2,.55]}/><meshStandardMaterial color={curtainColor} roughness={.88}/></mesh>
  <mesh position={[0,3,-10.86]}><boxGeometry args={[11.3,6.15,.16]}/><meshStandardMaterial color="#b28b55" metalness={.65} roughness={.32}/></mesh>
  {videoUrl?<VideoScreen url={videoUrl} playing={playing}/>:<mesh position={[0,3,-10.75]}><planeGeometry args={[10.85,5.72]}/><meshBasicMaterial color="#d7e5f7" toneMapped={false}/></mesh>}
  <mesh position={[-5.65,3,-10.55]}><boxGeometry args={[.72,6.3,.42]}/><meshStandardMaterial color={moon?"#142746":royal?"#103b2e":"#4d172d"} roughness={.9}/></mesh>
  <mesh position={[5.65,3,-10.55]}><boxGeometry args={[.72,6.3,.42]}/><meshStandardMaterial color="#4d172d" roughness={.9}/></mesh>
  <mesh position={[0,6.2,-10.55]}><boxGeometry args={[11.7,.45,.4]}/><meshStandardMaterial color="#9b7549" metalness={.55}/></mesh>
  <pointLight position={[0,5.1,-9.2]} intensity={3.5} color="#d8e6ff" distance={18}/>
  {/* wall uplights and aisle markers */}
  {[-7.4,7.4].map(x=><group key={x}>{[-7,-2,3,8].map(z=><group key={z} position={[x,.15,z]}>
    <mesh><boxGeometry args={[.32,.08,.55]}/><meshStandardMaterial color="#c6a56d" emissive="#d4a75d" emissiveIntensity={.5}/></mesh>
    <pointLight position={[0,.3,0]} color="#d6a86b" intensity={1.4} distance={3}/>
  </group>)}</group>)}
  {/* seats face the screen at negative Z */}
  {THEATER_SEATS.map(s=><Seat key={s.label} label={s.label} position={[s.x,0,s.z]} occupied={occupied.has(s.label)} baseColor={seatColor}/>)}
  {/* rear entrance and glowing exit sign */}
  <mesh position={[0,1.6,12.7]}><boxGeometry args={[2.8,3.2,.28]}/><meshStandardMaterial color="#392b31" roughness={.8}/></mesh>
  <mesh position={[0,3.55,12.48]}><boxGeometry args={[1.3,.28,.08]}/><meshStandardMaterial color="#7abf9b" emissive="#40b879" emissiveIntensity={1.4}/></mesh>
  <Text position={[0,3.56,12.4]} fontSize={.14} color="#07150e">EXIT</Text>
 </group>
}
function Player({enabled,seated,joystick,seatPosition,onPositionChange,inHall}:{enabled:boolean;seated:boolean;joystick:{x:number;y:number};seatPosition?:[number,number];onPositionChange?:(p:{x:number;z:number})=>void;inHall:boolean}){
 const player=useRef<THREE.Group>(null);const keys=useRef<Record<string,boolean>>({});
 const yaw=useRef(0);const pitch=useRef(-.08);const {camera,gl}=useThree();const report=useRef(0);
 useEffect(()=>{
  const down=(e:KeyboardEvent)=>{const k=e.key.toLowerCase();if(["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright"].includes(k)){keys.current[k]=true;e.preventDefault();}};
  const up=(e:KeyboardEvent)=>{keys.current[e.key.toLowerCase()]=false;};
  const canvas=gl.domElement;
  let lastX=0,lastY=0;
  const pointerDown=(e:PointerEvent)=>{lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture?.(e.pointerId);};
  const pointerMove=(e:PointerEvent)=>{if(e.buttons===0 && e.pointerType==="mouse")return;const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;yaw.current-=dx*.004;pitch.current=THREE.MathUtils.clamp(pitch.current-dy*.003,-.42,.28);};
  window.addEventListener("keydown",down);window.addEventListener("keyup",up);
  canvas.addEventListener("pointerdown",pointerDown);canvas.addEventListener("pointermove",pointerMove);
  return()=>{window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);canvas.removeEventListener("pointerdown",pointerDown);canvas.removeEventListener("pointermove",pointerMove)};
  const resetScene=()=>{player.current?.position.set(0,0,9);};\n  resetScene();\n  return()=>{window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);canvas.removeEventListener("pointerdown",pointerDown);canvas.removeEventListener("pointermove",pointerMove)};\n },[gl,inHall]);
 useFrame((_,dt)=>{
  if(!player.current)return;
  const p=player.current.position;
  if(seated&&seatPosition){p.x=seatPosition[0];p.z=seatPosition[1]+.9;}
  if(enabled&&!seated){
   const k=keys.current,j=joystick;
   const forward=Number(!!(k.w||k.arrowup))+Math.max(0,-j.y)-Number(!!(k.s||k.arrowdown))-Math.max(0,j.y);
   const side=Number(!!(k.d||k.arrowright))+Math.max(0,j.x)-Number(!!(k.a||k.arrowleft))-Math.max(0,-j.x);
   const fx=-Math.sin(yaw.current),fz=-Math.cos(yaw.current),rx=Math.cos(yaw.current),rz=-Math.sin(yaw.current);
   p.x+=(fx*forward+rx*side)*dt*4.1;p.z+=(fz*forward+rz*side)*dt*4.1;
   p.x=THREE.MathUtils.clamp(p.x,-7.7,7.7);p.z=THREE.MathUtils.clamp(p.z,inHall?-1.4:-9.5,11.4);
   if(forward||side)player.current.rotation.y=Math.atan2(fx*forward+rx*side,fz*forward+rz*side)+Math.PI;
  }
  report.current+=dt;if(onPositionChange&&report.current>.15){report.current=0;onPositionChange({x:p.x,z:p.z});}
  const behind=seated?2.3:5.8;
  const target=new THREE.Vector3(p.x+Math.sin(yaw.current)*behind,p.y+(seated?2.8:3.1),p.z+Math.cos(yaw.current)*behind);
  camera.position.lerp(target,1-Math.exp(-dt*5));
  const look=new THREE.Vector3(p.x,p.y+(seated?1.45:1.6)+pitch.current*4,p.z-3.2);
  camera.lookAt(look);
 });
 return <group ref={player} position={[0,0,9]}>
  <mesh position={[0,1.02,0]} castShadow><capsuleGeometry args={[.34,.78,6,12]}/><meshStandardMaterial color="#b9a2c6" roughness={.65}/></mesh>
  <mesh position={[0,1.68,0]} castShadow><sphereGeometry args={[.27,24,24]}/><meshStandardMaterial color="#d9b99a" roughness={.8}/></mesh>
  <mesh position={[0,1.05,-.2]}><boxGeometry args={[.45,.58,.08]}/><meshStandardMaterial color="#263d5a" roughness={.7}/></mesh>
  <mesh position={[-.16,.22,0]}><capsuleGeometry args={[.1,.35,4,8]}/><meshStandardMaterial color="#202b3c"/></mesh>
  <mesh position={[.16,.22,0]}><capsuleGeometry args={[.1,.35,4,8]}/><meshStandardMaterial color="#202b3c"/></mesh>
 </group>
}
export default function FantasyWorld({interactive=true,occupiedSeats=[],seated=false,seatPosition,joystick={x:0,y:0},onPositionChange,videoUrl=null,playing=false,hallSlug="grand-hall",inHall=false}:{interactive?:boolean;occupiedSeats?:string[];seated?:boolean;seatPosition?:[number,number];joystick?:{x:number;y:number};onPositionChange?:(p:{x:number;z:number})=>void;videoUrl?:string|null;playing?:boolean;hallSlug?:string;inHall?:boolean}){
 const occupied=useMemo(()=>new Set(occupiedSeats),[occupiedSeats]);
 return <Canvas shadows dpr={[1,1.7]} camera={{position:[0,3,15],fov:64}} gl={{antialias:true,powerPreference:"high-performance"}} onCreated={({gl})=>{gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.05;}}>
  <color attach="background" args={["#09080d"]}/><fog attach="fog" args={["#09080d",18,38]}/>
  <ambientLight intensity={.24} color="#a8b8d8"/><hemisphereLight args={["#d7e2ff","#21121c",.55]}/>
  <Suspense fallback={null}><Environment preset="night"/>{inHall?<TheaterRoom occupied={occupied} videoUrl={videoUrl} playing={playing} hallSlug={hallSlug}/>:<LobbyRoom/>}<Player enabled={interactive} seated={seated} joystick={joystick} seatPosition={seatPosition} onPositionChange={onPositionChange} inHall={inHall}/><ContactShadows position={[0,-.16,0]} opacity={.3} scale={22} blur={2.4} far={5}/></Suspense>
 </Canvas>
}
