"use client";

import { motion } from "framer-motion";
import { SkeletonCard } from "@/components/ui/Skeleton";

const BOOT_LINES = [
  "Init health pipeline",
  "Read activity · heart · workouts",
  "Aggregate time series",
  "Render telemetry",
];

/** Minimal boot sequence: mono lines revealed in order, last one blinking. */
export function BootSequence({ lines, label = "Loading…" }: { lines: string[]; label?: string }) {
  return (
    <div role="status" aria-live="polite" className="border border-border px-4 py-4 md:px-5">
      <p className="sr-only">{label}</p>
      <ol aria-hidden className="space-y-1">
        {lines.map((line, i) => (
          <motion.li
            key={line}
            className="micro-cap flex items-center gap-3 text-muted-foreground"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: i * 0.25, duration: 0.2 }}
          >
            <span className="tabular-nums text-ink-mute">{String(i + 1).padStart(2, "0")}</span>
            <span className={i === lines.length - 1 ? "text-foreground" : ""}>{line}</span>
            {i === lines.length - 1 ? (
              <motion.span
                className="block h-3 w-1.5 bg-foreground"
                animate={{ opacity: [1, 0, 1] }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              />
            ) : (
              <span className="text-ink-mute">— OK</span>
            )}
          </motion.li>
        ))}
      </ol>
    </div>
  );
}

export default function VitalsLoading() {
  return (
    <div className="space-y-4">
      <BootSequence lines={BOOT_LINES} label="Loading vitals…" />
      <div className="hairline-grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 *:border-0">
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} className="h-28" />
        ))}
      </div>
      <SkeletonCard className="h-80" />
      <div className="grid gap-4 md:grid-cols-2">
        <SkeletonCard className="h-64" />
        <SkeletonCard className="h-64" />
      </div>
      <SkeletonCard className="h-72" />
    </div>
  );
}
