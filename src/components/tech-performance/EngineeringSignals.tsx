"use client";

import { ArrowUpRight, GitCommitHorizontal, GitMerge, GitPullRequest, CircleCheck, Tag, FolderGit2 } from "lucide-react";
import ChartCard from "@/components/ui/ChartCard";
import StatCard from "@/components/ui/StatCard";
import { ChartEmpty } from "@/components/ui/chart-kit";
import { SERIES } from "@/lib/chartTheme";
import { timeAgo } from "@/lib/tech-performance/timeAgo";
import type { SignalsSectionData } from "@/types/techPerformance";

/** Commit categories → grayscale steps (feat darkest). */
const CATEGORY_FILL: Record<string, string> = {
  feat: SERIES[0],
  fix: SERIES[1],
  docs: SERIES[2],
  chore: SERIES[3],
  other: SERIES[4],
};

export default function EngineeringSignals({ data }: { data: SignalsSectionData }) {
  const { metrics, commitBreakdown, highlights } = data;
  const totalCommitsClassified = Object.values(commitBreakdown).reduce((a, b) => a + b, 0);
  const keys = Object.keys(commitBreakdown) as Array<keyof typeof commitBreakdown>;

  return (
    <div className="space-y-4">
      <div className="hairline-grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 *:border-0 *:transition-colors *:hover:bg-surface">
        <StatCard label="Commits" value={metrics.commitsLast30d} sub="last 30 days" icon={<GitCommitHorizontal aria-hidden />} />
        <StatCard label="PRs merged" value={metrics.prsMergedLast30d} sub="last 30 days" icon={<GitMerge aria-hidden />} />
        <StatCard label="PRs opened" value={metrics.prsOpenedLast30d} sub="last 30 days" icon={<GitPullRequest aria-hidden />} />
        <StatCard label="Issues closed" value={metrics.issuesClosedLast30d} sub="last 30 days" icon={<CircleCheck aria-hidden />} />
        <StatCard label="Releases" value={metrics.releasesLast30d} sub="last 30 days" icon={<Tag aria-hidden />} />
        <StatCard label="Active repos" value={metrics.activeRepos} sub="pushed in 90d" icon={<FolderGit2 aria-hidden />} />
      </div>

      <ChartCard
        index="02"
        title="Commit composition"
        subtitle={
          totalCommitsClassified > 0
            ? `${totalCommitsClassified} commits, last 90 days — classified by message prefix`
            : "No classifiable commits in the last 90 days"
        }
        expandable={false}
      >
        {totalCommitsClassified === 0 ? (
          <ChartEmpty height={120} label="Nothing to show yet" />
        ) : (
          <div className="space-y-4">
            <div
              className="flex h-3 border border-border"
              role="img"
              aria-label={keys.map((k) => `${k}: ${commitBreakdown[k]}`).join(", ")}
            >
              {keys.map((key, i) => {
                const count = commitBreakdown[key];
                if (count === 0) return null;
                return (
                  <div
                    key={key}
                    title={`${key} · ${count}`}
                    className={i > 0 ? "border-l border-background" : ""}
                    style={{ width: `${(count / totalCommitsClassified) * 100}%`, background: CATEGORY_FILL[key] }}
                  />
                );
              })}
            </div>
            <dl className="hairline-grid grid-cols-2 sm:grid-cols-5 [&>*:nth-child(odd):last-child]:col-span-2 sm:[&>*:nth-child(odd):last-child]:col-span-1">
              {keys.map((key) => (
                <div key={key} className="flex items-center gap-2 px-3 py-2.5">
                  <span aria-hidden className="block size-2.5 shrink-0 border border-border" style={{ background: CATEGORY_FILL[key] }} />
                  <dt className="micro-cap text-muted-foreground">{key}</dt>
                  <dd className="micro-cap ml-auto tabular-nums text-foreground">
                    {commitBreakdown[key]}
                    <span className="ml-1.5 text-ink-mute">
                      {Math.round((commitBreakdown[key] / totalCommitsClassified) * 100)}%
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </ChartCard>

      <ChartCard index="03" title="Highlights" subtitle="Manually curated engineering milestones" expandable={false}>
        {highlights.length === 0 ? (
          <ChartEmpty height={120} label="No highlights added yet" />
        ) : (
          <ol className="border-t border-border">
            {highlights.map((h, i) => (
              <li key={`${h.title}-${h.timestamp}`} className="flex items-start gap-4 border-b border-border py-4">
                <span className="micro-cap w-6 shrink-0 tabular-nums text-ink-mute">{String(i + 1).padStart(2, "0")}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-foreground">
                    {h.url ? (
                      <a
                        href={h.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
                      >
                        {h.title}
                        <ArrowUpRight aria-hidden className="size-3.5" />
                      </a>
                    ) : (
                      h.title
                    )}
                  </p>
                  {h.description && <p className="caption mt-1 text-muted-foreground">{h.description}</p>}
                  <p className="micro-cap mt-1 text-ink-mute">{timeAgo(h.timestamp)}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </ChartCard>
    </div>
  );
}
