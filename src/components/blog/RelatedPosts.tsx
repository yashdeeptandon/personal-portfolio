import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { PublicPostSummary } from "@/types/blog";
import { labelize, readTimeLabel } from "@/lib/blog/format";

export default function RelatedPosts({ posts, index = "03" }: { posts: PublicPostSummary[]; index?: string }) {
  if (posts.length === 0) return null;
  return (
    <section aria-labelledby="related-heading" className="border-t border-border">
      <div className="container-x py-16 md:py-24">
        <div className="mb-8 flex items-baseline justify-between gap-4">
          <h2 id="related-heading" className="micro-cap text-foreground">
            {index} — Keep Reading
          </h2>
          <Link href="/blog" className="micro-cap text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            All articles
          </Link>
        </div>
        <div className={`hairline-grid grid-cols-1 ${posts.length >= 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
          {posts.map((p) => (
            <Link
              key={p.id}
              href={`/blog/${p.slug}`}
              className="group flex flex-col gap-4 p-6 transition-colors duration-300 hover:bg-surface md:p-8"
            >
              <div className="flex flex-wrap items-center gap-x-4 micro-cap text-muted-foreground">
                {p.category && <span className="text-foreground">{labelize(p.category)}</span>}
                <span>{readTimeLabel(p.readTime)}</span>
              </div>
              <h3 className="display-md text-foreground">{p.title}</h3>
              {p.excerpt && <p className="text-muted-foreground line-clamp-3">{p.excerpt}</p>}
              <span className="mt-auto inline-flex items-center gap-2 pt-2 button-cap text-foreground">
                Read
                <ArrowRight aria-hidden className="size-4 transition-transform duration-300 group-hover:translate-x-1.5" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
