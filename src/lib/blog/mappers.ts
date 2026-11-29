/**
 * Convert Mongoose documents / lean objects into plain, JSON-serialisable
 * shapes. Everything that crosses into `unstable_cache`, a server component
 * or an API response goes through here so ObjectIds and Dates never leak.
 */

import type { IBlog } from "@/types";
import { sanitizeContentHtml } from "./content";
import type {
  AdminPost,
  AdminPostSummary,
  BlogSeo,
  CoverImage,
  PublicPost,
  PublicPostSummary,
} from "@/types/blog";

type Idish = { _id?: unknown; id?: unknown };

/** Lean or hydrated blog document — we only read from it. */
export type BlogLike = Partial<IBlog> & Idish;

const iso = (d: unknown): string | undefined =>
  d instanceof Date ? d.toISOString() : typeof d === "string" ? d : undefined;

export function idOf(doc: Idish): string {
  return String(doc._id ?? doc.id ?? "");
}

export function coverImageOf(doc: BlogLike): CoverImage | undefined {
  const url = doc.coverImage?.url || doc.featuredImage || "";
  if (!url) return undefined;
  return {
    url,
    alt: doc.coverImage?.alt ?? "",
    ...(doc.coverImage?.caption ? { caption: doc.coverImage.caption } : {}),
  };
}

export function seoOf(doc: BlogLike): BlogSeo {
  const seo = doc.seo ?? {};
  return {
    metaTitle: seo.metaTitle || undefined,
    metaDescription: seo.metaDescription || undefined,
    keywords: seo.keywords?.length ? [...seo.keywords] : undefined,
    canonicalUrl: seo.canonicalUrl || undefined,
    ogImage: seo.ogImage || undefined,
    noIndex: Boolean(seo.noIndex),
  };
}

/**
 * Body HTML with the legacy `content` field as a read-only fallback. Legacy
 * HTML never went through the pipeline, so sanitize it on the way out.
 */
export function bodyHtmlOf(doc: BlogLike): string {
  if (doc.contentHtml) return doc.contentHtml;
  return doc.content ? sanitizeContentHtml(doc.content) : "";
}

export function toPublicSummary(doc: BlogLike): PublicPostSummary {
  return {
    id: idOf(doc),
    title: doc.title ?? "",
    subtitle: doc.subtitle || undefined,
    slug: doc.slug ?? "",
    excerpt: doc.excerpt ?? "",
    coverImage: coverImageOf(doc),
    category: doc.category ?? "",
    tags: [...(doc.tags ?? [])],
    author: doc.author ?? "",
    featured: Boolean(doc.featured),
    readTime: doc.readTime ?? 0,
    wordCount: doc.wordCount ?? 0,
    views: doc.views ?? 0,
    likes: doc.likes ?? 0,
    publishedAt: iso(doc.publishedAt) ?? iso(doc.createdAt) ?? new Date(0).toISOString(),
    updatedAt: iso(doc.updatedAt) ?? new Date(0).toISOString(),
  };
}

export function toPublicPost(doc: BlogLike, opts: { includeStatus?: boolean } = {}): PublicPost {
  return {
    ...toPublicSummary(doc),
    contentHtml: bodyHtmlOf(doc),
    toc: [...(doc.toc ?? [])],
    seo: seoOf(doc),
    ...(opts.includeStatus ? { status: doc.status } : {}),
  };
}

export function toAdminSummary(doc: BlogLike): AdminPostSummary {
  return {
    id: idOf(doc),
    title: doc.title ?? "",
    subtitle: doc.subtitle || undefined,
    slug: doc.slug ?? "",
    excerpt: doc.excerpt ?? "",
    coverImage: coverImageOf(doc),
    category: doc.category ?? "",
    tags: [...(doc.tags ?? [])],
    status: doc.status ?? "draft",
    featured: Boolean(doc.featured),
    readTime: doc.readTime ?? 0,
    wordCount: doc.wordCount ?? 0,
    views: doc.views ?? 0,
    likes: doc.likes ?? 0,
    publishedAt: iso(doc.publishedAt),
    scheduledFor: iso(doc.scheduledFor),
    createdAt: iso(doc.createdAt) ?? new Date(0).toISOString(),
    updatedAt: iso(doc.updatedAt) ?? new Date(0).toISOString(),
    version: doc.version ?? 0,
    hasUnsavedDraft: doc.draftJson != null,
  };
}

export function toAdminPost(doc: BlogLike): AdminPost {
  return {
    ...toAdminSummary(doc),
    author: doc.author ?? "",
    contentJson: doc.contentJson ?? null,
    draftJson: doc.draftJson ?? null,
    toc: [...(doc.toc ?? [])],
    seo: seoOf(doc),
    previousSlugs: [...(doc.previousSlugs ?? [])],
    slugLocked: Boolean(doc.slugLocked),
    notifiedAt: iso(doc.notifiedAt),
  };
}

/** Fields the admin list needs — excludes the heavy body representations. */
export const ADMIN_LIST_PROJECTION =
  "title subtitle slug excerpt coverImage featuredImage category tags status featured readTime wordCount views likes publishedAt scheduledFor createdAt updatedAt version draftJson";

/** Public list projection. */
export const PUBLIC_LIST_PROJECTION =
  "title subtitle slug excerpt coverImage featuredImage category tags author featured readTime wordCount views likes publishedAt createdAt updatedAt";
