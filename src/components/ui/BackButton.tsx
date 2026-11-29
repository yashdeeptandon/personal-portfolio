"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { Crumb } from "@/lib/breadcrumbs";
import { labelForPath } from "@/lib/breadcrumbs";
import { getBackTarget } from "@/lib/navigationHistory";
import { cn } from "@/lib/utils";

interface Props {
  /** Where to go when there is no in-site history (direct visit, new tab). */
  fallback: Crumb;
  className?: string;
}

/**
 * Smart back: returns to the previous page via history when the user came
 * from inside the site (keeps scroll position, filters, search), otherwise
 * navigates to the logical parent. It is a real link to the parent, so it
 * works without JS and cmd/middle-click opens the parent in a new tab.
 */
export default function BackButton({ fallback, className }: Props) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  // SSR and first client render agree on the parent; refined after mount.
  const [destination, setDestination] = useState<string | null>(fallback.label);

  useEffect(() => {
    const target = getBackTarget(pathname);
    if (!target.canGoBack) setDestination(fallback.label);
    else setDestination(target.pathname ? labelForPath(target.pathname) : null);
  }, [pathname, fallback.label]);

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!getBackTarget(pathname).canGoBack) return; // let the link go to the parent
    e.preventDefault();
    router.back();
  };

  return (
    <Link
      href={fallback.href}
      onClick={onClick}
      // Explicit name: whitespace between nested inline spans isn't reliably
      // kept by every accessible-name implementation. Starts with the visible
      // "Back" so voice-control users can still target it.
      aria-label={destination ? `Back to ${destination}` : "Back"}
      className={cn(
        "group inline-flex min-h-11 items-center gap-2 micro-cap text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground",
        className
      )}
    >
      <ArrowLeft
        aria-hidden
        className="size-3.5 transition-transform duration-300 group-hover:-translate-x-1 group-focus-visible:-translate-x-1 motion-reduce:transition-none"
      />
      <span aria-hidden>
        Back
        {destination && <span className="hidden sm:inline"> to {destination}</span>}
      </span>
    </Link>
  );
}
