"use client";

import { ArrowUpRight } from "lucide-react";
import ChartCard from "@/components/ui/ChartCard";
import { ChartEmpty } from "@/components/ui/chart-kit";
import type { GitHubOssContributionsData } from "@/types/techPerformance";

export default function OssContributions({
  data,
  index = "02",
}: {
  data: GitHubOssContributionsData | null;
  index?: string;
}) {
  const repos = data?.repos ?? [];

  return (
    <ChartCard
      title="Open-source contributions"
      index={index}
      subtitle="Pull requests to repositories outside my own"
      expandable={false}
    >
      {repos.length === 0 ? (
        <ChartEmpty height={140} label="No external pull requests found yet" />
      ) : (
        <ol className="border-t border-border">
          {repos
            .sort((a, b) => b.prCount - a.prCount)
            .slice(0, 8)
            .map((repo, i) => (
              <li
                key={repo.nameWithOwner}
                className="flex items-center gap-4 border-b border-border py-3 transition-colors hover:bg-surface"
              >
                <span className="micro-cap w-6 shrink-0 tabular-nums text-ink-mute">{String(i + 1).padStart(2, "0")}</span>
                <a
                  href={repo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex min-w-0 flex-1 items-center gap-1.5 font-mono text-sm text-foreground underline-offset-4 hover:underline"
                >
                  <span className="truncate">{repo.nameWithOwner}</span>
                  <ArrowUpRight aria-hidden className="size-3.5 shrink-0 text-muted-foreground group-hover:text-foreground" />
                </a>
                <span className="micro-cap shrink-0 tabular-nums text-muted-foreground">
                  {repo.prCount} PR{repo.prCount !== 1 ? "s" : ""}
                </span>
              </li>
            ))}
        </ol>
      )}
    </ChartCard>
  );
}
