"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, OrbitControls, useAnimations, useGLTF, useVideoTexture } from "@react-three/drei";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { Suspense, useEffect, useMemo, useRef } from "react";
import type { RefObject } from "react";
import * as THREE from "three";

export const THEATER_SEATS = Array.from({length:5},(_,row)=>Array.from({length:8},(_,col)=>({
  label:String.fromCharCode(65+row)+(col+1),row,col,
  x:col<4?-4.7+col*1.05:1.55+(col-4)*1.05,z:-3.1+row*1.42
}))).flat();

const CINEMA_MODEL_URL = process.env.NEXT_PUBLIC_CINEMA_MODEL_URL || "https://cdn.mint.gg/owned-artifacts/67bc77d1dc6dd601695056c02395d3bbdf055fe1a60dd40739e67b24d7c1d8e6";
const HUMAN_MODEL_URL = "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Soldier.glb";
const WALK_BOUNDS = { minX: -7.2, maxX: 7.2, minZ: -5.5, maxZ: 9.5 };
const BLOCKERS = [
  { minX: -7.1, maxX: 7.1, minZ: -7.2, maxZ: -6.1 },
  { minX: -7.2, maxX: -6.65, minZ: -5.5, maxZ: 8.8 },
  { minX: 6.65, maxX: 7.2, minZ: -5.5, maxZ: 8.8 },
  { minX: -7.2, maxX: -2.0, minZ: 8.8, maxZ: 9.5 },
  { minX: 2.0, maxX: 7.2, minZ: 8.8, maxZ: 9.5 },
];

function resolveCollision(x:number,z:number,r:number) {
  let px=THREE.MathUtils.clamp(x,WALK_BOUNDS.minX+r,WALK_BOUNDS.maxX-r);
  let pz=THREE.MathUtils.clamp(z,WALK_BOUNDS.minZ+r,WALK_BOUNDS.maxZ-r);
  for(const b of BLOCKERS){
    const cx=THREE.MathUtils.clamp(px,b.minX,b.maxX),cz=THREE.MathUtils.clamp(pz,b.minZ,b.maxZ);
    const dx=px-cx,dz=pz-cz,d2=dx*dx+dz*dz;
    if(d2<r*r){
      if(d2>1e-8){const d=Math.sqrt(d2),push=r-d;px+=dx/d*push;pz+=dz/d*push;}
      else {const options=[{v:Math.abs(px-b.minX),x:b.minX-r,z:pz},{v:Math.abs(b.maxX-px),x:b.maxX+r,z:pz},{v:Math.abs(pz-b.minZ),x:px,z:b.minZ-r},{v:Math.abs(b.maxZ-pz),x:px,z:b.maxZ+r}].sort((a,b)=>a.v-b.v);px=options[0].x;pz=options[0].z;}
    }
  }
  return {x:px,z:pz};
}

function CinemaAsset({videoUrl,playing}:{videoUrl?:string|null;playing:boolean}) {
  const {scene}=useGLTF(CINEMA_MODEL_URL);
  const model=useMemo(()=>{const cloned=scene.clone(true);cloned.traverse(o=>{const mesh=o as THREE.Mesh;if(mesh.isMesh){mesh.castShadow=true;mesh.receiveShadow=true;}});return cloned;},[scene]);
  return <group><primitive object={model} scale={9.5} position={[0,0,0]}/>{videoUrl&&<VideoScreen url={videoUrl} playing={playing}/>}</group>;
}
function VideoScreen({url,playing}:{url:string;playing:boolean}) {
  const texture=useVideoTexture(url,{start:false,muted:false,playsInline:true});
  useEffect(()=>{const video=texture.image as HTMLVideoElement;if(playing)void video.play().catch(()=>{});else video.pause();},[texture,playing]);
  return <mesh position={[0,3.05,-9.02]} renderOrder={2}><planeGeometry args={[10.15,5.35]}/><meshBasicMaterial map={texture} toneMapped={false} side={THREE.DoubleSide}/></mesh>;
}
function HumanAvatar({joystick,seated,walkingToSeat,seatPosition,onPositionChange,controlsRef}:{joystick:{x:number;y:number};seated:boolean;walkingToSeat:boolean;seatPosition?:[number,number];onPositionChange?:(p:{x:number;z:number})=>void;controlsRef:RefObject<any>}) {
  const root=useRef<THREE.Group>(null);
  const keys=useRef<Record<string,boolean>>({});
  const lastReported=useRef({x:0,z:5.5});
  const lastMoving=useRef(false);
  const {scene,animations}=useGLTF(HUMAN_MODEL_URL);
  const {actions}=useAnimations(animations,root);
  const model=useMemo(()=>clone(scene),[scene]);
  const poseBones=useMemo(()=>{const found:Record<string,THREE.Bone>={};model.traverse(o=>{if((o as THREE.Bone).isBone){const n=o.name.toLowerCase();if(n.includes("leftupleg"))found.leftThigh=o as THREE.Bone;else if(n.includes("rightupleg"))found.rightThigh=o as THREE.Bone;else if(n.includes("leftleg"))found.leftShin=o as THREE.Bone;else if(n.includes("rightleg"))found.rightShin=o as THREE.Bone;else if(n.includes("spine"))found.spine=o as THREE.Bone;}});return found;},[model]);
  const seatTarget=useMemo(()=>seatPosition?resolveCollision(seatPosition[0],seatPosition[1],.36):null,[seatPosition]);
  useEffect(()=>{
    const down=(e:KeyboardEvent)=>{if(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code)){e.preventDefault();keys.current[e.code]=true;}};
    const up=(e:KeyboardEvent)=>{keys.current[e.code]=false;};
    const clear=()=>{keys.current={};};
    window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener("blur",clear);document.addEventListener("visibilitychange",clear);
    return()=>{window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener("blur",clear);document.removeEventListener("visibilitychange",clear);};
  },[]);
  useEffect(()=>{
    const idle=actions["Idle"]??Object.values(actions)[0];
    idle?.reset().fadeIn(.2).play();
    return()=>{idle?.fadeOut(.15);(actions["Walk"]??actions["Run"])?.fadeOut(.15);};
  },[actions]);
  useFrame((_,dt)=>{
    if(!root.current)return;
    const player=root.current,k=keys.current;
    const azimuth=controlsRef.current?.getAzimuthalAngle?.()??0;
    let forward=(k.KeyW||k.ArrowUp?1:0)-(k.KeyS||k.ArrowDown?1:0)-joystick.y;
    let side=(k.KeyD||k.ArrowRight?1:0)-(k.KeyA||k.ArrowLeft?1:0)+joystick.x;
    const len=Math.hypot(side,forward);
    if(len>1){side/=len;forward/=len;}
    let autoX=0,autoZ=0;
    if(walkingToSeat&&seatTarget&&!seated){const dx=seatTarget.x-player.position.x,dz=seatTarget.z-player.position.z,dist=Math.hypot(dx,dz);if(dist>.42){autoX=dx/dist;autoZ=dz/dist;}}
    const moving=!seated&&(len>.08||Math.hypot(autoX,autoZ)>.01);
    if(seated&&seatTarget){
      model.position.y=THREE.MathUtils.damp(model.position.y,-.28,10,dt);
      if(poseBones.leftThigh)poseBones.leftThigh.rotation.x=THREE.MathUtils.damp(poseBones.leftThigh.rotation.x,-1.05,9,dt);
      if(poseBones.rightThigh)poseBones.rightThigh.rotation.x=THREE.MathUtils.damp(poseBones.rightThigh.rotation.x,-1.05,9,dt);
      if(poseBones.leftShin)poseBones.leftShin.rotation.x=THREE.MathUtils.damp(poseBones.leftShin.rotation.x,1.05,9,dt);
      if(poseBones.rightShin)poseBones.rightShin.rotation.x=THREE.MathUtils.damp(poseBones.rightShin.rotation.x,1.05,9,dt);
      if(poseBones.spine)poseBones.spine.rotation.x=THREE.MathUtils.damp(poseBones.spine.rotation.x,.08,9,dt);
      player.position.x=THREE.MathUtils.damp(player.position.x,seatTarget.x,12,dt);
      player.position.z=THREE.MathUtils.damp(player.position.z,seatTarget.z,12,dt);
      player.rotation.y=0;
    } else {
      model.position.y=THREE.MathUtils.damp(model.position.y,0,10,dt);
      Object.values(poseBones).forEach(b=>{b.rotation.x=THREE.MathUtils.damp(b.rotation.x,0,10,dt)});
      if(moving){
      const sin=
      Object.values(poseBones).forEach(b=>{b.rotation.x=THREE.MathUtils.damp(b.rotation.x,0,10,dt)});
      const sin=Math.sin(azimuth),cos=Math.cos(azimuth);
      const moveSide=walkingToSeat&&seatTarget?autoX:side,moveForward=walkingToSeat&&seatTarget?autoZ:forward;
      const dx=(moveSide*cos+moveForward*sin)*dt*3.2;
      const dz=(moveSide*-sin+moveForward*cos)*dt*3.2;
      const next=resolveCollision(player.position.x+dx,player.position.z+dz,.34);
      player.position.x=next.x;player.position.z=next.z;
      player.rotation.y=Math.atan2(dx,dz);
      }
    }
    const target=new THREE.Vector3(player.position.x,seated?1.05:1.55,player.position.z);
    if(controlsRef.current){
      controlsRef.current.target.lerp(target,1-Math.exp(-dt*5));
      controlsRef.current.minDistance=seated?2.1:3.2;
      controlsRef.current.maxDistance=seated?5.5:10;
      controlsRef.current.maxPolarAngle=seated?1.42:1.48;
    }
    const walk=actions["Walk"]??actions["Run"],idle=actions["Idle"]??Object.values(actions)[0];
    if(moving&&!lastMoving.current){idle?.fadeOut(.12);walk?.reset().fadeIn(.12).play();}
    if(!moving&&lastMoving.current){walk?.fadeOut(.15);idle?.reset().fadeIn(.15).play();}
    lastMoving.current=moving;
    const px=player.position.x,pz=player.position.z;
    if(Math.hypot(px-lastReported.current.x,pz-lastReported.current.z)>.12){lastReported.current={x:px,z:pz};onPositionChange?.({x:px,z:pz});}
  });
  return <group ref={root} position={[0,0,5.5]}><primitive object={model} scale={1.35}/></group>;
}
function Auditorium(props:{videoUrl?:string|null;playing:boolean;joystick:{x:number;y:number};seated:boolean;walkingToSeat:boolean;seatPosition?:[number,number];onPositionChange?:(p:{x:number;z:number})=>void;controlsRef:RefObject<any>}) {
  return <group><CinemaAsset videoUrl={props.videoUrl} playing={props.playing}/><HumanAvatar joystick={props.joystick} seated={props.seated} walkingToSeat={props.walkingToSeat} seatPosition={props.seatPosition} onPositionChange={props.onPositionChange} controlsRef={props.controlsRef}/></group>;
}
export default function FantasyWorld({interactive=true,occupiedSeats=[],seated=false,walkingToSeat=false,seatPosition,joystick={x:0,y:0},onPositionChange,videoUrl=null,playing=false,hallSlug="grand-hall",inHall=true}:{interactive?:boolean;occupiedSeats?:string[];seated?:boolean;seatPosition?:[number,number];joystick?:{x:number;y:number};onPositionChange?:(p:{x:number;z:number})=>void;videoUrl?:string|null;playing?:boolean;hallSlug?:string;inHall?:boolean}) {
  const controls=useRef<any>(null);
  return <Canvas shadows dpr={[1,1.5]} camera={{position:[0,4.2,11],fov:58}} gl={{antialias:true,powerPreference:"high-performance"}} onCreated={({gl})=>{gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.08;}}>
    <color attach="background" args={["#09090d"]}/><fog attach="fog" args={["#09090d",28,58]}/>
    <ambientLight intensity={.72} color="#c6d0e7"/><hemisphereLight args={["#dce6ff","#17121b",.85]}/>
    <directionalLight position={[-5,12,8]} intensity={1.35} color="#f4dfc1" castShadow shadow-mapSize={[1024,1024]}/>
    <spotLight position={[0,8,-7]} angle={.7} penumbra={.8} intensity={24} distance={28} color="#dce8ff"/>
    <Suspense fallback={null}><Environment preset="night"/><Auditorium videoUrl={videoUrl} playing={playing} joystick={joystick} seated={seated} walkingToSeat={walkingToSeat} seatPosition={seatPosition} onPositionChange={onPositionChange} controlsRef={controls}/>
      <OrbitControls ref={controls} makeDefault enabled={interactive} enableDamping dampingFactor={.09} enablePan={false} rotateSpeed={.72} zoomSpeed={.8} minDistance={3.2} maxDistance={10} minPolarAngle={.45} maxPolarAngle={1.48} target={[0,1.5,5.5]} touches={{ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_PAN}}/>
    </Suspense>
  </Canvas>;
}
useGLTF.preload(CINEMA_MODEL_URL);
useGLTF.preload(HUMAN_MODEL_URL);
