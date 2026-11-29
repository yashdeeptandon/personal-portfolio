import { fetchWithTimeout } from "@/lib/tech-performance/fetchWithTimeout";
import { isWakaTimeConfigured, getWakaTimeConfig, WAKATIME_CONFIG } from "./config";
import {
  fetchWakaTimeSummaries,
  fetchWakaTimeStats,
  fetchWakaTimeAllTime,
  fetchWakaTimeGoals,
} from "./api";
import type { WakaTimeSummaryDay, WakaTimeNamedTotal } from "./types";
import type {
  NormalizedActivityEvent,
  ProviderSnapshotResult,
  TechProvider,
} from "@/types/techPerformance";

function toDateString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function sumSecondsSince(days: WakaTimeSummaryDay[], since: Date): number {
  const sinceStr = toDateString(since);
  return days
    .filter((d) => d.range.date >= sinceStr)
    .reduce((sum, d) => sum + d.grand_total.total_seconds, 0);
}

function computeStreaks(days: WakaTimeSummaryDay[]): {
  current: number;
  longest: number;
} {
  const sorted = [...days].sort((a, b) => a.range.date.localeCompare(b.range.date));

  let longest = 0;
  let running = 0;
  for (const day of sorted) {
    if (day.grand_total.total_seconds > 0) {
      running += 1;
      longest = Math.max(longest, running);
    } else {
      running = 0;
    }
  }

  let current = 0;
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (sorted[i].grand_total.total_seconds > 0) {
      current += 1;
    } else if (i === sorted.length - 1) {
      continue; // today not over yet — a zero-so-far day doesn't break the streak
    } else {
      break;
    }
  }

  return { current, longest };
}

/**
 * WakaTime's "dependencies" include local/internal module names (e.g.
 * `helpers`, company project modules) alongside real packages. Only keep
 * names that look like public packages:
 *  - npm names are lowercase → drop anything with uppercase
 *  - drop names equal to (or prefixed by) a tracked WakaTime project
 *  - drop generic local-module names and anything in
 *    WAKATIME_DEPENDENCY_EXCLUDE (comma-separated)
 */
const GENERIC_LOCAL_NAMES = new Set([
  "helpers", "helper", "utils", "util", "lib", "common", "shared", "config",
  "constants", "types", "services", "components", "hooks", "api", "store",
  "models", "routes", "middleware", "styles", "assets", "src", "app",
]);

function filterPublicDependencies(
  deps: WakaTimeNamedTotal[],
  projects: WakaTimeNamedTotal[]
): WakaTimeNamedTotal[] {
  const exclude = new Set(
    (process.env.WAKATIME_DEPENDENCY_EXCLUDE ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  const projectNames = projects.map((p) => p.name.toLowerCase());
  return deps.filter((d) => {
    const name = d.name.trim();
    const lower = name.toLowerCase();
    if (!name || name !== lower) return false;
    if (GENERIC_LOCAL_NAMES.has(lower) || exclude.has(lower)) return false;
    if (name.startsWith(".") || name.includes("/") && !name.startsWith("@")) return false;
    if (projectNames.some((p) => p === lower || lower.startsWith(`${p}-`) || p.startsWith(lower))) return false;
    return true;
  });
}

const NPM_MIN_WEEKLY_DOWNLOADS = 10_000;

/**
 * Keep only names that are real, widely used npm packages. Internal modules
 * that WakaTime reports (company libs, local folders) either don't exist on
 * npm or have negligible downloads. Fails closed: if npm can't be reached,
 * no libraries are published rather than risking private names.
 */
async function keepPopularNpmPackages(names: string[]): Promise<Set<string>> {
  const keep = new Set<string>();
  if (!names.length) return keep;
  const unscoped = names.filter((n) => !n.startsWith("@"));
  const scoped = names.filter((n) => n.startsWith("@"));
  const base = "https://api.npmjs.org/downloads/point/last-week/";
  try {
    if (unscoped.length) {
      const res = await fetchWithTimeout(base + unscoped.map(encodeURIComponent).join(","), {}, 10_000);
      if (res.ok) {
        const json = (await res.json()) as Record<string, { downloads?: number } | null>;
        // A single-name bulk request returns the point object directly.
        const entries =
          unscoped.length === 1 ? { [unscoped[0]]: json as { downloads?: number } } : json;
        for (const [name, v] of Object.entries(entries)) {
          if ((v?.downloads ?? 0) >= NPM_MIN_WEEKLY_DOWNLOADS) keep.add(name);
        }
      }
    }
    await Promise.all(
      scoped.map(async (name) => {
        const res = await fetchWithTimeout(base + name.replace("/", "%2F"), {}, 10_000).catch(() => null);
        if (!res?.ok) return;
        const v = (await res.json()) as { downloads?: number };
        if ((v.downloads ?? 0) >= NPM_MIN_WEEKLY_DOWNLOADS) keep.add(name);
      })
    );
  } catch {
    return new Set();
  }
  return keep;
}

function toBreakdownEntries(totals: WakaTimeNamedTotal[]) {
  return totals.map((t) => ({
    name: t.name,
    totalSeconds: t.total_seconds,
    pct: t.percent,
  }));
}

function toActivityEvents(days: WakaTimeSummaryDay[]): NormalizedActivityEvent[] {
  // No sub-day session data in the summaries endpoint — one synthetic
  // "coding_session" event per active day is what the API can honestly
  // support, not a claim of per-session granularity.
  return days
    .filter((d) => d.grand_total.total_seconds > 0)
    .map((d) => {
      const topLanguage = [...d.languages].sort(
        (a, b) => b.total_seconds - a.total_seconds
      )[0]?.name;
      const minutes = Math.round(d.grand_total.total_seconds / 60);
      return {
        provider: "wakatime",
        type: "coding_session",
        timestamp: new Date(`${d.range.date}T12:00:00Z`).toISOString(),
        title: `Coded ${minutes} min${topLanguage ? ` — mostly ${topLanguage}` : ""}`,
        externalId: `wakatime-day-${d.range.date}`,
        metadata: { durationMinutes: minutes, language: topLanguage },
        visibility: "public",
      };
    });
}

async function fetchSnapshot(): Promise<ProviderSnapshotResult> {
  try {
    const { apiKey } = getWakaTimeConfig();

    const today = new Date();
    const windowStart = new Date(today);
    windowStart.setDate(windowStart.getDate() - WAKATIME_CONFIG.ACTIVITY_WINDOW_DAYS);

    const [summaries, breakdown, allTime, goalsRes] = await Promise.all([
      fetchWakaTimeSummaries(apiKey, toDateString(windowStart), toDateString(today)),
      fetchWakaTimeStats(apiKey, "last_30_days"),
      fetchWakaTimeAllTime(apiKey),
      // Goals are optional — a failure here must not sink the whole sync.
      fetchWakaTimeGoals(apiKey).catch(() => null),
    ]);

    const b = breakdown.data;
    const candidateDeps = filterPublicDependencies(b.dependencies ?? [], b.projects).slice(0, 60);
    const popular = await keepPopularNpmPackages(candidateDeps.map((d) => d.name));
    const publicDeps = candidateDeps.filter((d) => popular.has(d.name)).slice(0, 30);
    const aiSnapshot = {
      range: "last_30_days" as const,
      sessions: b.ai_sessions ?? 0,
      promptEvents: b.ai_prompt_events_total ?? 0,
      aiLineChanges: b.ai_line_changes_total ?? 0,
      aiAdditions: b.ai_additions ?? 0,
      aiDeletions: b.ai_deletions ?? 0,
      humanAdditions: b.human_additions ?? 0,
      humanDeletions: b.human_deletions ?? 0,
      // Lines per model only — WakaTime's cost fields are intentionally dropped.
      models: Object.entries(b.ai_model_line_changes ?? {})
        .map(([name, lines]) => ({ name, lines }))
        .filter((m) => m.lines > 0)
        .sort((x, y) => y.lines - x.lines),
    };

    const goals = (goalsRes?.data ?? [])
      .filter((g) => g.is_enabled !== false)
      .map((g) => ({
        id: g.id,
        // Goals scoped to projects get a generic title so private project names
        // never reach the public dashboard.
        title: g.projects?.length ? "Coding goal" : g.title,
        status: g.status,
        targetSeconds: g.seconds,
        periods: (g.chart_data ?? []).slice(-8).map((c) => ({
          label: c.range.text ?? c.range.date ?? c.range.start ?? "",
          actualSeconds: c.actual_seconds,
          goalSeconds: c.goal_seconds,
          status: c.range_status,
        })),
      }));

    const days = summaries.data;
    const { current, longest } = computeStreaks(days);

    const weekStart = new Date(today);
    weekStart.setDate(weekStart.getDate() - 6);
    const monthStart = new Date(today);
    monthStart.setDate(monthStart.getDate() - 29);
    const yearStart = new Date(today);
    yearStart.setDate(yearStart.getDate() - 364);

    const todaySeconds =
      days.find((d) => d.range.date === toDateString(today))?.grand_total
        .total_seconds ?? 0;
    const weekSeconds = sumSecondsSince(days, weekStart);
    const monthSeconds = sumSecondsSince(days, monthStart);
    const yearSeconds = sumSecondsSince(days, yearStart);

    const activeDays = days.filter((d) => d.grand_total.total_seconds > 0);
    const bestDay = activeDays.reduce<WakaTimeSummaryDay | null>((best, d) => {
      if (!best || d.grand_total.total_seconds > best.grand_total.total_seconds) return d;
      return best;
    }, null);

    return {
      success: true,
      snapshots: [
        {
          type: "wakatime:summary",
          data: {
            todaySeconds,
            weekSeconds,
            monthSeconds,
            yearSeconds,
            allTimeSeconds: allTime.data.total_seconds,
            currentStreak: current,
            longestStreak: longest,
            bestDaySeconds: bestDay?.grand_total.total_seconds ?? 0,
            bestDayDate: bestDay?.range.date ?? null,
            dailyAverageSeconds:
              activeDays.length > 0
                ? Math.round(
                    activeDays.reduce((s, d) => s + d.grand_total.total_seconds, 0) /
                      activeDays.length
                  )
                : 0,
          },
        },
        {
          type: "wakatime:activity",
          data: {
            days: days.map((d) => ({
              date: d.range.date,
              totalSeconds: d.grand_total.total_seconds,
            })),
          },
        },
        {
          type: "wakatime:breakdown",
          data: {
            languages: toBreakdownEntries(breakdown.data.languages),
            editors: toBreakdownEntries(breakdown.data.editors),
            // Project names are never stored: they can name private/work projects
            // and this snapshot is served publicly. (Still used above to filter deps.)
            projects: [],
            categories: toBreakdownEntries(breakdown.data.categories),
            dependencies: toBreakdownEntries(publicDeps),
          },
        },
        { type: "wakatime:ai", data: aiSnapshot },
        ...(goalsRes ? [{ type: "wakatime:goals", data: { goals } }] : []),
      ],
      events: toActivityEvents(days),
    };
  } catch (error) {
    return {
      success: false,
      snapshots: [],
      error: error instanceof Error ? error.message : "Failed to fetch WakaTime data",
    };
  }
}

export const wakatimeProvider: TechProvider = {
  id: "wakatime",
  isConfigured: isWakaTimeConfigured,
  fetchSnapshot,
};
