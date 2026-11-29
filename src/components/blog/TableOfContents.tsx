"use client";

import { useEffect, useState } from "react";
import type { TocItem } from "@/types/blog";

/**
 * Scroll-spied table of contents. Active heading gets a solid left rule.
 * Renders nothing when the article has fewer than two headings.
 */
export default function TableOfContents({ toc, compact = false }: { toc: TocItem[]; compact?: boolean }) {
  const [active, setActive] = useState<string>(toc[0]?.id ?? "");

  useEffect(() => {
    if (toc.length === 0) return;
    const headings = toc.map((t) => document.getElementById(t.id)).filter((el): el is HTMLElement => el !== null);
    if (headings.length === 0) return;

    const visible = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.set(e.target.id, e.boundingClientRect.top);
          else visible.delete(e.target.id);
        }
        if (visible.size > 0) {
          const top = [...visible.entries()].sort((a, b) => a[1] - b[1])[0][0];
          setActive(top);
        } else {
          // Nothing in band: pick the last heading above the fold.
          const above = headings.filter((h) => h.getBoundingClientRect().top < 120);
          if (above.length) setActive(above[above.length - 1].id);
        }
      },
      { rootMargin: "-96px 0px -60% 0px", threshold: [0, 1] }
    );
    headings.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [toc]);

  if (toc.length < 2) return null;

  return (
    <nav aria-label="Table of contents" className={compact ? "" : "text-sm"}>
      {!compact && <p className="mb-4 micro-cap text-muted-foreground">On this page</p>}
      <ol className="border-l border-border">
        {toc.map((item) => {
          const isActive = item.id === active;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={isActive ? "location" : undefined}
                className={`relative -ml-px block border-l py-1.5 pr-2 leading-snug transition-colors duration-200 ${
                  item.level === 2 ? "pl-4" : item.level === 3 ? "pl-7" : "pl-10 text-[0.8125rem]"
                } ${isActive ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
              >
                {item.text}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
