import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse bg-surface-2", className)}
      {...props}
    />
  );
}

export function SkeletonCard({ className = "" }: { className?: string }) {
  return (
    <div className={`relative overflow-hidden border border-border ${className}`}>
      <div className="absolute inset-0 animate-pulse bg-surface-2" />
    </div>
  );
}

export { Skeleton };
