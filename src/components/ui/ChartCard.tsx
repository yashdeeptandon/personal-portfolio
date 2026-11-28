"use client";

import { useState } from "react";
import { Maximize2 } from "lucide-react";
import AnimatedSection from "./AnimatedSection";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "./dialog";

interface ChartCardProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
  fullWidth?: boolean;
  action?: React.ReactNode;
  /** Optional micro-cap index shown before the title, e.g. "01". */
  index?: string;
  /** Show the expand-to-fullscreen control (default true). */
  expandable?: boolean;
}

/**
 * Hairline chart frame. No fill, no blur, sharp corners. The expand control
 * re-renders the same chart in a large dialog; any Recharts
 * ResponsiveContainer inside is stretched to 60vh there.
 */
export default function ChartCard({
  title,
  subtitle,
  children,
  className = "",
  fullWidth = false,
  action,
  index,
  expandable = true,
}: ChartCardProps) {
  const [open, setOpen] = useState(false);

  return (
    <AnimatedSection
      className={`group/chart relative min-w-0 border border-border bg-background p-5 md:p-6 transition-colors duration-300 hover:border-foreground/40 ${fullWidth ? "col-span-full" : ""} ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 mb-5">
        <div className="min-w-0 flex-1 basis-56">
          <h3 className="display-sm text-foreground flex items-baseline gap-3">
            {index && <span className="micro-cap text-muted-foreground font-normal">{index}</span>}
            <span className="min-w-0 break-words">{title}</span>
          </h3>
          {subtitle && <p className="mt-1 caption text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
          {action}
          {expandable && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label={`Expand ${title}`}
              className="inline-flex size-8 items-center justify-center border border-transparent text-muted-foreground opacity-0 transition-all duration-200 hover:border-border hover:text-foreground focus-visible:opacity-100 group-hover/chart:opacity-100"
            >
              <Maximize2 className="size-3.5" />
            </button>
          )}
        </div>
      </div>
      {children}

      {expandable && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="sm:max-w-[min(1200px,calc(100%-2rem))] w-full p-6 md:p-10 [&_.recharts-responsive-container]:h-[60vh]!">
            <DialogTitle className="display-md">{title}</DialogTitle>
            {subtitle && <DialogDescription className="caption">{subtitle}</DialogDescription>}
            <div className="mt-4">{open && children}</div>
          </DialogContent>
        </Dialog>
      )}
    </AnimatedSection>
  );
}
