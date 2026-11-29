"use client";

import { useEffect } from "react";

/** Fire-and-forget view ping, once per mount. Dedupe happens server-side. */
export default function ViewBeacon({ slug }: { slug: string }) {
  useEffect(() => {
    const t = setTimeout(() => {
      fetch(`/api/blog/${slug}/view`, { method: "POST", keepalive: true }).catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, [slug]);
  return null;
}
