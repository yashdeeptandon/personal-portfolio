/**
 * Public read model. Server components and public API routes call these;
 * results are plain JSON (via mappers) and cached with `unstable_cache`
 * under the `blog` tag (and `blog:<slug>` for single posts). Admin mutations
 * call `revalidateBlog()` so changes show up immediately; the time-based
 * `revalidate` is a safety net (and what makes scheduled posts appear if tag
 * revalidation is unavailable from the background ticker).
 */

import { unstable_cache } from "next/cache";
import mongoose from "mongoose";
import dbConnect from "@/lib/db/connection";
import Blog from "@/models/Blog";
import { createPaginationMeta } from "@/lib/utils/response";
import { deriveContent } from "./content";
import { isValidSlug } from "./slug";
import {
  PUBLIC_LIST_PROJECTION,
  toPublicPost,
  toPublicSummary,
  type BlogLike,
} from "./mappers";
import type {
  PublicListResult,
  PublicPost,
  PublicPostSummary,
  PublicSort,
  Taxonomy,
} from "@/types/blog";

export const BLOG_TAG = "blog";
export const postTag = (slug: string) => `blog:${slug}`;

const LIST_REVALIDATE = 120;
const POST_REVALIDATE = 300;

export const PUBLIC_LIST_MAX = 50;

export interface ListOptions {
  page?: number;
  limit?: number;
  q?: string;
  category?: string;
  tag?: string;
  sort?: PublicSort;
  featured?: boolean;
}

function publishedFilter(now = new Date()): Record<string, unknown> {
  return { status: "published", publishedAt: { $lte: now } };
}

type SortSpec = Record<string, 1 | -1 | { $meta: string }>;

function sortFor(sort: PublicSort | undefined, hasQuery: boolean): SortSpec {
  if (hasQuery) return { score: { $meta: "textScore" }, publishedAt: -1 };
  switch (sort) {
    case "oldest":
      return { publishedAt: 1 };
    case "popular":
      return { views: -1, publishedAt: -1 };
    default:
      return { publishedAt: -1 };
  }
}

async function listPublished(opts: ListOptions): Promise<PublicListResult> {
  await dbConnect();
  const page = Math.max(1, opts.page ?? 1);
  const limit = Math.min(PUBLIC_LIST_MAX, Math.max(1, opts.limit ?? 10));
  const q = opts.q?.trim();

  const filter: Record<string, unknown> = publishedFilter();
  if (opts.category) filter.category = opts.category.toLowerCase();
  if (opts.tag) filter.tags = opts.tag.toLowerCase();
  if (opts.featured) filter.featured = true;
  if (q) filter.$text = { $search: q };

  const projection = q ? { score: { $meta: "textScore" } } : undefined;

  const [total, docs] = await Promise.all([
    Blog.countDocuments(filter),
    Blog.find(filter, projection)
      .select(PUBLIC_LIST_PROJECTION)
      .sort(sortFor(opts.sort, Boolean(q)))
      .skip((page - 1) * limit)
      .limit(limit)
      .lean<BlogLike[]>(),
  ]);

  return {
    posts: docs.map(toPublicSummary),
    pagination: createPaginationMeta(page, limit, total),
  };
}

const getPublishedPostsCached = unstable_cache(
  async (opts: ListOptions) => listPublished(opts),
  ["blog-list"],
  { tags: [BLOG_TAG], revalidate: LIST_REVALIDATE }
);

/**
 * Cached for the small, bounded key space (pages, real category/tag slugs).
 * Free-text search and non-slug filters bypass the cache so arbitrary visitor
 * input can't mint unlimited cache entries.
 */
export function getPublishedPosts(opts: ListOptions) {
  const cacheable =
    !opts.q &&
    (!opts.category || isValidSlug(opts.category)) &&
    (!opts.tag || isValidSlug(opts.tag)) &&
    (opts.page ?? 1) <= 50;
  return cacheable ? getPublishedPostsCached(opts) : listPublished(opts);
}

export const getFeaturedPosts = unstable_cache(
  async (limit = 3): Promise<PublicPostSummary[]> => {
    await dbConnect();
    const docs = await Blog.find({ ...publishedFilter(), featured: true })
      .select(PUBLIC_LIST_PROJECTION)
      .sort({ publishedAt: -1 })
      .limit(limit)
      .lean<BlogLike[]>();
    return docs.map(toPublicSummary);
  },
  ["blog-featured"],
  { tags: [BLOG_TAG], revalidate: LIST_REVALIDATE }
);

export type SlugLookup =
  | { kind: "post"; post: PublicPost }
  | { kind: "redirect"; slug: string }
  | { kind: "missing" };

async function lookupSlug(slug: string): Promise<SlugLookup> {
  await dbConnect();
  const doc = await Blog.findOne({ ...publishedFilter(), slug }).lean<BlogLike>();
  if (doc) return { kind: "post", post: toPublicPost(doc) };

  const moved = await Blog.findOne({ ...publishedFilter(), previousSlugs: slug })
    .select("slug")
    .lean<{ slug: string }>();
  if (moved?.slug) return { kind: "redirect", slug: moved.slug };

  return { kind: "missing" };
}

/** Cached per slug so a single post's revalidation doesn't thrash the list cache. */
export function getPostBySlug(slug: string): Promise<SlugLookup> {
  // Never mint a cache entry (or hit the DB) for input that can't be a slug.
  if (!isValidSlug(slug)) return Promise.resolve({ kind: "missing" });
  return unstable_cache(() => lookupSlug(slug), ["blog-post", slug], {
    tags: [BLOG_TAG, postTag(slug)],
    revalidate: POST_REVALIDATE,
  })();
}

export const getRelatedPosts = unstable_cache(
  async (postId: string, category: string, tags: string[], limit = 3): Promise<PublicPostSummary[]> => {
    await dbConnect();
    const or: Record<string, unknown>[] = [];
    if (category) or.push({ category });
    if (tags.length) or.push({ tags: { $in: tags } });
    if (!or.length) return [];

    const docs = await Blog.find({
      ...publishedFilter(),
      _id: { $ne: new mongoose.Types.ObjectId(postId) },
      $or: or,
    })
      .select(PUBLIC_LIST_PROJECTION)
      .sort({ publishedAt: -1 })
      .limit(limit * 3)
      .lean<BlogLike[]>();

    const tagSet = new Set(tags);
    const scored = docs
      .map((d) => {
        const shared = (d.tags ?? []).filter((t) => tagSet.has(t)).length;
        const score = shared * 2 + (d.category === category ? 3 : 0);
        return { d, score };
      })
      .sort((a, b) => b.score - a.score || (b.d.publishedAt?.valueOf() ?? 0) - (a.d.publishedAt?.valueOf() ?? 0));

    return scored.slice(0, limit).map(({ d }) => toPublicSummary(d));
  },
  ["blog-related"],
  { tags: [BLOG_TAG], revalidate: POST_REVALIDATE }
);

export const getAdjacentPosts = unstable_cache(
  async (publishedAtIso: string, postId: string) => {
    await dbConnect();
    const at = new Date(publishedAtIso);
    const notSelf = { _id: { $ne: new mongoose.Types.ObjectId(postId) } };
    const [prev, next] = await Promise.all([
      Blog.findOne({ ...publishedFilter(), ...notSelf, publishedAt: { $lt: at } })
        .select(PUBLIC_LIST_PROJECTION)
        .sort({ publishedAt: -1 })
        .lean<BlogLike | null>(),
      Blog.findOne({ ...publishedFilter(), ...notSelf, publishedAt: { $gt: at, $lte: new Date() } })
        .select(PUBLIC_LIST_PROJECTION)
        .sort({ publishedAt: 1 })
        .lean<BlogLike | null>(),
    ]);
    return {
      previous: prev ? toPublicSummary(prev) : null,
      next: next ? toPublicSummary(next) : null,
    };
  },
  ["blog-adjacent"],
  { tags: [BLOG_TAG], revalidate: POST_REVALIDATE }
);

export const getTaxonomy = unstable_cache(
  async (): Promise<Taxonomy> => {
    await dbConnect();
    const match = { $match: publishedFilter() };
    const [categories, tags] = await Promise.all([
      Blog.aggregate<{ _id: string; count: number }>([
        match,
        { $match: { category: { $nin: ["", null] } } },
        { $group: { _id: "$category", count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
      ]),
      Blog.aggregate<{ _id: string; count: number }>([
        match,
        { $unwind: "$tags" },
        { $group: { _id: "$tags", count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
      ]),
    ]);
    return {
      categories: categories.map((c) => ({ name: c._id, count: c.count })),
      tags: tags.map((t) => ({ name: t._id, count: t.count })),
    };
  },
  ["blog-taxonomy"],
  { tags: [BLOG_TAG], revalidate: LIST_REVALIDATE }
);

export interface FeedEntry {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  tags: string[];
  author: string;
  publishedAt: string;
  updatedAt: string;
  coverImage?: string;
}

/** Every published post — for sitemap and RSS. Capped to keep the feed sane. */
export const getAllPublishedForFeed = unstable_cache(
  async (limit = 500): Promise<FeedEntry[]> => {
    await dbConnect();
    const docs = await Blog.find(publishedFilter())
      .select("slug title excerpt category tags author publishedAt updatedAt coverImage featuredImage")
      .sort({ publishedAt: -1 })
      .limit(limit)
      .lean<BlogLike[]>();
    return docs.map((d) => {
      const s = toPublicSummary(d);
      return {
        slug: s.slug,
        title: s.title,
        excerpt: s.excerpt,
        category: s.category,
        tags: s.tags,
        author: s.author,
        publishedAt: s.publishedAt,
        updatedAt: s.updatedAt,
        coverImage: s.coverImage?.url,
      };
    });
  },
  ["blog-feed"],
  { tags: [BLOG_TAG], revalidate: LIST_REVALIDATE }
);

/**
 * Admin preview: any status, by slug or id, never cached. Callers MUST verify
 * the session before using this.
 */
export async function getPostForPreview(slugOrId: string): Promise<PublicPost | null> {
  await dbConnect();
  const byId = mongoose.Types.ObjectId.isValid(slugOrId) && /^[0-9a-f]{24}$/i.test(slugOrId);
  const doc = await Blog.findOne(byId ? { _id: slugOrId } : { slug: slugOrId }).lean<BlogLike | null>();
  if (!doc) return null;
  const post = toPublicPost(doc, { includeStatus: true });
  // Preview what is being written: derive the unsaved draft on the fly.
  if (doc.draftJson) {
    try {
      const derived = deriveContent(doc.draftJson);
      post.contentHtml = derived.html;
      post.toc = derived.toc;
      post.readTime = derived.readTime;
      post.wordCount = derived.wordCount;
    } catch {
      // fall back to the last promoted body
    }
  }
  return post;
}
