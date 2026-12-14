"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { poseAt, scrollProgress, viewWide } from "./scroll";

function Ball({ onReady }: { onReady: () => void }) {
  const mesh = useRef<THREE.Mesh>(null);
  const ready = useRef(false);
  const texture = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const map = loader.load("/volleyball-texture.png");
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }, []);
  useFrame(({ clock }) => {
    const pose = poseAt(scrollProgress.current, clock.elapsedTime, viewWide.current);
    if (!mesh.current) return;
    mesh.current.position.set(pose.x, pose.y, 0);
    mesh.current.scale.set(pose.sx, pose.sy, pose.sx);
    mesh.current.rotation.y = pose.spin;
    mesh.current.rotation.z = pose.spin * 0.15;
    if (!ready.current) {
      ready.current = true;
      onReady();
    }
  });
  return (
    <mesh ref={mesh}>
      <sphereGeometry args={[0.62, 48, 32]} />
      <meshStandardMaterial map={texture} roughness={0.38} metalness={0.04} />
    </mesh>
  );
}

function Court() {
  const lines = useMemo(() => {
    const y = 0.01;
    const w = 3.1;
    const d = 1.7;
    const points = [
      -w, y, -d, w, y, -d,
      w, y, -d, w, y, d,
      w, y, d, -w, y, d,
      -w, y, d, -w, y, -d,
      0, y, -d, 0, y, d,
    ];
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    return geometry;
  }, []);
  return (
    <lineSegments geometry={lines}>
      <lineBasicMaterial color="#f7f1e6" transparent opacity={0.55} />
    </lineSegments>
  );
}

function Dust() {
  const ref = useRef<THREE.Points>(null);
  const count = 48;
  const origin = useMemo(() => {
    const array = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      array[i * 3] = (Math.random() - 0.5) * 1.6;
      array[i * 3 + 1] = Math.random() * 0.2;
      array[i * 3 + 2] = (Math.random() - 0.5) * 1.2;
    }
    return array;
  }, []);
  useFrame(({ clock }) => {
    const pose = poseAt(scrollProgress.current, clock.elapsedTime, viewWide.current);
    const attr = ref.current?.geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (!attr) return;
    for (let i = 0; i < count; i++) {
      const lift = pose.dust * (0.15 + (i % 7) * 0.08);
      attr.setXYZ(i, pose.x + origin[i * 3] * (0.4 + pose.dust), origin[i * 3 + 1] + lift, origin[i * 3 + 2]);
    }
    attr.needsUpdate = true;
    if (ref.current) ref.current.visible = pose.dust > 0.05;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[origin, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#fffaf3" size={0.045} transparent opacity={0.85} sizeAttenuation depthWrite={false} />
    </points>
  );
}

export default function HeroCanvas({ onReady }: { onReady: () => void }) {
  return (
    <div className="canvas-layer" aria-hidden="true">
      <Canvas
        dpr={[1, 1.25]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        camera={{ position: [0, 1.7, 7.4], fov: 30 }}
        onCreated={({ gl, camera }) => {
          gl.setClearColor(0x000000, 0);
          camera.lookAt(0, 0.35, 0);
        }}
      >
        <ambientLight intensity={0.75} />
        <directionalLight position={[4, 6, 3]} intensity={1.55} />
        <directionalLight position={[-3, 2, -2]} intensity={0.35} color="#ffd2a8" />
        <Ball onReady={onReady} />
        <Court />
        <Dust />
      </Canvas>
    </div>
  );
}
