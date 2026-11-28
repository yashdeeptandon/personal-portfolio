"use client";

import { motion } from "framer-motion";

interface ProgressBarProps {
  value: number; // 0-100
  height?: number;
  trackClassName?: string;
  fillClassName?: string;
  fillColor?: string; // overrides fillClassName with a solid CSS color
  animate?: boolean;
  /** Draw quarter tick marks on the track. */
  ticks?: boolean;
}

/** Instrument-style gauge: hairline track, solid ink fill, optional ticks. */
export default function ProgressBar({
  value,
  height = 2,
  trackClassName = "bg-border",
  fillClassName = "bg-foreground",
  fillColor,
  animate = true,
  ticks = false,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <div
      className={`relative w-full overflow-hidden ${trackClassName}`}
      style={{ height }}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <motion.div
        className={`h-full ${fillColor ? "" : fillClassName}`}
        style={fillColor ? { background: fillColor } : undefined}
        initial={{ width: 0 }}
        {...(animate
          ? { whileInView: { width: `${clamped}%` }, viewport: { once: true } }
          : { animate: { width: `${clamped}%` } })}
        transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
      />
      {ticks &&
        [25, 50, 75].map((t) => (
          <span
            key={t}
            aria-hidden
            className="absolute top-0 h-full w-px bg-background"
            style={{ left: `${t}%` }}
          />
        ))}
    </div>
  );
}
