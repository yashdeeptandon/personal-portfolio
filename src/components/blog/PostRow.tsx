import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import type { PublicPostSummary } from "@/types/blog";
import { formatDate, labelize, pad2, readTimeLabel } from "@/lib/blog/format";

/**
 * Editorial list row — index, date and category on the left, title/excerpt in
 * the middle, reading time + "Read" on the right. Cover thumbnail optional.
 */
export default function PostRow({
  post,
  index,
  showImage = true,
}: {
  post: PublicPostSummary;
  index: number;
  showImage?: boolean;
}) {
  return (
    <li className="border-b border-border">
      <Link
        href={`/blog/${post.slug}`}
        className="group grid grid-cols-1 gap-4 py-8 transition-colors duration-300 md:grid-cols-[160px_1fr_auto] md:gap-10 md:py-10"
      >
        <div className="flex flex-row flex-wrap gap-x-4 gap-y-1 micro-cap text-muted-foreground md:flex-col">
          <span className="text-foreground">{pad2(index + 1)}</span>
          <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
          {post.category && <span>{labelize(post.category)}</span>}
        </div>

        <div className="flex min-w-0 gap-6">
          {showImage && post.coverImage && (
            <div className="relative hidden aspect-[4/3] w-36 shrink-0 overflow-hidden border border-border sm:block">
              <Image
                src={post.coverImage.url}
                alt=""
                fill
                sizes="144px"
                className="object-cover grayscale transition-[filter,transform] duration-700 ease-out-expo group-hover:scale-[1.03] group-hover:grayscale-0"
              />
            </div>
          )}
          <div className="min-w-0">
            <h3 className="display-md text-foreground underline-offset-[6px] group-hover:underline">{post.title}</h3>
            {post.excerpt && <p className="mt-3 max-w-3xl text-muted-foreground line-clamp-2">{post.excerpt}</p>}
            {post.tags.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 micro-cap text-ink-mute" aria-label="Tags">
                {post.tags.slice(0, 3).map((tag) => (
                  <li key={tag}>#{tag}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-6 md:flex-col md:items-end md:justify-between">
          <span className="micro-cap text-muted-foreground">{readTimeLabel(post.readTime)}</span>
          <span className="inline-flex items-center gap-2 button-cap text-foreground">
            <span className="sr-only md:not-sr-only">Read</span>
            <ArrowRight aria-hidden className="size-4 transition-transform duration-300 ease-out-expo group-hover:translate-x-1.5" />
          </span>
        </div>
      </Link>
    </li>
  );
}
