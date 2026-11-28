"use client";

import { useMemo } from "react";
import Heatmap from "@/components/ui/Heatmap";
import { HEAT } from "@/lib/chartTheme";
import type { WorkoutCalendarDay } from "@/types/health";

interface Props {
  data: WorkoutCalendarDay[];
  year: number;
}

/** 0 → empty, 1 → light, 2 → mid, 3+ → ink. */
function colorScale(count: number): string {
  if (count <= 0) return HEAT[0];
  if (count === 1) return HEAT[2];
  if (count === 2) return HEAT[3];
  return HEAT[4];
}

const formatValue = (v: number) => `${v} workout${v === 1 ? "" : "s"}`;

export default function WorkoutHeatmap({ data, year }: Props) {
  const { totalWorkouts, activeDays } = useMemo(() => {
    const yearData = data.filter((d) => d.year === year);
    return {
      totalWorkouts: yearData.reduce((s, d) => s + d.count, 0),
      activeDays: yearData.filter((d) => d.count > 0).length,
    };
  }, [data, year]);

  const series = useMemo(() => data.map((d) => ({ date: d.date, value: d.count })), [data]);

  return (
    <Heatmap
      title="Workout Calendar"
      subtitle={`${year} · ${totalWorkouts} workouts · ${activeDays} active days`}
      data={series}
      year={year}
      colorScale={colorScale}
      formatValue={formatValue}
      legend={{
        steps: [0, 1, 2, 3],
        hint: 'Use "Heatmap year" filter above to switch year',
      }}
    />
  );
}
