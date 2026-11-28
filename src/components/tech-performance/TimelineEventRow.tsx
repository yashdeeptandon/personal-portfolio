"use client";

import { ArrowUpRight } from "lucide-react";
import { timeAgo } from "@/lib/tech-performance/timeAgo";
import type { TimelineEvent } from "@/types/techPerformance";

/**
 * Providers are marked by node shape (filled / hollow / dashed …) instead of
 * colour, with the provider name always spelled out next to it.
 */
const PROVIDER_MARK: Record<string, string> = {
  github: "bg-foreground border-foreground",
  wakatime: "bg-transparent border-foreground",
  blog: "bg-muted-foreground border-muted-foreground",
  projects: "bg-transparent border-foreground border-dashed",
  manual: "bg-foreground border-foreground rotate-45",
};

const PROVIDER_LABEL: Record<string, string> = {
  github: "GitHub",
  wakatime: "WakaTime",
  blog: "Blog",
  projects: "Projects",
  manual: "Milestone",
};

const TYPE_LABEL: Record<string, string> = {
  commit: "Commit",
  pull_request: "Pull request",
  issue: "Issue",
  release: "Release",
  coding_session: "Coding session",
  post_published: "Blog post",
  milestone: "Milestone",
  achievement: "Achievement",
};

export default function TimelineEventRow({ event }: { event: TimelineEvent }) {
  const mark = PROVIDER_MARK[event.provider] ?? "bg-transparent border-muted-foreground";
  const providerLabel = PROVIDER_LABEL[event.provider] ?? event.provider;
  const typeLabel = TYPE_LABEL[event.type] ?? event.type;

  const content = (
    <div className="flex gap-4 py-3">
      <div className="flex shrink-0 flex-col items-center pt-1.5">
        <span aria-hidden className={`block size-2 border ${mark}`} />
        <span aria-hidden className="mt-1 w-px flex-1 bg-border" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-foreground">{event.title}</p>
        <p className="micro-cap mt-1 text-muted-foreground">
          <span className="text-foreground">{providerLabel}</span> · {typeLabel} ·{" "}
          <time dateTime={event.timestamp}>{timeAgo(event.timestamp)}</time>
        </p>
      </div>
      {event.url && (
        <ArrowUpRight
          aria-hidden
          className="mt-1 size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground"
        />
      )}
    </div>
  );

  return (
    <li className="border-b border-border">
      {event.url ? (
        <a
          href={event.url}
          target="_blank"
          rel="noopener noreferrer"
          className="group -mx-2 block px-2 transition-colors hover:bg-surface"
        >
          {content}
        </a>
      ) : (
        content
      )}
    </li>
  );
}
