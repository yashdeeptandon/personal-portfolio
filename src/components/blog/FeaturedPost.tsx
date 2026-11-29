import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import type { PublicPostSummary } from "@/types/blog";
import { formatDate, labelize, readTimeLabel } from "@/lib/blog/format";

/** Lead story: cover on the left, oversized title on the right. */
export default function FeaturedPost({ post }: { post: PublicPostSummary }) {
  return (
    <Link
      href={`/blog/${post.slug}`}
      className="group grid grid-cols-1 gap-8 border-y border-foreground py-10 lg:grid-cols-12 lg:gap-12 lg:py-14"
    >
      {post.coverImage ? (
        <div className="relative aspect-[16/10] overflow-hidden border border-border lg:col-span-6">
          <Image
            src={post.coverImage.url}
            alt={post.coverImage.alt}
            fill
            priority
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover grayscale transition-[filter,transform] duration-700 ease-out-expo group-hover:scale-[1.02] group-hover:grayscale-0"
          />
        </div>
      ) : (
        <div aria-hidden className="hidden aspect-[16/10] border border-dashed border-border lg:col-span-6 lg:block" />
      )}

      <div className="flex flex-col lg:col-span-6">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 micro-cap text-muted-foreground">
          <span className="text-foreground">Featured</span>
          <span aria-hidden className="h-px w-6 bg-foreground" />
          {post.category && <span>{labelize(post.category)}</span>}
          <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
          <span>{readTimeLabel(post.readTime)}</span>
        </div>
        <h3 className="mt-6 display-lg text-foreground underline-offset-[8px] group-hover:underline">{post.title}</h3>
        {(post.subtitle || post.excerpt) && (
          <p className="mt-5 max-w-xl body-lg text-muted-foreground line-clamp-3">{post.subtitle || post.excerpt}</p>
        )}
        <span className="mt-auto inline-flex items-center gap-3 pt-8 button-cap text-foreground">
          Read article
          <ArrowRight aria-hidden className="size-4 transition-transform duration-300 ease-out-expo group-hover:translate-x-1.5" />
        </span>
      </div>
    </Link>
  );
}
