"use client";

import { useEffect, useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";

const XIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
    <path d="M18.244 2H21.5l-7.5 8.57L22.5 22h-6.9l-5.4-7.06L4 22H.744l8.02-9.17L.5 2h7.08l4.88 6.45L18.244 2Zm-1.21 18h1.8L7.03 3.9H5.1L17.034 20Z" />
  </svg>
);
const LinkedInIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
    <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05a3.74 3.74 0 0 1 3.37-1.85c3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
  </svg>
);

/**
 * Share actions: copy link (with inline confirmation), native share where
 * available, X and LinkedIn. `url` is the canonical absolute URL.
 */
export default function ShareBar({
  url,
  title,
  layout = "row",
}: {
  url: string;
  title: string;
  layout?: "row" | "column";
}) {
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this link", url);
    }
  };

  const share = async () => {
    try {
      await navigator.share({ title, url });
    } catch {
      /* user cancelled */
    }
  };

  const enc = encodeURIComponent;
  const item =
    "inline-flex min-h-11 items-center gap-2.5 border border-border px-3 micro-cap text-muted-foreground transition-colors hover:border-foreground hover:text-foreground focus-visible:border-foreground";

  return (
    <div className={layout === "column" ? "flex flex-col gap-2" : "flex flex-wrap gap-2"} aria-label="Share this article">
      <button type="button" onClick={copy} className={item} aria-live="polite">
        {copied ? <Check aria-hidden className="size-3.5" /> : <Link2 aria-hidden className="size-3.5" />}
        {copied ? "Link copied" : "Copy link"}
      </button>
      {canShare && (
        <button type="button" onClick={share} className={item}>
          <Share2 aria-hidden className="size-3.5" /> Share
        </button>
      )}
      <a
        href={`https://twitter.com/intent/tweet?text=${enc(title)}&url=${enc(url)}`}
        target="_blank"
        rel="noopener noreferrer"
        className={item}
      >
        <XIcon className="size-3.5" /> Post on X
      </a>
      <a
        href={`https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`}
        target="_blank"
        rel="noopener noreferrer"
        className={item}
      >
        <LinkedInIcon className="size-3.5" /> LinkedIn
      </a>
    </div>
  );
}
