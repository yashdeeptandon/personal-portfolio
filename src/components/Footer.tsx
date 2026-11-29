"use client";

import Link from "next/link";
import { ArrowUp } from "lucide-react";
import { NAV_ANCHORS, NAV_ROUTES } from "@/components/Navigation";

/** Public social profiles — single source for Hero, Contact and Footer. */
export const SOCIAL_LINKS = [
  { name: "GitHub", url: "https://github.com/yashdeeptandon" },
  { name: "LinkedIn", url: "https://linkedin.com/in/yashdeep-tandon" },
  { name: "Twitter", url: "https://twitter.com/YDT007" },
  { name: "Instagram", url: "https://instagram.com/yashdeep_tandon" },
] as const;

const linkCls =
  "caption text-muted-foreground transition-colors duration-200 hover:text-foreground focus-visible:text-foreground";

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-5 micro-cap text-ink-mute">{title}</h2>
      <ul className="flex flex-col gap-3">{children}</ul>
    </div>
  );
}

export default function Footer() {
  const year = new Date().getFullYear();

  const toTop = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <footer className="border-t border-border bg-background">
      <div className="container-x pt-20 pb-10 md:pt-28">
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-4">
          <Column title="Navigate">
            {NAV_ANCHORS.map((a) => (
              <li key={a.id}>
                <Link href={`/#${a.id}`} className={linkCls}>
                  {a.label}
                </Link>
              </li>
            ))}
          </Column>
          <Column title="Telemetry">
            {NAV_ROUTES.filter((r) => r.href !== "/blog").map((r) => (
              <li key={r.href}>
                <Link href={r.href} className={linkCls}>
                  {r.label}
                </Link>
              </li>
            ))}
          </Column>
          <Column title="Writing">
            <li>
              <Link href="/blog" className={linkCls}>
                Blog
              </Link>
            </li>
            <li>
              <Link href="/newsletter" className={linkCls}>
                Newsletter
              </Link>
            </li>
            <li>
              <a href="/blog/feed.xml" className={linkCls}>
                RSS
              </a>
            </li>
          </Column>
          <Column title="Social">
            {SOCIAL_LINKS.map((s) => (
              <li key={s.name}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className={linkCls}>
                  {s.name} <span aria-hidden>↗</span>
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </Column>
        </div>

        <p
          aria-hidden
          className="mt-20 border-t border-border pt-10 display-xxl break-words text-foreground select-none md:mt-28"
        >
          Yashdeep Tandon
        </p>

        <div className="mt-10 flex flex-col gap-6 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="micro-cap text-muted-foreground">
            © {year} Yashdeep Tandon. All rights reserved.
          </p>
          <button
            type="button"
            onClick={toTop}
            className="group inline-flex min-h-11 items-center gap-3 self-start micro-cap text-muted-foreground transition-colors hover:text-foreground sm:self-auto"
          >
            Back to top
            <span className="inline-flex size-9 items-center justify-center border border-border transition-colors group-hover:border-foreground">
              <ArrowUp className="size-3.5" aria-hidden />
            </span>
          </button>
        </div>
      </div>
    </footer>
  );
}
