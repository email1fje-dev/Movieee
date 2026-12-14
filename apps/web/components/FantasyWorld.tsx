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

const CINEMA_MODEL_URL = "https://cdn.mint.gg/owned-artifacts/67bc77d1dc6dd601695056c02395d3bbdf055fe1a60dd40739e67b24d7c1d8e6";
const HUMAN_MODEL_URL = "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Soldier.glb";

function CinemaAsset({videoUrl,playing}:{videoUrl?:string|null;playing:boolean}) {
  const {scene}=useGLTF(CINEMA_MODEL_URL);
  const model=useMemo(()=>{const clone=scene.clone(true);clone.traverse(o=>{if((o as THREE.Mesh).isMesh){o.castShadow=true;o.receiveShadow=true;}});return clone;},[scene]);
  return <group><primitive object={model} scale={9.5} position={[0,0,0]}/>{videoUrl&&<VideoScreen url={videoUrl} playing={playing}/>}</group>;
}
function VideoScreen({url,playing}:{url:string;playing:boolean}) {
  const texture=useVideoTexture(url,{start:false,muted:false,playsInline:true});
  useEffect(()=>{const video=texture.image as HTMLVideoElement;if(playing)void video.play().catch(()=>{});else video.pause();},[texture,playing]);
  return <mesh position={[0,3.05,-9.02]} renderOrder={2}><planeGeometry args={[10.15,5.35]}/><meshBasicMaterial map={texture} toneMapped={false} side={THREE.DoubleSide}/></mesh>;
}
function HumanAvatar({joystick,onPositionChange,controlsRef}:{joystick:{x:number;y:number};onPositionChange?:(p:{x:number;z:number})=>void;controlsRef:RefObject<any>}) {
  const root=useRef<THREE.Group>(null);
  const keys=useRef<Record<string,boolean>>({});
  const lastReported=useRef({x:0,z:5.5});
  const lastMoving=useRef(false);
  const {scene,animations}=useGLTF(HUMAN_MODEL_URL);
  const {actions}=useAnimations(animations,root);
  const model=useMemo(()=>clone(scene),[scene]);
  useEffect(()=>{
    const down=(e:KeyboardEvent)=>{if(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code)){keys.current[e.code]=true;}};
    const up=(e:KeyboardEvent)=>{keys.current[e.code]=false;};
    window.addEventListener("keydown",down);window.addEventListener("keyup",up);
    return()=>{window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);};
  },[]);
  useEffect(()=>{const idle=actions["Idle"]??Object.values(actions)[0];idle?.reset().fadeIn(.2).play();return()=>{idle?.fadeOut(.15);};},[actions]);
  useFrame((_,dt)=>{
    if(!root.current)return;
    const k=keys.current;
    let x=(k.KeyD||k.ArrowRight?1:0)-(k.KeyA||k.ArrowLeft?1:0)+joystick.x;
    let z=(k.KeyS||k.ArrowDown?1:0)-(k.KeyW||k.ArrowUp?1:0)+joystick.y;
    const len=Math.hypot(x,z);if(len>1){x/=len;z/=len;}
    const moving=len>.08;
    if(controlsRef.current){const target=controlsRef.current.target;target.lerp(new THREE.Vector3(root.current.position.x,1.5,root.current.position.z),1-Math.exp(-dt*2));}
    root.current.position.x=THREE.MathUtils.clamp(root.current.position.x+x*dt*3.1,-7.2,7.2);
    root.current.position.z=THREE.MathUtils.clamp(root.current.position.z+z*dt*3.1,-5.5,9.5);
    if(moving){root.current.rotation.y=Math.atan2(x,z);if(!lastMoving.current){actions["Idle"]?.fadeOut(.12);actions["Walk"]?.reset().fadeIn(.12).play();}}
    else if(lastMoving.current){actions["Walk"]?.fadeOut(.15);actions["Idle"]?.reset().fadeIn(.15).play();}
    lastMoving.current=moving;
    const px=root.current.position.x,pz=root.current.position.z;
    if(Math.hypot(px-lastReported.current.x,pz-lastReported.current.z)>.16){lastReported.current={x:px,z:pz};onPositionChange?.({x:px,z:pz});}
  });
  return <group ref={root} position={[0,0,5.5]}><primitive object={model} scale={1.35} castShadow/></group>;
}
function Auditorium({videoUrl,playing,joystick,onPositionChange,controlsRef}:{videoUrl?:string|null;playing:boolean;joystick:{x:number;y:number};onPositionChange?:(p:{x:number;z:number})=>void;controlsRef:RefObject<any>}) {
  return <group><CinemaAsset videoUrl={videoUrl} playing={playing}/><HumanAvatar joystick={joystick} onPositionChange={onPositionChange} controlsRef={controlsRef}/></group>;
}
export default function FantasyWorld({interactive=true,occupiedSeats=[],seated=false,seatPosition,joystick={x:0,y:0},onPositionChange,videoUrl=null,playing=false,hallSlug="grand-hall",inHall=true}:{interactive?:boolean;occupiedSeats?:string[];seated?:boolean;seatPosition?:[number,number];joystick?:{x:number;y:number};onPositionChange?:(p:{x:number;z:number})=>void;videoUrl?:string|null;playing?:boolean;hallSlug?:string;inHall?:boolean}) {
  const controls=useRef<any>(null);
  return <Canvas shadows dpr={[1,1.5]} camera={{position:[0,5.2,14],fov:48}} gl={{antialias:true,powerPreference:"high-performance"}} onCreated={({gl})=>{gl.toneMapping=THREE.ACESFilmicToneMapping;gl.toneMappingExposure=1.08;}}>
    <color attach="background" args={["#09090d"]}/><fog attach="fog" args={["#09090d",28,58]}/>
    <ambientLight intensity={.6} color="#c6d0e7"/><hemisphereLight args={["#dce6ff","#17121b",.8]}/>
    <directionalLight position={[-5,12,8]} intensity={1.5} color="#f4dfc1" castShadow shadow-mapSize={[1024,1024]}/>
    <spotLight position={[0,8,-7]} angle={.7} penumbra={.8} intensity={28} distance={28} color="#dce8ff"/>
    <Suspense fallback={null}><Environment preset="night"/><Auditorium videoUrl={videoUrl} playing={playing} joystick={joystick} onPositionChange={onPositionChange} controlsRef={controls}/>
      <OrbitControls ref={controls} makeDefault enabled={interactive} enableDamping dampingFactor={.09} enablePan={false} rotateSpeed={.72} zoomSpeed={.8} minDistance={5} maxDistance={22} minPolarAngle={.55} maxPolarAngle={1.5} target={[0,1.5,5]}/>
    </Suspense>
  </Canvas>;
}
useGLTF.preload(CINEMA_MODEL_URL);
useGLTF.preload(HUMAN_MODEL_URL);
