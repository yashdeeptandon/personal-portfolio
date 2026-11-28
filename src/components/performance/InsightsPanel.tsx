"use client";

import type { HealthKPIs } from "@/types/health";

interface Insight {
  text: string;
  color: "green" | "amber" | "red" | "indigo";
}

function buildInsights(kpis: HealthKPIs): Insight[] {
  const insights: Insight[] = [];

  // Steps
  if (kpis.avg_steps_per_day !== null) {
    const steps = kpis.avg_steps_per_day;
    if (steps >= 10000) {
      insights.push({ text: `Averaging ${steps.toLocaleString()} steps/day — exceeding the 10,000 step benchmark.`, color: "green" });
    } else if (steps >= 7500) {
      insights.push({ text: `Averaging ${steps.toLocaleString()} steps/day — solid active baseline.`, color: "indigo" });
    } else {
      insights.push({ text: `Averaging ${steps.toLocaleString()} steps/day — room to increase daily movement.`, color: "amber" });
    }
  }

  // Streak
  if (kpis.current_streak_days > 0) {
    const msg =
      kpis.current_streak_days >= 14
        ? `On a ${kpis.current_streak_days}-day training streak — elite consistency.`
        : `${kpis.current_streak_days}-day active streak. Longest ever: ${kpis.longest_streak_days} days.`;
    insights.push({ text: msg, color: kpis.current_streak_days >= 14 ? "green" : "indigo" });
  }

  // VO2 Max
  if (kpis.latest_vo2max !== null) {
    const vo2 = kpis.latest_vo2max;
    const level =
      vo2 >= 55 ? "Superior" : vo2 >= 48 ? "Excellent" : vo2 >= 42 ? "Good" : "Average";
    const col = vo2 >= 55 ? "green" : vo2 >= 48 ? "green" : vo2 >= 42 ? "indigo" : "amber";
    insights.push({
      text: `VO₂ Max: ${vo2.toFixed(1)} ml/kg/min — ${level} aerobic capacity for your age group.`,
      color: col as Insight["color"],
    });
  }

  // Recovery
  if (kpis.recovery_score_avg_30d !== null) {
    const rec = kpis.recovery_score_avg_30d;
    if (rec >= 70) {
      insights.push({ text: `30-day recovery score: ${rec.toFixed(0)}/100 — body is adapting well to training load.`, color: "green" });
    } else if (rec >= 40) {
      insights.push({ text: `30-day recovery score: ${rec.toFixed(0)}/100 — moderate. Consider adding a rest day.`, color: "amber" });
    } else {
      insights.push({ text: `30-day recovery score: ${rec.toFixed(0)}/100 — signs of accumulated fatigue. Prioritise recovery.`, color: "red" });
    }
  }

  // Resting HR trend
  if (kpis.resting_hr_avg_30d !== null) {
    const rhr = kpis.resting_hr_avg_30d;
    const level = rhr <= 55 ? "athlete-range" : rhr <= 65 ? "healthy" : "elevated";
    insights.push({
      text: `30-day resting HR: ${rhr.toFixed(0)} bpm — ${level}.`,
      color: rhr <= 55 ? "green" : rhr <= 65 ? "indigo" : "amber",
    });
  }

  // Consistency score
  if (kpis.consistency_score !== null) {
    const cs = kpis.consistency_score;
    if (cs >= 70) {
      insights.push({ text: `Consistency score: ${cs.toFixed(0)}/100 — top-tier adherence over the past 30 days.`, color: "green" });
    } else if (cs >= 40) {
      insights.push({ text: `Consistency score: ${cs.toFixed(0)}/100 — building discipline. Keep the momentum.`, color: "indigo" });
    } else {
      insights.push({ text: `Consistency score: ${cs.toFixed(0)}/100 — focus on weekly habit stacking.`, color: "amber" });
    }
  }

  return insights;
}

/**
 * Monochrome tone: the original green/indigo/amber/red signal is carried by
 * a mark + label instead of hue.
 */
const TONE: Record<Insight["color"], { label: string; mark: string }> = {
  green: { label: "Strong", mark: "bg-foreground border-foreground" },
  indigo: { label: "Steady", mark: "bg-muted-foreground border-muted-foreground" },
  amber: { label: "Watch", mark: "bg-transparent border-foreground" },
  red: { label: "Alert", mark: "bg-transparent border-foreground border-dashed" },
};

interface Props {
  kpis: HealthKPIs;
  index?: string;
}

export default function InsightsPanel({ kpis, index }: Props) {
  const insights = buildInsights(kpis);

  return (
    <section aria-label="Automated insights" className="border border-border bg-background p-5 md:p-6">
      <h3 className="display-sm mb-5 flex items-baseline gap-3 text-foreground">
        {index && <span className="micro-cap font-normal text-muted-foreground">{index}</span>}
        Automated Insights
      </h3>
      <ul className="hairline-grid sm:grid-cols-2 sm:[&>*:last-child:nth-child(odd)]:col-span-2">
        {insights.map((ins, i) => {
          const tone = TONE[ins.color];
          return (
            <li key={i} className="flex items-start gap-3 px-4 py-4 transition-colors hover:bg-surface">
              <span aria-hidden className={`mt-1.5 block size-2 shrink-0 border ${tone.mark}`} />
              <div className="min-w-0">
                <p className="micro-cap text-muted-foreground">{tone.label}</p>
                <p className="mt-1 text-sm leading-snug text-foreground">{ins.text}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
