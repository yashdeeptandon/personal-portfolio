"use client";

import { Segmented } from "@/components/ui/chart-kit";
import type { TechPeriod } from "@/lib/tech-performance/period";

const PERIODS: { label: string; value: TechPeriod }[] = [
  { label: "Today", value: "today" },
  { label: "7d", value: "7d" },
  { label: "30d", value: "30d" },
  { label: "This year", value: "year" },
  { label: "All time", value: "all" },
];

export default function PeriodSelector({
  value,
  onChange,
}: {
  value: TechPeriod;
  onChange: (period: TechPeriod) => void;
}) {
  return (
    <div className="max-w-full overflow-x-auto">
      <Segmented ariaLabel="Time period" options={PERIODS} value={value} onChange={onChange} />
    </div>
  );
}
