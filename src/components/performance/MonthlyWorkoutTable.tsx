"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import ChartCard from "@/components/ui/ChartCard";
import type { WorkoutsDetail } from "@/types/health";

interface Props {
  data: WorkoutsDetail | null;
  index?: string;
}

const TH = "micro-cap pb-3 font-normal text-muted-foreground";
const TD = "py-2.5 font-mono text-xs tabular-nums";

export default function MonthlyWorkoutTable({ data, index }: Props) {
  const [showAll, setShowAll] = useState(false);
  const tableId = useId();
  if (!data) return null;

  const rows = [...data.monthly_summary].reverse();
  const display = showAll ? rows : rows.slice(0, 12);

  return (
    <ChartCard
      index={index}
      title="Monthly Workout Summary"
      subtitle="All workout activity grouped by month"
      expandable={false}
    >
      <div className="overflow-x-auto">
        <table id={tableId} className="w-full min-w-[560px]">
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className={`${TH} text-left`}>Month</th>
              <th scope="col" className={`${TH} text-right`}>Days</th>
              <th scope="col" className={`${TH} text-right`}>Sessions</th>
              <th scope="col" className={`${TH} text-right`}>Total Min</th>
              <th scope="col" className={`${TH} text-right`}>Calories</th>
              <th scope="col" className={`${TH} text-right`}>Avg HR</th>
            </tr>
          </thead>
          <tbody>
            {display.map((row) => (
              <tr key={row.month} className="border-b border-border transition-colors hover:bg-surface">
                <th scope="row" className={`${TD} text-left font-normal text-foreground`}>{row.month}</th>
                <td className={`${TD} text-right text-foreground`}>{row.workout_days}</td>
                <td className={`${TD} text-right text-muted-foreground`}>{row.total_workouts}</td>
                <td className={`${TD} text-right text-muted-foreground`}>{row.total_min?.toLocaleString() ?? "—"}</td>
                <td className={`${TD} text-right text-muted-foreground`}>{row.total_cal?.toLocaleString() ?? "—"}</td>
                <td className={`${TD} text-right text-muted-foreground`}>{row.avg_hr ? `${row.avg_hr} bpm` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 12 && (
        <button
          type="button"
          aria-expanded={showAll}
          aria-controls={tableId}
          onClick={() => setShowAll((s) => !s)}
          className="micro-cap mt-4 inline-flex items-center gap-2 border border-border px-3 py-1.5 text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
        >
          {showAll ? "Show less" : `Show all ${rows.length} months`}
          <ChevronDown aria-hidden className={`size-3.5 transition-transform ${showAll ? "rotate-180" : ""}`} />
        </button>
      )}
    </ChartCard>
  );
}
