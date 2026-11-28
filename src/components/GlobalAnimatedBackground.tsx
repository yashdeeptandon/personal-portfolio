"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import FloatingGeometry from "./three/FloatingGeometry";
import ParticleField from "./three/ParticleField";
import { useTheme } from "./ThemeProvider";

/** Subtle mouse parallax — camera eases toward the pointer. */
function MouseCamera() {
  const { camera } = useThree();
  const mouse = useRef({ x: 0, y: 0 });
  const lerped = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      mouse.current.x = (e.clientX / window.innerWidth - 0.5) * 0.8;
      mouse.current.y = -(e.clientY / window.innerHeight - 0.5) * 0.5;
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  useFrame(() => {
    lerped.current.x += (mouse.current.x - lerped.current.x) * 0.03;
    lerped.current.y += (mouse.current.y - lerped.current.y) * 0.03;
    camera.position.x = lerped.current.x;
    camera.position.y = lerped.current.y;
    camera.lookAt(0, 0, 0);
  });

  return null;
}

/**
 * Monochrome starfield + wireframe geometry, rendered behind the hero only.
 * Pauses rendering when scrolled out of view; skipped entirely under
 * prefers-reduced-motion.
 */
export default function HeroScene() {
  const { theme } = useTheme();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    // Skip the scene on devices without WebGL instead of throwing.
    try {
      const c = document.createElement("canvas");
      if (!(c.getContext("webgl2") || c.getContext("webgl"))) setSupported(false);
    } catch {
      setSupported(false);
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      threshold: 0,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  if (reduced || !supported) return null;

  const ink = theme === "dark" ? "#ffffff" : "#000000";

  return (
    <div ref={wrapRef} className="absolute inset-0 pointer-events-none" aria-hidden="true">
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 6], fov: 60 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        style={{ background: "transparent" }}
        frameloop={visible ? "always" : "never"}
        performance={{ min: 0.5 }}
      >
        <Suspense fallback={null}>
          <MouseCamera />
          <FloatingGeometry color={ink} />
          <ParticleField color={ink} />
        </Suspense>
      </Canvas>
    </div>
  );
}
