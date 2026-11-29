import Link from "next/link";
import type { Taxonomy } from "@/types/blog";
import { labelize } from "@/lib/blog/format";

/** Category links + top tags. Current selection is shown inverted. */
export default function TaxonomyStrip({
  taxonomy,
  activeCategory,
  activeTag,
  maxTags = 12,
}: {
  taxonomy: Taxonomy;
  activeCategory?: string;
  activeTag?: string;
  maxTags?: number;
}) {
  if (taxonomy.categories.length === 0 && taxonomy.tags.length === 0) return null;
  const chip = (active: boolean) =>
    `inline-flex min-h-9 items-center gap-2 border px-3 micro-cap transition-colors ${
      active ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
    }`;

  return (
    <div className="flex flex-col gap-6">
      {taxonomy.categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-2 micro-cap text-ink-mute">Topics</span>
          <Link href="/blog" className={chip(!activeCategory && !activeTag)}>
            All
          </Link>
          {taxonomy.categories.map((c) => (
            <Link key={c.name} href={`/blog/category/${encodeURIComponent(c.name)}`} className={chip(c.name === activeCategory)}>
              {labelize(c.name)} <span className="opacity-60">{c.count}</span>
            </Link>
          ))}
        </div>
      )}
      {taxonomy.tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="micro-cap text-ink-mute">Tags</span>
          {taxonomy.tags.slice(0, maxTags).map((t) => (
            <Link
              key={t.name}
              href={`/blog/tag/${encodeURIComponent(t.name)}`}
              className={`micro-cap underline-offset-4 transition-colors hover:text-foreground hover:underline ${
                t.name === activeTag ? "text-foreground underline" : "text-muted-foreground"
              }`}
            >
              #{t.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
