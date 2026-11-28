"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Section, SectionHeader } from "@/components/ui/Section";
import { Segmented } from "@/components/ui/chart-kit";
import Sparkline from "@/components/ui/Sparkline";
import { LiveDot } from "@/components/ui/StatusMessage";
import { formatDay, formatHM } from "@/components/tech-performance/format";
import type {
  ConsistencySectionData,
  GithubSectionData,
  OverviewSectionData,
  WakaTimeSummaryData,
} from "@/types/techPerformance";

/** Periods accepted by /api/tech-performance/overview (see lib/tech-performance/period.ts). */
type Period = "7d" | "30d" | "year";

const PERIODS: { value: Period; label: string }[] = [
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
  { value: "year", label: "1Y" },
];

const DAYS: Record<Period, number> = { "7d": 7, "30d": 30, year: 365 };

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const body = await res.json();
  if (!res.ok || !body?.success) throw new Error(body?.message || "Request failed");
  return body.data as T;
}

const fmt = (n: number | null | undefined, digits = 0) =>
  n == null ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: digits });

export default function EngineeringStats({ index = "LIVE" }: { index?: string }) {
  const [period, setPeriod] = useState<Period>("30d");
  const [overview, setOverview] = useState<OverviewSectionData | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [daily, setDaily] = useState<ConsistencySectionData["github"] | null>(null);
  const [summary, setSummary] = useState<WakaTimeSummaryData | null>(null);
  const [reviews, setReviews] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getJson<OverviewSectionData>(`/api/tech-performance/overview?period=${period}`)
      .then((d) => {
        if (cancelled) return;
        setOverview(d);
        setFailed(false);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [period]);

  // Daily GitHub contribution series for the sparkline (optional).
  useEffect(() => {
    let cancelled = false;
    getJson<ConsistencySectionData>("/api/tech-performance/consistency")
      .then((d) => {
        if (!cancelled) setDaily(d.github ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Secondary readouts (optional): best day / daily average from WakaTime,
  // code reviews from GitHub. Each hides independently if its fetch fails.
  useEffect(() => {
    let cancelled = false;
    getJson<{ summary: WakaTimeSummaryData | null }>("/api/tech-performance/wakatime")
      .then((d) => {
        if (!cancelled) setSummary(d.summary ?? null);
      })
      .catch(() => {});
    getJson<GithubSectionData>("/api/tech-performance/github")
      .then((d) => {
        if (!cancelled) setReviews(d.contributions?.totalReviews ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const series = useMemo(() => {
    if (!daily || daily.length < 2) return null;
    const sorted = [...daily].sort((a, b) => a.date.localeCompare(b.date));
    const slice = sorted.slice(-DAYS[period]);
    return slice.length >= 2 ? slice : null;
  }, [daily, period]);

  if (failed) return null;

  const kpis = overview
    ? [
        { label: "Contributions", value: fmt(overview.githubContributions), note: "GitHub" },
        { label: "Coding hours", value: fmt(overview.codingHours, 1), note: "WakaTime" },
        {
          label: "PRs merged",
          value: fmt(overview.prsMerged),
          note: overview.prsMergedIsAllTime ? "All-time" : "GitHub",
        },
        {
          label: "Current streak",
          value:
            overview.githubCurrentStreak != null
              ? `${fmt(overview.githubCurrentStreak)}d`
              : overview.codingStreak != null
                ? `${fmt(overview.codingStreak)}d`
                : "—",
          note: overview.githubCurrentStreak != null ? "GitHub" : "WakaTime",
        },
      ]
    : null;

  const secondary = [
    ...(summary && summary.bestDaySeconds > 0
      ? [
          {
            label: "Best day",
            value: formatHM(summary.bestDaySeconds),
            note: formatDay(summary.bestDayDate),
          },
        ]
      : []),
    ...(summary && summary.dailyAverageSeconds > 0
      ? [{ label: "Daily avg", value: formatHM(summary.dailyAverageSeconds), note: "active days" }]
      : []),
    ...(reviews != null && reviews > 0
      ? [{ label: "Code reviews", value: fmt(reviews), note: "last 12 months" }]
      : []),
  ];

  return (
    <Section id="telemetry" aria-label="Engineering telemetry">
      <SectionHeader
        index={index}
        label="Telemetry"
        title="Engineering output"
        lead="Live numbers pulled from GitHub and WakaTime."
        aside={
          <Segmented options={PERIODS} value={period} onChange={setPeriod} ariaLabel="Telemetry period" />
        }
      />

      <div aria-busy={loading} aria-live="polite">
        {kpis ? (
          <dl className={`hairline-grid grid-cols-2 lg:grid-cols-4 transition-opacity duration-300 ${loading ? "opacity-50" : ""}`}>
            {kpis.map((k) => (
              <div key={k.label} className="flex flex-col justify-between gap-8 p-6 md:p-8">
                <dt className="flex items-center justify-between gap-2 micro-cap text-muted-foreground">
                  <span>{k.label}</span>
                  <span className="text-ink-mute">{k.note}</span>
                </dt>
                <dd className="metric text-5xl text-foreground md:text-6xl">{k.value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <div className="grid grid-cols-2 gap-px lg:grid-cols-4" aria-hidden>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-40 animate-pulse border border-border bg-surface" />
            ))}
          </div>
        )}

        {kpis && secondary.length > 0 && (
          <dl
            className={`mt-px hairline-grid grid-cols-1 ${
              secondary.length === 3 ? "md:grid-cols-3" : secondary.length === 2 ? "sm:grid-cols-2" : ""
            }`}
          >
            {secondary.map((k) => (
              <div
                key={k.label}
                className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-6 py-4 md:px-8"
              >
                <dt className="micro-cap text-muted-foreground">{k.label}</dt>
                <dd className="flex items-baseline gap-2">
                  <span className="font-mono text-base tabular-nums text-foreground">{k.value}</span>
                  {k.note && <span className="micro-cap text-ink-mute">{k.note}</span>}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {series && (
          <div className="mt-px border border-border px-6 pt-5 pb-3 md:px-8">
            <div className="mb-3 flex items-center justify-between micro-cap text-muted-foreground">
              <span>Daily contributions</span>
              <span className="text-ink-mute">
                {series[0].date} — {series[series.length - 1].date}
              </span>
            </div>
            <Sparkline
              data={series.map((d) => d.value)}
              labels={series.map((d) => d.date)}
              height={64}
              formatValue={(v) => `${v} contrib.`}
            />
          </div>
        )}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <LiveDot label="Synced from source APIs" />
        <Link
          href="/dev-metrics"
          className="button-cap text-foreground underline-offset-[6px] hover:underline"
        >
          Full telemetry <span aria-hidden>→</span>
        </Link>
      </div>
    </Section>
  );
}
