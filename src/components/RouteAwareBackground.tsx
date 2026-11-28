"use client";

import dynamic from "next/dynamic";

/**
 * Lazily loads the monochrome 3D hero scene (client only).
 * Mounted inside the Hero section — not globally.
 */
const HeroScene = dynamic(() => import("./GlobalAnimatedBackground"), { ssr: false });

export default function HeroBackground() {
  return <HeroScene />;
}
