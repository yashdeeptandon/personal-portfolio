"use client";

export type BadgeVariant = "neutral" | "success" | "warning" | "info" | "destructive" | "solid" | "outline";

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

/**
 * Monochrome badges. Semantic variants differ by border weight/style and
 * fill — never by hue — so meaning survives in strict black & white.
 */
const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: "border-border text-muted-foreground",
  outline: "border-border text-foreground",
  success: "border-foreground text-foreground",
  warning: "border-dashed border-foreground text-foreground",
  info: "border-border bg-surface-2 text-foreground",
  destructive: "border-foreground bg-foreground text-background",
  solid: "border-foreground bg-foreground text-background",
};

export default function Badge({ children, variant = "neutral", className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 border px-2 py-0.5 micro-cap ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
