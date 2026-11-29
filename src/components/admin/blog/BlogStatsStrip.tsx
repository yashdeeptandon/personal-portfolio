"use client";

import Link from "next/link";
import type { BlogStats } from "@/types/blog";
import { Skeleton } from "@/components/ui/Skeleton";
import { timeAgo } from "@/lib/blog/format";
import Badge from "@/components/ui/Badge";
import { STATUS_BADGE, STATUS_LABEL } from "./status";

function Cell({ label, value, href }: { label: string; value: number | null; href?: string }) {
  const body = (
    <>
      <span className="micro-cap text-muted-foreground">{label}</span>
      <span className="metric text-3xl text-foreground md:text-4xl">
        {value === null ? <Skeleton className="inline-block h-8 w-12" /> : value.toLocaleString()}
      </span>
    </>
  );
  const cls = "flex flex-col gap-3 bg-background p-4 transition-colors duration-300 md:p-5";
  return href ? (
    <Link href={href} className={`${cls} hover:bg-surface`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export default function BlogStatsStrip({ stats }: { stats: BlogStats | null }) {
  return (
    <div className="grid grid-cols-1 gap-px lg:grid-cols-[2fr_1fr]">
      <div className="hairline-grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        <Cell label="Total" value={stats?.total ?? null} href="/admin/blog" />
        <Cell label="Published" value={stats?.published ?? null} href="/admin/blog?status=published" />
        <Cell label="Drafts" value={stats?.drafts ?? null} href="/admin/blog?status=draft" />
        <Cell label="Scheduled" value={stats?.scheduled ?? null} href="/admin/blog?status=scheduled" />
        <Cell label="Views" value={stats?.totalViews ?? null} />
      </div>
      <div className="border border-border lg:border-l-0">
        <p className="border-b border-border px-4 py-3 micro-cap text-muted-foreground">Recently updated</p>
        {stats === null ? (
          <ul className="divide-y divide-border">
            {Array.from({ length: 3 }).map((_, i) => (
              <li key={i} className="flex items-center justify-between gap-4 px-4 py-3">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-12" />
              </li>
            ))}
          </ul>
        ) : stats.recentlyUpdated.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">No posts yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {stats.recentlyUpdated.slice(0, 4).map((p) => (
              <li key={p.id}>
                <Link href={`/admin/blog/${p.id}`} className="flex items-center justify-between gap-4 px-4 py-2.5 transition-colors hover:bg-surface">
                  <span className="min-w-0 truncate text-sm text-foreground">{p.title || "Untitled"}</span>
                  <span className="flex shrink-0 items-center gap-3">
                    <Badge variant={STATUS_BADGE[p.status]}>{STATUS_LABEL[p.status]}</Badge>
                    <span className="micro-cap text-muted-foreground">{timeAgo(p.updatedAt)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
