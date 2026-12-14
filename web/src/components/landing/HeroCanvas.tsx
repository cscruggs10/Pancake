"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { scrollProgress, viewWide } from "./scroll";

function useToon() {
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 4;
    canvas.height = 1;
    const g = canvas.getContext("2d");
    if (!g) return null;
    g.fillStyle = "#8d8d8d";
    g.fillRect(0, 0, 1, 1);
    g.fillStyle = "#c8c8c8";
    g.fillRect(1, 0, 1, 1);
    g.fillStyle = "#f2f2f2";
    g.fillRect(2, 0, 1, 1);
    g.fillStyle = "#ffffff";
    g.fillRect(3, 0, 1, 1);
    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.colorSpace = THREE.NoColorSpace;
    return texture;
  }, []);
}

function Clay({ color, map }: { color?: string; map?: THREE.Texture }) {
  const gradient = useToon();
  return <meshToonMaterial color={color} map={map} gradientMap={gradient} />;
}

function Eye({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <group position={[x, y, z]}>
      <mesh>
        <sphereGeometry args={[0.075, 16, 12]} />
        <meshBasicMaterial color="#1c1c1c" />
      </mesh>
      <mesh position={[0.03, 0.03, 0.05]}>
        <sphereGeometry args={[0.028, 10, 8]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

function PancakeBuddy() {
  const ref = useRef<THREE.Group>(null);
  const arm = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const p = scrollProgress.current;
    const hop = Math.sin(t * 2.2) * 0.04 + Math.sin(p * Math.PI) * 0.35;
    if (ref.current) {
      ref.current.position.y = (viewWide.current ? 0.15 : -0.05) + hop;
      ref.current.rotation.z = Math.sin(t * 1.4) * 0.06;
    }
    if (arm.current) arm.current.rotation.z = -0.5 + Math.sin(t * 1.6) * 0.18 + p * 0.4;
  });
  return (
    <group ref={ref} position={[viewWide.current ? 0.15 : 0.05, viewWide.current ? 0.15 : -0.05, 0.6]} scale={viewWide.current ? 1.15 : 0.78}>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.62, 0.68, 0.16, 40]} />
        <Clay color="#e39b16" />
      </mesh>
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.56, 0.6, 0.15, 40]} />
        <Clay color="#f0b429" />
      </mesh>
      <mesh position={[0, 0.39, 0]}>
        <cylinderGeometry args={[0.5, 0.54, 0.14, 40]} />
        <Clay color="#f6c94a" />
      </mesh>
      <mesh position={[0.02, 0.52, 0]} rotation={[0.1, 0.4, 0.08]}>
        <boxGeometry args={[0.26, 0.1, 0.2]} />
        <Clay color="#fff4c8" />
      </mesh>
      <mesh position={[0.42, 0.22, 0.12]} rotation={[0.4, 0, 0.5]}>
        <capsuleGeometry args={[0.045, 0.28, 4, 8]} />
        <Clay color="#c47b1c" />
      </mesh>
      <Eye x={-0.12} y={0.4} z={0.46} />
      <Eye x={0.14} y={0.4} z={0.46} />
      <mesh position={[0.01, 0.3, 0.5]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[0.08, 0.016, 8, 18, Math.PI]} />
        <meshBasicMaterial color="#1c1c1c" />
      </mesh>
      <mesh position={[-0.22, 0.32, 0.42]}><sphereGeometry args={[0.045, 12, 10]} /><meshBasicMaterial color="#ffb4a2" transparent opacity={0.85} /></mesh>
      <mesh position={[0.24, 0.32, 0.42]}><sphereGeometry args={[0.045, 12, 10]} /><meshBasicMaterial color="#ffb4a2" transparent opacity={0.85} /></mesh>
      <mesh position={[0.48, 0.32, 0.1]} rotation={[0, 0, 0.8]}>
        <capsuleGeometry args={[0.06, 0.18, 4, 8]} />
        <Clay color="#f0b429" />
      </mesh>
      <group ref={arm} position={[-0.45, 0.15, 0.2]}>
        <mesh position={[-0.55, -0.15, 0.35]} rotation={[0.2, 0.2, 0.9]}>
          <capsuleGeometry args={[0.16, 0.9, 6, 12]} />
          <Clay color="#ff6a3d" />
        </mesh>
        <mesh position={[-1.15, -0.55, 0.7]}>
          <sphereGeometry args={[0.22, 20, 16]} />
          <Clay color="#ff7d52" />
        </mesh>
        {[-0.18, 0, 0.18].map((x) => (
          <mesh key={x} position={[-1.28 + x, -0.42, 0.92]} rotation={[1.2, 0, 0]}>
            <capsuleGeometry args={[0.055, 0.16, 4, 8]} />
            <Clay color="#ff7d52" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Girl() {
  const ref = useRef<THREE.Group>(null);
  const ball = useRef<THREE.Mesh>(null);
  const jersey = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const g = canvas.getContext("2d");
    if (!g) return null;
    g.fillStyle = "#f7f4ee";
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#1c1c1c";
    g.font = "900 150px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("9", 128, 140);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);
  const volley = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const g = canvas.getContext("2d");
    if (!g) return null;
    g.fillStyle = "#f4f1ea";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#2f5bff";
    g.lineWidth = 14;
    g.beginPath();
    g.arc(40, 128, 150, -0.6, 0.8);
    g.stroke();
    g.strokeStyle = "#f0b429";
    g.beginPath();
    g.arc(220, 90, 140, 2, 4);
    g.stroke();
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const p = scrollProgress.current;
    if (ref.current) ref.current.rotation.z = Math.sin(t * 1.3) * 0.04;
    if (ball.current) {
      ball.current.position.y = 1.05 + Math.sin(t * 2.4 + p * 6) * (0.08 + p * 0.25);
      ball.current.rotation.y = t * 0.8;
    }
  });
  return (
    <group ref={ref} position={[viewWide.current ? 2.35 : 1.05, viewWide.current ? -0.85 : -0.55, 0]} scale={viewWide.current ? 1 : 0.62}>
      <mesh position={[-0.12, 0.22, 0]}><capsuleGeometry args={[0.07, 0.22, 4, 8]} /><Clay color="#f3c2a4" /></mesh>
      <mesh position={[0.12, 0.22, 0]}><capsuleGeometry args={[0.07, 0.22, 4, 8]} /><Clay color="#f3c2a4" /></mesh>
      <mesh position={[-0.12, 0.05, 0.05]}><boxGeometry args={[0.14, 0.07, 0.22]} /><Clay color="#ffffff" /></mesh>
      <mesh position={[0.12, 0.05, 0.05]}><boxGeometry args={[0.14, 0.07, 0.22]} /><Clay color="#ff8f6b" /></mesh>
      <mesh position={[-0.12, 0.4, 0.06]}><sphereGeometry args={[0.08, 14, 10]} /><Clay color="#fffdf8" /></mesh>
      <mesh position={[0.12, 0.4, 0.06]}><sphereGeometry args={[0.08, 14, 10]} /><Clay color="#fffdf8" /></mesh>
      <mesh position={[0, 0.55, 0]}><boxGeometry args={[0.38, 0.18, 0.22]} /><Clay color="#3d6bff" /></mesh>
      <mesh position={[0, 0.78, 0]}>
        <boxGeometry args={[0.4, 0.32, 0.2]} />
        <Clay map={jersey ?? undefined} color="#f7f4ee" />
      </mesh>
      <mesh position={[0, 1.12, 0]}><sphereGeometry args={[0.24, 28, 20]} /><Clay color="#f6c7a8" /></mesh>
      <mesh position={[0, 1.26, -0.04]} scale={[1.05, 0.72, 0.95]}><sphereGeometry args={[0.25, 24, 16]} /><Clay color="#f6d35a" /></mesh>
      <mesh position={[0.2, 1.02, -0.12]}><sphereGeometry args={[0.12, 16, 12]} /><Clay color="#f0c43a" /></mesh>
      <Eye x={-0.08} y={1.16} z={0.2} />
      <Eye x={0.09} y={1.16} z={0.2} />
      <mesh position={[0.01, 1.02, 0.22]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[0.055, 0.014, 8, 14, Math.PI]} />
        <meshBasicMaterial color="#1c1c1c" />
      </mesh>
      <mesh position={[0.28, 0.9, 0.08]} rotation={[0, 0, -0.7]}>
        <capsuleGeometry args={[0.05, 0.2, 4, 8]} />
        <Clay color="#f3c2a4" />
      </mesh>
      <mesh ref={ball} position={[0.46, 1.05, 0.16]}>
        <sphereGeometry args={[0.16, 24, 18]} />
        <Clay map={volley ?? undefined} color="#f4f1ea" />
      </mesh>
    </group>
  );
}

function AccentBall({ position, phase }: { position: [number, number, number]; phase: number }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime + phase;
    ref.current.position.y = position[1] + Math.abs(Math.sin(t * 1.8)) * (0.25 + scrollProgress.current * 0.4);
    ref.current.rotation.x = t;
    ref.current.rotation.y = t * 0.6;
  });
  return (
    <mesh ref={ref} position={position}>
      <sphereGeometry args={[0.22, 24, 18]} />
      <Clay color="#f7f4ee" />
    </mesh>
  );
}

function Cast({ onReady }: { onReady: () => void }) {
  const told = useRef(false);
  useFrame(() => {
    if (!told.current) {
      told.current = true;
      onReady();
    }
  });
  return (
    <>
      <hemisphereLight args={["#fff7ea", "#f3d7c4", 1.15]} />
      <directionalLight position={[3, 6, 4]} intensity={1.4} />
      <directionalLight position={[-4, 2, 2]} intensity={0.45} color="#ffd0c2" />
      <PancakeBuddy />
      <Girl />
      <AccentBall position={[-1.6, 1.5, -0.4]} phase={0.2} />
      <AccentBall position={[1.15, 1.7, -0.6]} phase={1.1} />
    </>
  );
}

export default function HeroCanvas({ onReady, detail }: { onReady: () => void; detail: "high" | "low" }) {
  return (
    <div className="home-canvas" aria-hidden="true">
      <Canvas
        dpr={detail === "high" ? [1, 1.5] : [1, 1.2]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        camera={{ position: [0, 0.15, detail === "high" ? 6.6 : 8.2], fov: detail === "high" ? 32 : 36 }}
        onCreated={({ gl, camera }) => {
          gl.setClearColor(0x000000, 0);
          camera.lookAt(0, 0.05, 0);
        }}
      >
        <Cast onReady={onReady} />
      </Canvas>
    </div>
  );
}
