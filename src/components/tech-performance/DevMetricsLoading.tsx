"use client";

import { SkeletonCard } from "@/components/ui/Skeleton";
import { BootSequence } from "@/components/performance/VitalsLoading";

const BOOT_LINES = [
  "Init provider sync",
  "Read GitHub · WakaTime snapshots",
  "Compute streaks + output",
  "Render telemetry",
];

export default function DevMetricsLoading() {
  return (
    <div className="space-y-4">
      <BootSequence lines={BOOT_LINES} label="Loading dev metrics…" />
      <div className="hairline-grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 *:border-0">
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} className="h-28" />
        ))}
      </div>
      <SkeletonCard className="h-64" />
    </div>
  );
}
