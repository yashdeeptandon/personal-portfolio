"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import ChartCard from "@/components/ui/ChartCard";
import StatusMessage from "@/components/ui/StatusMessage";
import { ChartEmpty } from "@/components/ui/chart-kit";
import { SkeletonCard } from "@/components/ui/Skeleton";
import GoalCard from "./GoalCard";
import type { GoalWithProgress } from "@/types/techPerformance";

const METRIC_OPTIONS = [
  { value: "coding_hours", label: "Coding hours", unit: "h" },
  { value: "github_contributions", label: "GitHub contributions", unit: "contributions" },
  { value: "prs_merged", label: "PRs merged", unit: "PRs" },
  { value: "oss_contributions", label: "OSS repos contributed to", unit: "repos" },
  { value: "blog_posts", label: "Blog posts published", unit: "posts" },
  { value: "projects_shipped", label: "Projects shipped", unit: "projects" },
  { value: "custom", label: "Custom (manually tracked)", unit: "" },
] as const;

const PERIOD_OPTIONS = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
  { value: "once", label: "One-time" },
] as const;

const FIELD =
  "h-9 border border-border bg-background px-2 font-mono text-xs text-foreground transition-colors placeholder:text-ink-mute hover:border-foreground/40 focus-visible:border-foreground focus-visible:outline-none";

function slugify(label: string): string {
  return label.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function AddGoalForm({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [metric, setMetric] = useState<(typeof METRIC_OPTIONS)[number]["value"]>("coding_hours");
  const [period, setPeriod] = useState<(typeof PERIOD_OPTIONS)[number]["value"]>("weekly");
  const [target, setTarget] = useState(10);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const unit = METRIC_OPTIONS.find((m) => m.value === metric)?.unit ?? "";
      const res = await fetch("/api/admin/tech-performance/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: `${slugify(label)}-${Date.now().toString(36)}`,
          label,
          metric,
          period,
          target,
          unit,
          startDate: new Date().toISOString(),
        }),
      });
      const body = await res.json();
      if (!res.ok || !body.success) throw new Error(body.message || "Failed to create goal");

      setOpen(false);
      setLabel("");
      setTarget(10);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create goal");
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="micro-cap inline-flex items-center gap-1.5 border border-border px-3 py-1.5 text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
      >
        <Plus aria-hidden className="size-3.5" /> Add goal
      </button>
    );
  }

  return (
    <div className="w-full space-y-2 border border-border bg-background p-3 sm:w-80" role="group" aria-label="Add goal">
      <input
        aria-label="Goal label"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        placeholder="Goal label, e.g. Weekly coding hours"
        className={`${FIELD} w-full`}
      />
      <div className="flex flex-wrap gap-2">
        <select
          aria-label="Metric"
          value={metric}
          onChange={(e) => setMetric(e.target.value as typeof metric)}
          className={FIELD}
        >
          {METRIC_OPTIONS.map((m) => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
        <select
          aria-label="Period"
          value={period}
          onChange={(e) => setPeriod(e.target.value as typeof period)}
          className={FIELD}
        >
          {PERIOD_OPTIONS.map((p) => (
            <option key={p.value} value={p.value}>{p.label}</option>
          ))}
        </select>
        <input
          aria-label="Target"
          type="number"
          min={0}
          value={target}
          onChange={(e) => setTarget(Number(e.target.value))}
          className={`${FIELD} w-20 tabular-nums`}
        />
      </div>
      {error && <StatusMessage kind="error">{error}</StatusMessage>}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={submit}
          disabled={submitting || !label.trim()}
          aria-busy={submitting}
          className="micro-cap border border-foreground bg-foreground px-3 py-1.5 text-background transition-opacity hover:opacity-85 disabled:opacity-50"
        >
          {submitting ? "Creating…" : "Create"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="micro-cap px-2 py-1.5 text-muted-foreground transition-colors hover:text-foreground"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

export default function GoalsSection({ isAdmin }: { isAdmin: boolean }) {
  const [goals, setGoals] = useState<GoalWithProgress[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/tech-performance/goals");
      const body = await res.json();
      if (!res.ok || !body.success) throw new Error(body.message || "Failed to load goals");
      setGoals((body.data.goals as GoalWithProgress[]) ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load goals");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const deleteGoal = async (id: string) => {
    await fetch(`/api/admin/tech-performance/goals/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <ChartCard
      title="Goals & Progress"
      index="01"
      subtitle="Configurable targets tracked from real activity"
      expandable={false}
      action={isAdmin ? <AddGoalForm onCreated={load} /> : undefined}
      fullWidth
    >
      {isLoading && (
        <div className="hairline-grid sm:grid-cols-2 *:border-0" role="status" aria-label="Loading goals">
          {Array.from({ length: 2 }).map((_, i) => (
            <SkeletonCard key={i} className="h-32" />
          ))}
        </div>
      )}

      {!isLoading && error && <StatusMessage kind="error" title="Goals unavailable">{error}</StatusMessage>}

      {!isLoading && !error && goals.length === 0 && (
        <ChartEmpty
          height={160}
          label={isAdmin ? "No goals configured yet — add one above" : "No goals configured yet"}
        />
      )}

      {!isLoading && !error && goals.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {goals.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              isAdmin={isAdmin}
              onDelete={() => deleteGoal(goal.id)}
            />
          ))}
        </div>
      )}
    </ChartCard>
  );
}
