"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Float, Stars, Sparkles, Environment } from "@react-three/drei";
import { Suspense, useEffect, useRef } from "react";
import * as THREE from "three";

function Chair({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return <group position={position} rotation={[0, rotation, 0]}>
    <mesh position={[0, .48, 0]}><boxGeometry args={[.68, .18, .72]}/><meshStandardMaterial color="#8f344e" roughness={.72}/></mesh>
    <mesh position={[0, .91, -.27]}><boxGeometry args={[.68, .9, .18]}/><meshStandardMaterial color="#68263d" roughness={.7}/></mesh>
    <mesh position={[0, .58, .02]}><boxGeometry args={[.56, .08, .58]}/><meshStandardMaterial color="#bd6a72" roughness={.65}/></mesh>
    {[-.25, .25].map(x => <mesh key={x} position={[x, .24, .03]}><cylinderGeometry args={[.035, .045, .48, 8]}/><meshStandardMaterial color="#c6a365" metalness={.7} roughness={.3}/></mesh>)}
  </group>;
}

function Hall() {
  const seatRows = Array.from({ length: 5 }, (_, row) => Array.from({ length: 8 }, (_, col) => ({ row, col }))).flat();
  return <group>
    <mesh position={[0, -.12, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[18, 19]}/><meshStandardMaterial color="#18243b" roughness={.82}/></mesh>
    <mesh position={[0, 5.2, -1]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[17, 18]}/><meshStandardMaterial color="#101a2d" roughness={1}/></mesh>
    {[-1, 1].map(side => <group key={side} position={[side * 7.1, 0, -1]}>
      <mesh position={[0, 2.5, 0]}><boxGeometry args={[.35, 5.2, 15]}/><meshStandardMaterial color="#243653" roughness={.8}/></mesh>
      {Array.from({ length: 5 }, (_, i) => <group key={i} position={[0, 0, -6 + i * 2.8]}>
        <mesh position={[0, 2.45, 0]}><boxGeometry args={[.52, 4.9, .52]}/><meshStandardMaterial color="#b9935a" metalness={.62} roughness={.35}/></mesh>
        <mesh position={[-side * .35, 3.8, 0]}><sphereGeometry args={[.19, 16, 16]}/><meshStandardMaterial color="#f0d39a" emissive="#d89e4e" emissiveIntensity={1.5}/></mesh>
      </group>)}
    </group>)}
    {[-1, 1].map(side => <group key={side} position={[side * 4.1, 0, 1.8]}>
      {seatRows.map(({ row, col }) => <Chair key={row + "-" + col} position={[side * (col * .82), 0, -row * 1.28]}/>)}
    </group>)}
    <mesh position={[0, .02, -6.1]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[7.2, 2.4]}/><meshStandardMaterial color="#6e354d" roughness={.7}/></mesh>
    <group position={[0, 2.6, -7.2]}>
      <mesh><boxGeometry args={[8.4, 5.2, .28]}/><meshStandardMaterial color="#bd985d" metalness={.75} roughness={.28}/></mesh>
      <mesh position={[0, 0, .18]}><boxGeometry args={[7.95, 4.75, .08]}/><meshStandardMaterial color="#10192a" metalness={.35} roughness={.25} emissive="#182b4b" emissiveIntensity={.5}/></mesh>
      <mesh position={[0, 0, .24]}><planeGeometry args={[7.65, 4.45]}/><meshBasicMaterial color="#243c62"/></mesh>
      <mesh position={[0, 0, .27]}><torusGeometry args={[2.05, .035, 12, 100]}/><meshStandardMaterial color="#e8c77f" metalness={.8} emissive="#b98543" emissiveIntensity={.6}/></mesh>
      <mesh position={[0, 0, .29]}><circleGeometry args={[1.95, 64]}/><meshBasicMaterial color="#526d99" transparent opacity={.28}/></mesh>
    </group>
    <mesh position={[0, .25, -6.65]}><boxGeometry args={[9.4, .45, .8]}/><meshStandardMaterial color="#7c354b" roughness={.5}/></mesh>
    {[-4.7, 4.7].map(x => <group key={x} position={[x, 2.4, -5.8]}>
      <mesh><cylinderGeometry args={[.12, .18, 4.8, 16]}/><meshStandardMaterial color="#d2ad6c" metalness={.72}/></mesh>
      <pointLight position={[0, 1.8, .4]} intensity={10} color="#f2c77f" distance={7}/>
    </group>)}
    {[-5.4, 5.4].map(x => <mesh key={x} position={[x, 4.9, -1]} rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[1.2, .1, 16, 48, Math.PI]}/><meshStandardMaterial color="#c29a5e" metalness={.75}/></mesh>)}
  </group>;
}

function Player({ interactive, visible }: { interactive: boolean; visible: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const keys = useRef<Record<string, boolean>>({});
  const { camera } = useThree();
  useEffect(() => {
    const down = (e: KeyboardEvent) => { const k = e.key.toLowerCase(); if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) keys.current[k] = true; };
    const up = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = false; };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);
  useEffect(() => { if (!interactive) { camera.position.set(0, 3.1, 10.8); camera.lookAt(0, 1.3, -1.5); } }, [interactive, camera]);
  useFrame((_, delta) => {
    if (!ref.current) return;
    if (interactive) {
      const k = keys.current;
      const x = Number(!!(k.d || k.arrowright)) - Number(!!(k.a || k.arrowleft));
      const z = Number(!!(k.s || k.arrowdown)) - Number(!!(k.w || k.arrowup));
      const dir = new THREE.Vector3(x, 0, z);
      if (dir.lengthSq() > 0) { dir.normalize(); ref.current.position.addScaledVector(dir, delta * 3.1); ref.current.position.x = THREE.MathUtils.clamp(ref.current.position.x, -5.5, 5.5); ref.current.position.z = THREE.MathUtils.clamp(ref.current.position.z, -3.2, 7); }
      const p = ref.current.position;
      camera.position.lerp(new THREE.Vector3(p.x, p.y + 2.6, p.z + 7.5), Math.min(1, delta * 2.5));
      camera.lookAt(p.x, 1.1, p.z - 2.8);
    }
  });
  return <group ref={ref} visible={visible} position={[0, -.45, 5.5]}>
    <mesh position={[0, .95, 0]}><capsuleGeometry args={[.34, .72, 6, 12]}/><meshStandardMaterial color="#d8b979" metalness={.2} roughness={.45}/></mesh>
    <mesh position={[0, 1.68, 0]}><sphereGeometry args={[.28, 24, 24]}/><meshStandardMaterial color="#f0d7b1" roughness={.8}/></mesh>
    <mesh position={[0, .95, .27]}><boxGeometry args={[.42, .65, .08]}/><meshStandardMaterial color="#526a91" roughness={.7}/></mesh>
    {[-.16, .16].map(x => <mesh key={x} position={[x, .22, 0]}><cylinderGeometry args={[.09, .11, .4, 12]}/><meshStandardMaterial color="#263653"/></mesh>)}
  </group>;
}

export default function FantasyWorld({ interactive = false, showAvatar = true }: { interactive?: boolean; showAvatar?: boolean }) {
  return <Canvas camera={{ position: [0, 3.1, 10.8], fov: 48 }} dpr={[1, 1.5]}>
    <color attach="background" args={["#111a2c"]}/><fog attach="fog" args={["#111a2c", 11, 27]}/>
    <ambientLight intensity={.9}/><pointLight position={[0, 6, 0]} intensity={42} color="#f0ce8b"/><pointLight position={[-6, 3, -3]} intensity={18} color="#7899d7"/><pointLight position={[6, 3, -3]} intensity={18} color="#d98b91"/>
    <Suspense fallback={null}><Environment preset="night"/><Stars radius={60} depth={35} count={850} factor={3} fade/><Sparkles count={120} scale={[15, 8, 18]} size={2} speed={.35} color="#e8ce92"/><Float speed={.45} rotationIntensity={.015} floatIntensity={.05}><Hall/></Float><Player interactive={interactive} visible={showAvatar}/></Suspense>
  </Canvas>;
}
