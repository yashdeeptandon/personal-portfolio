import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { PublicPostSummary } from "@/types/blog";

export default function AdjacentNav({
  previous,
  next,
}: {
  previous: PublicPostSummary | null;
  next: PublicPostSummary | null;
}) {
  if (!previous && !next) return null;
  const cell = "group flex flex-col gap-3 p-6 transition-colors duration-300 hover:bg-surface md:p-8";
  return (
    <nav aria-label="Adjacent articles" className="border-t border-border">
      <div className="container-x py-10 md:py-12">
        <div className="hairline-grid grid-cols-1 md:grid-cols-2">
          {previous ? (
            <Link href={`/blog/${previous.slug}`} rel="prev" className={cell}>
              <span className="inline-flex items-center gap-2 micro-cap text-muted-foreground">
                <ArrowLeft aria-hidden className="size-3.5 transition-transform duration-300 group-hover:-translate-x-1" />
                Previous
              </span>
              <span className="display-sm text-foreground">{previous.title}</span>
            </Link>
          ) : (
            <div aria-hidden className="hidden md:block" />
          )}
          {next ? (
            <Link href={`/blog/${next.slug}`} rel="next" className={`${cell} md:items-end md:text-right`}>
              <span className="inline-flex items-center gap-2 micro-cap text-muted-foreground">
                Next
                <ArrowRight aria-hidden className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" />
              </span>
              <span className="display-sm text-foreground">{next.title}</span>
            </Link>
          ) : (
            <div aria-hidden className="hidden md:block" />
          )}
        </div>
      </div>
    </nav>
  );
}
