"use client";

import { Timer, Flame, Ruler, HeartPulse, type LucideIcon } from "lucide-react";
import ChartCard from "@/components/ui/ChartCard";
import { ChartEmpty } from "@/components/ui/chart-kit";
import type { WorkoutsDetail } from "@/types/health";

interface Props {
  data: WorkoutsDetail | null;
  index?: string;
}

const ICONS: Record<string, LucideIcon> = {
  longest_workout: Timer,
  most_calories: Flame,
  longest_distance: Ruler,
  peak_heart_rate_workout: HeartPulse,
};

const LABELS: Record<string, string> = {
  longest_workout: "Longest Workout",
  most_calories: "Most Calories",
  longest_distance: "Longest Distance",
  peak_heart_rate_workout: "Peak Heart Rate",
};

const FORMATS: Record<string, (v: number, unit: string) => string> = {
  longest_workout: (v) => `${Math.round(v)} min`,
  most_calories: (v) => `${Math.round(v).toLocaleString()} kcal`,
  longest_distance: (v, unit) => `${v.toFixed(2)} ${unit}`,
  peak_heart_rate_workout: (v) => `${Math.round(v)} bpm`,
};

export default function PersonalBestsTable({ data, index }: Props) {
  if (!data) return null;
  const bests = data.personal_bests;
  const keys = Object.keys(LABELS).filter((k) => bests[k as keyof typeof bests]);

  return (
    <ChartCard
      index={index}
      title="Personal Bests"
      subtitle="All-time records from Apple Watch workouts"
      expandable={false}
    >
      {keys.length === 0 ? (
        <ChartEmpty height={200} label="No records yet" />
      ) : (
        <ul className="border-t border-border">
          {keys.map((key) => {
            const pb = bests[key as keyof typeof bests]!;
            const fmt = FORMATS[key] ?? ((v: number, u: string) => `${v} ${u}`);
            const Icon = ICONS[key];
            return (
              <li
                key={key}
                className="flex items-center gap-4 border-b border-border px-1 py-4 transition-colors hover:bg-surface"
              >
                {Icon && <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
                <div className="min-w-0 flex-1">
                  <p className="micro-cap text-muted-foreground">{LABELS[key]}</p>
                  <p className="mt-1 truncate caption text-muted-foreground">
                    {pb.type} ·{" "}
                    {new Date(pb.date + "T00:00:00Z").toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      timeZone: "UTC",
                    })}
                  </p>
                </div>
                <p className="metric shrink-0 text-xl text-foreground">{fmt(pb.value, pb.unit)}</p>
              </li>
            );
          })}
        </ul>
      )}
    </ChartCard>
  );
}
