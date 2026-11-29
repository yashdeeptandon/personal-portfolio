"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";

/** Toggleable like with optimistic count. State lives in an HttpOnly cookie server-side. */
export default function LikeButton({ slug, initialLikes }: { slug: string; initialLikes: number }) {
  const [likes, setLikes] = useState(initialLikes);
  const [liked, setLiked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bump, setBump] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/blog/${slug}/like`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!cancelled && j?.data) {
          setLikes(j.data.likes);
          setLiked(Boolean(j.data.liked));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    const prev = { likes, liked };
    setLiked(!liked);
    setLikes((n) => (liked ? Math.max(0, n - 1) : n + 1));
    if (!liked) {
      setBump(true);
      setTimeout(() => setBump(false), 400);
    }
    try {
      const res = await fetch(`/api/blog/${slug}/like`, { method: "POST" });
      if (!res.ok) throw new Error("failed");
      const j = await res.json();
      setLikes(j.data.likes);
      setLiked(Boolean(j.data.liked));
    } catch {
      setLikes(prev.likes);
      setLiked(prev.liked);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={liked}
      aria-label={liked ? "Unlike this article" : "Like this article"}
      className={`group inline-flex min-h-11 items-center gap-2.5 border px-4 micro-cap transition-colors ${
        liked ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
      }`}
    >
      <Heart
        aria-hidden
        className={`size-3.5 transition-transform duration-300 ease-out-expo ${bump ? "scale-125" : ""} ${liked ? "fill-current" : ""}`}
      />
      <span className="tabular-nums">{likes}</span>
      <span className="hidden sm:inline">{likes === 1 ? "like" : "likes"}</span>
    </button>
  );
}
