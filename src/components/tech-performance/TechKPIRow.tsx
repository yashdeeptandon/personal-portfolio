"use client";

import StatCard from "@/components/ui/StatCard";
import { Clock, Zap, GitBranch, Flame, GitMerge, FolderKanban, Network } from "lucide-react";
import type { OverviewSectionData } from "@/types/techPerformance";
import type { TechPeriod } from "@/lib/tech-performance/period";

const PERIOD_LABEL: Record<TechPeriod, string> = {
  today: "today",
  "7d": "last 7 days",
  "30d": "last 30 days",
  year: "this year",
  all: "all time",
};

export default function TechKPIRow({
  overview,
}: {
  overview: OverviewSectionData;
}) {
  const cards = [
    {
      label: "Coding hours",
      value: overview.codingHours,
      suffix: "h",
      decimals: 1,
      icon: <Clock aria-hidden />,
      sub: `${PERIOD_LABEL[overview.period]} (WakaTime)`,
    },
    {
      label: "Coding streak",
      value: overview.codingStreak,
      suffix: " days",
      decimals: 0,
      icon: <Zap aria-hidden />,
      sub: "WakaTime",
    },
    {
      label: "GitHub contributions",
      value: overview.githubContributions,
      suffix: "",
      decimals: 0,
      icon: <GitBranch aria-hidden />,
      // GitHub's contribution calendar itself only covers ~365 days, so
      // "all time" would overclaim — say what the number actually is.
      sub: overview.period === "all" ? "last 12 months (GitHub limit)" : PERIOD_LABEL[overview.period],
    },
    {
      label: "GitHub streak",
      value: overview.githubCurrentStreak,
      suffix: " days",
      decimals: 0,
      icon: <Flame aria-hidden />,
      sub: "current",
    },
    {
      label: "PRs merged",
      value: overview.prsMerged,
      suffix: "",
      decimals: 0,
      icon: <GitMerge aria-hidden />,
      sub: overview.prsMergedIsAllTime ? "all-time" : PERIOD_LABEL[overview.period],
    },
    {
      label: "Active projects",
      value: overview.activeProjects,
      suffix: "",
      decimals: 0,
      icon: <FolderKanban aria-hidden />,
      sub: `${overview.projectsShipped ?? 0} shipped ${PERIOD_LABEL[overview.period]}`,
    },
    {
      label: "OSS impact",
      value: overview.ossReposContributed,
      suffix: "",
      decimals: 0,
      icon: <Network aria-hidden />,
      sub: "external repos contributed to",
    },
  ];

  return (
    <div className="hairline-grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-3 lg:[&>*:last-child]:col-span-2 xl:[&>*:last-child]:col-span-1 *:border-0 *:transition-colors *:hover:bg-surface">
      {cards.map((c) => (
        <StatCard key={c.label} {...c} />
      ))}
    </div>
  );
}
