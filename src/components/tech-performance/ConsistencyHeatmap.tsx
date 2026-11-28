"use client";

import { useMemo, useState } from "react";
import Heatmap from "@/components/ui/Heatmap";
import SourceToggle from "./SourceToggle";
import DataSourceBadge from "./DataSourceBadge";
import { heatColor } from "@/lib/chartTheme";
import type { ConsistencySectionData } from "@/types/techPerformance";

type Source = "combined" | "github" | "wakatime";

/**
 * Sources share one grayscale HEAT ramp — they're distinguished by the
 * toggle, label and value formatting, not by hue. Thresholds are the
 * original per-source breakpoints: [unused, low, mid, high].
 */
const SOURCE_META: Record<
  Source,
  {
    label: string;
    thresholds: [number, number, number, number];
    legendSteps: number[];
    format: (v: number) => string;
  }
> = {
  combined: {
    label: "Combined",
    thresholds: [0, 26, 51, 76],
    legendSteps: [0, 20, 40, 70, 90],
    format: (v) => `${v}/100 activity`,
  },
  github: {
    label: "GitHub",
    thresholds: [0, 3, 6, 10],
    legendSteps: [0, 1, 3, 6, 10],
    format: (v) => `${v} contribution${v === 1 ? "" : "s"}`,
  },
  wakatime: {
    label: "WakaTime",
    thresholds: [0, 60, 120, 240],
    legendSteps: [0, 30, 90, 180, 300],
    format: (v) => (v >= 60 ? `${(v / 60).toFixed(1)}h coding` : `${v}m coding`),
  },
};

export default function ConsistencyHeatmap({ data }: { data: ConsistencySectionData }) {
  const [activeSource, setActiveSource] = useState<Source>("combined");

  const series = data[activeSource];
  const years = useMemo(
    () => [...new Set(series.map((d) => Number(d.date.slice(0, 4))))].sort((a, b) => b - a),
    [series]
  );
  const [year, setYear] = useState(() => years[0] ?? new Date().getFullYear());

  const meta = SOURCE_META[activeSource];
  const colorScale = useMemo(() => (v: number) => heatColor(v, meta.thresholds), [meta.thresholds]);
  const activeDays = series.filter((d) => d.value > 0).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SourceToggle
          ariaLabel="Data source"
          value={activeSource}
          onChange={setActiveSource}
          options={[
            { label: "Combined", value: "combined" },
            { label: "GitHub", value: "github" },
            { label: "WakaTime", value: "wakatime" },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          {years.length > 1 && (
            <SourceToggle
              ariaLabel="Year"
              value={year}
              onChange={setYear}
              options={years.map((y) => ({ label: String(y), value: y }))}
            />
          )}
          <DataSourceBadge info={data.dataSources[activeSource === "combined" ? "github" : activeSource]} />
        </div>
      </div>

      <Heatmap
        title="Coding Consistency"
        subtitle={`${meta.label} · ${year} · ${activeDays} active days`}
        data={series}
        year={year}
        colorScale={colorScale}
        formatValue={meta.format}
        legend={{ steps: meta.legendSteps }}
      />
    </div>
  );
}
