"use client";

import { useTheme } from "@/components/ThemeProvider";
import { cn } from "@/lib/utils";

/** Hairline square toggle with a micro-cap state label. */
export default function ThemeToggle({
  className = "",
  showLabel = false,
}: {
  className?: string;
  showLabel?: boolean;
}) {
  const { theme, toggle } = useTheme();
  const next = theme === "dark" ? "light" : "dark";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${next} mode`}
      className={cn(
        "group inline-flex h-9 items-center gap-2 border border-border px-2.5 text-foreground transition-colors duration-200 hover:border-foreground active:scale-[0.97]",
        className
      )}
    >
      <span aria-hidden className="relative block size-3.5">
        {/* Half-filled square: reads as light/dark at a glance */}
        <span className="absolute inset-0 border border-foreground" />
        <span
          className={`absolute inset-y-0 left-0 bg-foreground transition-[width] duration-300 ${theme === "dark" ? "w-1/2" : "w-full"}`}
        />
      </span>
      {showLabel && <span className="micro-cap">{theme === "dark" ? "Dark" : "Light"}</span>}
    </button>
  );
}
