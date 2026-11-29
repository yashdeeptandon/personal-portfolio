"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { recordPathname } from "@/lib/navigationHistory";

/** Feeds route changes to the smart back button's fallback detector. Renders nothing. */
export default function NavigationTracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname) recordPathname(pathname);
  }, [pathname]);
  return null;
}
