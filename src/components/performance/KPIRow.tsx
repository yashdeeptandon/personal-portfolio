"use client";

import StatCard from "@/components/ui/StatCard";
import type { HealthKPIs } from "@/types/health";
import { Footprints, Flame, Dumbbell, Zap, Wind, Activity } from "lucide-react";

interface KPIRowProps {
  kpis: HealthKPIs;
}

const kpis = (data: HealthKPIs) => [
  {
    label: "Avg Steps/Day",
    value: data.avg_steps_per_day,
    suffix: "",
    decimals: 0,
    icon: <Footprints aria-hidden />,
    sub: "All-time daily average",
  },
  {
    label: "Active Cal/Day",
    value: data.avg_active_calories_per_day,
    suffix: " kcal",
    decimals: 0,
    icon: <Flame aria-hidden />,
    sub: "All-time daily average",
  },
  {
    label: "Total Workouts",
    value: data.total_workouts,
    suffix: "",
    decimals: 0,
    icon: <Dumbbell aria-hidden />,
    sub: `${data.workout_days_this_month} this month`,
  },
  {
    label: "Current Streak",
    value: data.current_streak_days,
    suffix: " days",
    decimals: 0,
    icon: <Zap aria-hidden />,
    sub: `Longest: ${data.longest_streak_days} days`,
  },
  {
    label: "VO₂ Max",
    value: data.latest_vo2max,
    suffix: "",
    decimals: 1,
    icon: <Wind aria-hidden />,
    sub: "ml/kg/min — latest reading",
  },
  {
    label: "Consistency",
    value: data.consistency_score,
    suffix: "/100",
    decimals: 0,
    icon: <Activity aria-hidden />,
    sub: "30-day composite score",
  },
];

export default function KPIRow({ kpis: data }: KPIRowProps) {
  return (
    <div className="hairline-grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 *:border-0 *:transition-colors *:hover:bg-surface">
      {kpis(data).map((k) => (
        <StatCard key={k.label} {...k} />
      ))}
    </div>
  );
}
