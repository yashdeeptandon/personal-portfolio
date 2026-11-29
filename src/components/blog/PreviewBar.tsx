import Link from "next/link";
import type { BlogStatus } from "@/types/blog";

export default function PreviewBar({ id, status }: { id: string; status: BlogStatus }) {
  return (
    <div className="fixed inset-x-0 top-0 z-[80] border-b border-foreground bg-foreground text-background">
      <div className="container-x flex min-h-10 flex-wrap items-center justify-between gap-x-6 gap-y-1 py-1.5 micro-cap">
        <span className="inline-flex items-center gap-3">
          <span aria-hidden className="block size-2 bg-background animate-blink" />
          Preview — {status}. Only you can see this page.
        </span>
        <Link href={`/admin/blog/${id}`} className="underline underline-offset-4">
          Back to editor
        </Link>
      </div>
    </div>
  );
}
