import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { PaginationMeta } from "@/types/blog";
import { pad2 } from "@/lib/blog/format";

export default function Pagination({
  pagination,
  hrefFor,
}: {
  pagination: PaginationMeta;
  hrefFor: (page: number) => string;
}) {
  if (pagination.totalPages <= 1) return null;
  const btn =
    "inline-flex min-h-11 items-center gap-2 border border-border px-4 button-cap text-foreground transition-colors hover:border-foreground";
  const disabled = "pointer-events-none opacity-40";
  return (
    <nav aria-label="Pagination" className="mt-10 flex items-center justify-between gap-4">
      <Link
        href={hrefFor(pagination.page - 1)}
        aria-disabled={!pagination.hasPrevPage}
        tabIndex={pagination.hasPrevPage ? 0 : -1}
        className={`${btn} ${pagination.hasPrevPage ? "" : disabled}`}
        rel="prev"
      >
        <ArrowLeft aria-hidden className="size-3.5" /> Newer
      </Link>
      <p className="micro-cap text-muted-foreground">
        Page <span className="text-foreground">{pad2(pagination.page)}</span> / {pad2(pagination.totalPages)}
      </p>
      <Link
        href={hrefFor(pagination.page + 1)}
        aria-disabled={!pagination.hasNextPage}
        tabIndex={pagination.hasNextPage ? 0 : -1}
        className={`${btn} ${pagination.hasNextPage ? "" : disabled}`}
        rel="next"
      >
        Older <ArrowRight aria-hidden className="size-3.5" />
      </Link>
    </nav>
  );
}
