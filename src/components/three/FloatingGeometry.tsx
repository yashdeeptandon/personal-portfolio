"use client";

import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Float } from "@react-three/drei";
import * as THREE from "three";

/**
 * Wireframe "technical" geometry — a slow orbital ring system and a polyhedron,
 * drawn in a single ink colour. Placed to the right so the hero type column
 * on the left stays clean.
 */
export default function FloatingGeometry({ color = "#ffffff" }: { color?: string }) {
  const { size } = useThree();
  const isMobile = size.width < 768;

  const coreRef = useRef<THREE.Mesh>(null);
  const ringA = useRef<THREE.Mesh>(null);
  const ringB = useRef<THREE.Mesh>(null);
  const ringC = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    if (coreRef.current) {
      coreRef.current.rotation.y += delta * 0.08;
      coreRef.current.rotation.x += delta * 0.03;
    }
    if (ringA.current) ringA.current.rotation.z += delta * 0.05;
    if (ringB.current) ringB.current.rotation.z -= delta * 0.035;
    if (ringC.current) ringC.current.rotation.z += delta * 0.02;
  });

  const x = isMobile ? 1.5 : 2.9;
  const y = isMobile ? 2.6 : 0.1;
  const s = isMobile ? 0.5 : 1;

  return (
    <group position={[x, y, -1.5]} scale={s}>
      <Float speed={1} rotationIntensity={0.15} floatIntensity={0.35}>
        <mesh ref={coreRef}>
          <icosahedronGeometry args={[1.05, 1]} />
          <meshBasicMaterial color={color} wireframe transparent opacity={0.45} />
        </mesh>
      </Float>

      <group rotation={[Math.PI / 2.35, 0.2, 0]}>
        <mesh ref={ringA}>
          <torusGeometry args={[1.9, 0.004, 4, 160]} />
          <meshBasicMaterial color={color} transparent opacity={0.5} />
        </mesh>
        <mesh ref={ringB} rotation={[0, 0, 0]}>
          <torusGeometry args={[2.55, 0.003, 4, 180, Math.PI * 1.6]} />
          <meshBasicMaterial color={color} transparent opacity={0.3} />
        </mesh>
        <mesh ref={ringC}>
          <torusGeometry args={[3.3, 0.003, 4, 200, Math.PI * 0.9]} />
          <meshBasicMaterial color={color} transparent opacity={0.22} />
        </mesh>
      </group>
    </group>
  );
}
