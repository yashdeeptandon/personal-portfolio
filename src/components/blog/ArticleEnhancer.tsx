"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

/**
 * Progressive enhancement over the server-rendered article HTML:
 *  - code blocks get a language label + copy button
 *  - headings get a hover anchor that copies the deep link
 *  - figures open in a lightbox
 * Everything is attached to existing DOM, so the HTML stays cacheable.
 */
export default function ArticleEnhancer({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string; caption: string } | null>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const cleanups: Array<() => void> = [];

    // ── Code blocks ─────────────────────────────────────────────────────
    el.querySelectorAll<HTMLPreElement>("pre.hljs:not([data-enhanced])").forEach((pre) => {
      pre.dataset.enhanced = "true";
      const wrap = document.createElement("div");
      wrap.className = "code-block";
      const bar = document.createElement("div");
      bar.className = "code-block-bar";
      const lang = document.createElement("span");
      lang.textContent = pre.dataset.language && pre.dataset.language !== "plaintext" ? pre.dataset.language : "code";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "code-copy";
      btn.setAttribute("aria-label", "Copy code");
      btn.textContent = "Copy";
      const onClick = async () => {
        try {
          await navigator.clipboard.writeText(pre.querySelector("code")?.textContent ?? pre.textContent ?? "");
          btn.textContent = "Copied";
          setTimeout(() => (btn.textContent = "Copy"), 1600);
        } catch {
          btn.textContent = "Failed";
          setTimeout(() => (btn.textContent = "Copy"), 1600);
        }
      };
      btn.addEventListener("click", onClick);
      cleanups.push(() => btn.removeEventListener("click", onClick));
      bar.append(lang, btn);
      pre.parentNode?.insertBefore(wrap, pre);
      wrap.append(bar, pre);
    });

    // ── Heading anchors ─────────────────────────────────────────────────
    el.querySelectorAll<HTMLHeadingElement>("h2[id]:not([data-enhanced]), h3[id]:not([data-enhanced]), h4[id]:not([data-enhanced])").forEach((h) => {
      h.dataset.enhanced = "true";
      const a = document.createElement("a");
      a.href = `#${h.id}`;
      a.className = "heading-anchor";
      a.setAttribute("aria-label", `Copy link to "${h.textContent?.trim() ?? "section"}"`);
      a.textContent = "#";
      const onClick = async (e: MouseEvent) => {
        e.preventDefault();
        const url = `${location.origin}${location.pathname}#${h.id}`;
        history.replaceState(null, "", `#${h.id}`);
        try {
          await navigator.clipboard.writeText(url);
          a.textContent = "copied";
          setTimeout(() => (a.textContent = "#"), 1400);
        } catch {
          location.hash = h.id;
        }
      };
      a.addEventListener("click", onClick);
      cleanups.push(() => a.removeEventListener("click", onClick));
      h.appendChild(a);
    });

    // ── Lightbox ────────────────────────────────────────────────────────
    const onImgClick = (e: Event) => {
      const target = e.target as HTMLElement | null;
      const img = target?.closest("figure.blog-figure img") as HTMLImageElement | null;
      if (!img) return;
      e.preventDefault();
      const fig = img.closest("figure");
      setLightbox({
        src: img.currentSrc || img.src,
        alt: img.alt,
        caption: fig?.querySelector("figcaption")?.textContent ?? "",
      });
    };
    el.addEventListener("click", onImgClick);
    cleanups.push(() => el.removeEventListener("click", onImgClick));

    return () => cleanups.forEach((fn) => fn());
  }, []);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setLightbox(null);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [lightbox]);

  return (
    <div ref={root}>
      {children}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.alt || "Image"}
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-background/95 p-4 md:p-10"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="Close image"
            className="absolute top-4 right-4 flex size-11 items-center justify-center border border-border text-foreground transition-colors hover:border-foreground"
            autoFocus
          >
            <X aria-hidden className="size-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightbox.src}
            alt={lightbox.alt}
            className="max-h-[85vh] max-w-full border border-border object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          {lightbox.caption && <p className="mt-4 max-w-2xl text-center micro-cap text-muted-foreground">{lightbox.caption}</p>}
        </div>
      )}
    </div>
  );
}
