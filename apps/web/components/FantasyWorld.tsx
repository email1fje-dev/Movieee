"use client";

import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, OrbitControls, useGLTF, useVideoTexture } from "@react-three/drei";
import { Suspense, useEffect, useMemo } from "react";
import * as THREE from "three";

export const THEATER_SEATS = Array.from({length:5},(_,row)=>Array.from({length:8},(_,col)=>({
  label:String.fromCharCode(65+row)+(col+1),
  row,col,
  x:col<4?-4.7+col*1.05:1.55+(col-4)*1.05,
  z:-3.1+row*1.42
}))).flat();

const CINEMA_MODEL_URL = "https://cdn.mint.gg/owned-artifacts/67bc77d1dc6dd601695056c02395d3bbdf055fe1a60dd40739e67b24d7c1d8e6";

function CinemaAsset({videoUrl,playing}:{videoUrl?:string|null;playing:boolean}) {
  const {scene}=useGLTF(CINEMA_MODEL_URL);
  const model=useMemo(()=>{
    const clone=scene.clone(true);
    clone.traverse((object)=>{
      if((object as THREE.Mesh).isMesh){
        object.castShadow=true;
        object.receiveShadow=true;
      }
    });
    return clone;
  },[scene]);
  return <group>
    <primitive object={model} scale={9.5} position={[0,0,0]} />
    {videoUrl&&<VideoScreen url={videoUrl} playing={playing}/>}
  </group>;
}

function VideoScreen({url,playing}:{url:string;playing:boolean}) {
  const texture=useVideoTexture(url,{start:false,muted:false,playsInline:true});
  useEffect(()=>{
    const video=texture.image as HTMLVideoElement;
    if(playing) void video.play().catch(()=>{});
    else video.pause();
  },[texture,playing]);
  return <mesh position={[0,3.05,-9.02]} renderOrder={2}>
    <planeGeometry args={[10.15,5.35]}/>
    <meshBasicMaterial map={texture} toneMapped={false} side={THREE.DoubleSide}/>
  </mesh>;
}

function Auditorium({videoUrl,playing}:{videoUrl?:string|null;playing:boolean}) {
  return <group>
    <CinemaAsset videoUrl={videoUrl} playing={playing}/>
    <ContactShadows position={[0,-.06,0]} opacity={.32} scale={24} blur={2.5} far={8}/>
  </group>;
}

export default function FantasyWorld({
  interactive=true,
  occupiedSeats=[],
  seated=false,
  seatPosition,
  joystick={x:0,y:0},
  onPositionChange,
  videoUrl=null,
  playing=false,
  hallSlug="grand-hall",
  inHall=true
}:{
  interactive?:boolean;
  occupiedSeats?:string[];
  seated?:boolean;
  seatPosition?:[number,number];
  joystick?:{x:number;y:number};
  onPositionChange?:(p:{x:number;z:number})=>void;
  videoUrl?:string|null;
  playing?:boolean;
  hallSlug?:string;
  inHall?:boolean
}) {
  useEffect(()=>{onPositionChange?.({x:0,z:0})},[onPositionChange]);
  return <Canvas
    shadows
    dpr={[1,1.5]}
    camera={{position:[0,5.3,18.5],fov:44}}
    gl={{antialias:true,powerPreference:"high-performance"}}
    onCreated={({gl})=>{
      gl.toneMapping=THREE.ACESFilmicToneMapping;
      gl.toneMappingExposure=1.12;
    }}
  >
    <color attach="background" args={["#09090d"]}/>
    <fog attach="fog" args={["#09090d",24,48]}/>
    <ambientLight intensity={.48} color="#c6d0e7"/>
    <hemisphereLight args={["#dce6ff","#17121b",.7]}/>
    <directionalLight position={[-5,12,8]} intensity={1.35} color="#f4dfc1" castShadow shadow-mapSize={[1024,1024]}/>
    <spotLight position={[0,8,-7]} angle={.7} penumbra={.8} intensity={32} distance={28} color="#dce8ff"/>
    <Suspense fallback={null}>
      <Environment preset="night"/>
      <Auditorium videoUrl={videoUrl} playing={playing}/>
      <OrbitControls
        makeDefault
        enabled={interactive}
        enableDamping
        dampingFactor={.075}
        enablePan={false}
        minDistance={7}
        maxDistance={25}
        minPolarAngle={.72}
        maxPolarAngle={1.48}
        target={[0,2.8,-1.2]}
      />
    </Suspense>
  </Canvas>;
}

useGLTF.preload(CINEMA_MODEL_URL);
