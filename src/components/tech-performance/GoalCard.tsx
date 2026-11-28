"use client";

import { X } from "lucide-react";
import ProgressBar from "@/components/ui/ProgressBar";
import Badge from "@/components/ui/Badge";
import type { GoalWithProgress } from "@/types/techPerformance";

const PERIOD_LABEL: Record<string, string> = {
  daily: "today",
  weekly: "this week",
  monthly: "this month",
  yearly: "this year",
  once: "overall",
};

export default function GoalCard({
  goal,
  isAdmin,
  onDelete,
}: {
  goal: GoalWithProgress;
  isAdmin: boolean;
  onDelete?: () => void;
}) {
  const complete = goal.pct >= 100;

  return (
    <div className="flex flex-col gap-4 border border-border p-4 transition-colors hover:border-foreground/40 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-foreground">{goal.label}</p>
          <p className="micro-cap mt-1 text-muted-foreground">{PERIOD_LABEL[goal.period] ?? goal.period}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {complete && <Badge variant="success">Complete</Badge>}
          {isAdmin && onDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label={`Delete goal ${goal.label}`}
              className="inline-flex size-7 items-center justify-center border border-transparent text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          )}
        </div>
      </div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="metric text-2xl text-foreground">{Math.round(goal.pct)}%</span>
        <span className="micro-cap tabular-nums text-muted-foreground">
          {goal.current}/{goal.target} {goal.unit}
        </span>
      </div>
      <ProgressBar value={goal.pct} height={3} ticks />
      {goal.description && <p className="caption text-muted-foreground">{goal.description}</p>}
    </div>
  );
}
