"use client";

import ChartCard from "@/components/ui/ChartCard";
import Badge, { type BadgeVariant } from "@/components/ui/Badge";
import { formatHM } from "./format";
import type { WakaTimeGoalsData } from "@/types/techPerformance";

/** WakaTime goal/period statuses → monochrome badge (border style, never hue). */
const STATUS_VARIANT: Record<string, BadgeVariant> = {
  success: "success",
  fail: "warning",
  failed: "warning",
  pending: "neutral",
  ignored: "outline",
};

const STATUS_LABEL: Record<string, string> = {
  success: "On track",
  fail: "Missed",
  failed: "Missed",
  pending: "In progress",
  ignored: "Paused",
};

const BAR_HEIGHT = 72;

export default function WakaTimeGoals({
  goals,
  index = "02",
}: {
  goals: WakaTimeGoalsData | null | undefined;
  index?: string;
}) {
  const list = goals?.goals ?? [];
  if (list.length === 0) return null;

  return (
    <ChartCard
      index={index}
      title="WakaTime goals"
      subtitle="Coding-time goals tracked in WakaTime · recent periods"
      expandable={false}
      fullWidth
    >
      <div className="grid gap-4 md:grid-cols-2">
        {list.map((goal) => {
          const max = Math.max(1, ...goal.periods.map((p) => Math.max(p.actualSeconds, p.goalSeconds)));
          const status = goal.status?.toLowerCase() ?? "";
          return (
            <article
              key={goal.id}
              className="flex flex-col gap-4 border border-border p-4 transition-colors hover:border-foreground/40 md:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="text-sm text-foreground">{goal.title}</h4>
                  <p className="micro-cap mt-1 text-muted-foreground">
                    Target <span className="text-foreground">{formatHM(goal.targetSeconds)}</span> per period
                  </p>
                </div>
                {status && (
                  <Badge variant={STATUS_VARIANT[status] ?? "neutral"}>{STATUS_LABEL[status] ?? goal.status}</Badge>
                )}
              </div>

              {goal.periods.length > 0 && (
                <div>
                  <ol
                    className="flex items-end gap-1.5 border-b border-border"
                    style={{ height: BAR_HEIGHT }}
                    aria-label={`${goal.title}: recent periods`}
                  >
                    {goal.periods.map((p, i) => {
                      const actualH = (Math.min(p.actualSeconds, max) / max) * BAR_HEIGHT;
                      const goalH = (p.goalSeconds / max) * BAR_HEIGHT;
                      const summary = `${p.label}: ${formatHM(p.actualSeconds)} of ${formatHM(p.goalSeconds)}`;
                      return (
                        <li
                          key={`${p.label}-${i}`}
                          className="group relative h-full min-w-0 flex-1"
                          title={summary}
                        >
                          <span className="sr-only">{summary}</span>
                          {goalH > 0 && (
                            <span
                              aria-hidden
                              className="absolute inset-x-0 bottom-0 border border-b-0 border-dashed border-muted-foreground"
                              style={{ height: goalH }}
                            />
                          )}
                          <span
                            aria-hidden
                            className={`absolute inset-x-[3px] bottom-0 bg-foreground transition-opacity group-hover:opacity-100 ${
                              p.status === "success" ? "opacity-100" : "opacity-60"
                            }`}
                            style={{ height: actualH }}
                          />
                        </li>
                      );
                    })}
                  </ol>
                  <div className="mt-2 flex items-center justify-between gap-3 micro-cap text-ink-mute">
                    <span className="truncate">{goal.periods[0].label}</span>
                    <span className="truncate text-right">{goal.periods[goal.periods.length - 1].label}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-4 micro-cap text-muted-foreground" aria-hidden>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block size-2.5 bg-foreground" /> Actual
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block size-2.5 border border-dashed border-muted-foreground" /> Goal
                    </span>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </ChartCard>
  );
}
