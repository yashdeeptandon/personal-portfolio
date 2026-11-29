/**
 * Publishing workflow: promote drafts, enforce readiness, change status,
 * duplicate, and invalidate caches. Every mutation goes through a loaded
 * document + `save()` so model hooks (slug, publishedAt, version) run.
 */

import { revalidatePath, revalidateTag } from "next/cache";
import type { HydratedDocument } from "mongoose";
import type { IBlog } from "@/types";
import Blog from "@/models/Blog";
import { deriveContent, isEmptyDoc } from "./content";
import { BLOG_TAG, postTag } from "./queries";
import { ensureUniqueSlug } from "./slug";
import { logError, logSuccess } from "@/lib/utils/logger";

export type BlogDoc = HydratedDocument<IBlog>;

export class PublishBlockedError extends Error {
  blockers: string[];
  constructor(blockers: string[]) {
    super("Post is not ready to publish");
    this.name = "PublishBlockedError";
    this.blockers = blockers;
  }
}

export const EXCERPT_MIN = 20;

/** Human-readable reasons a post can't go live yet. Empty array = ready. */
export function getPublishBlockers(doc: BlogDoc): string[] {
  const blockers: string[] = [];
  const body = doc.draftJson ?? doc.contentJson;
  if (!doc.title?.trim()) blockers.push("Add a title");
  if (isEmptyDoc(body)) blockers.push("Write some content");
  if (!doc.excerpt || doc.excerpt.trim().length < EXCERPT_MIN) {
    blockers.push(`Add an excerpt (at least ${EXCERPT_MIN} characters)`);
  }
  if (!doc.category?.trim()) blockers.push("Choose a category");
  if (doc.coverImage?.url && !doc.coverImage.alt?.trim()) {
    blockers.push("Add alt text for the cover image");
  }
  return blockers;
}

/**
 * Fold the autosaved draft into the live body and recompute every derived
 * field. No-op when there is no pending draft and content already exists.
 */
export function promoteDraft(doc: BlogDoc): void {
  const source = doc.draftJson ?? doc.contentJson;
  const derived = deriveContent(source);
  doc.contentJson = source ?? null;
  doc.markModified("contentJson");
  doc.contentHtml = derived.html;
  doc.contentText = derived.text;
  doc.wordCount = derived.wordCount;
  doc.readTime = derived.readTime;
  doc.toc = derived.toc;
  doc.draftJson = null;
  doc.markModified("draftJson");
}

/** Invalidate public caches for the given slugs (safe outside request scope). */
export function revalidateBlog(slugs: Array<string | undefined | null> = []): void {
  try {
    revalidateTag(BLOG_TAG);
    for (const s of slugs) if (s) revalidateTag(postTag(s));
    revalidatePath("/sitemap.xml");
    revalidatePath("/blog/feed.xml");
  } catch (error) {
    // Outside a request (e.g. the scheduler) Next may refuse; the time-based
    // `revalidate` on the cached queries covers that case.
    logError(error, { context: "revalidateBlog", slugs });
  }
}

export async function savePost(doc: BlogDoc): Promise<BlogDoc> {
  promoteDraft(doc);
  await doc.save();
  if (doc.status === "published") revalidateBlog([doc.slug, ...doc.previousSlugs]);
  return doc;
}

export async function publishPost(doc: BlogDoc, opts: { notify?: boolean } = {}): Promise<BlogDoc> {
  const blockers = getPublishBlockers(doc);
  if (blockers.length) throw new PublishBlockedError(blockers);
  promoteDraft(doc);
  doc.status = "published";
  if (!doc.publishedAt) doc.publishedAt = new Date();
  doc.scheduledFor = undefined;
  doc.pendingNotify = Boolean(opts.notify) && !doc.notifiedAt;
  await doc.save();
  revalidateBlog([doc.slug, ...doc.previousSlugs]);
  logSuccess("Blog post published", { id: String(doc._id), slug: doc.slug });
  return doc;
}

export async function schedulePost(
  doc: BlogDoc,
  opts: { scheduledFor: Date; notify?: boolean }
): Promise<BlogDoc> {
  const blockers = getPublishBlockers(doc);
  if (blockers.length) throw new PublishBlockedError(blockers);
  promoteDraft(doc);
  doc.status = "scheduled";
  doc.scheduledFor = opts.scheduledFor;
  doc.publishedAt = undefined;
  doc.slugLocked = true;
  doc.pendingNotify = Boolean(opts.notify) && !doc.notifiedAt;
  await doc.save();
  revalidateBlog([doc.slug]);
  return doc;
}

export async function unpublishPost(doc: BlogDoc): Promise<BlogDoc> {
  const wasLive = doc.status === "published";
  doc.status = "draft";
  doc.scheduledFor = undefined;
  doc.pendingNotify = false;
  await doc.save();
  if (wasLive) revalidateBlog([doc.slug, ...doc.previousSlugs]);
  return doc;
}

export async function archivePost(doc: BlogDoc): Promise<BlogDoc> {
  const wasLive = doc.status === "published";
  doc.status = "archived";
  doc.scheduledFor = undefined;
  doc.pendingNotify = false;
  await doc.save();
  if (wasLive) revalidateBlog([doc.slug, ...doc.previousSlugs]);
  return doc;
}

export async function duplicatePost(doc: BlogDoc): Promise<BlogDoc> {
  const base = `${doc.slug || "post"}-copy`;
  const slug = await ensureUniqueSlug(Blog, base);
  const copy = new Blog({
    title: `Copy of ${doc.title}`.slice(0, 200),
    subtitle: doc.subtitle,
    slug,
    slugLocked: false,
    excerpt: doc.excerpt,
    coverImage: doc.coverImage ?? null,
    tags: [...doc.tags],
    category: doc.category,
    featured: false,
    status: "draft",
    author: doc.author,
    contentJson: null,
    draftJson: doc.draftJson ?? doc.contentJson ?? null,
    seo: {
      metaTitle: doc.seo?.metaTitle,
      metaDescription: doc.seo?.metaDescription,
      keywords: [...(doc.seo?.keywords ?? [])],
      noIndex: doc.seo?.noIndex ?? false,
    },
  });
  await copy.save();
  return copy;
}

/**
 * Apply a manual slug change. Returns `false` (and leaves the doc untouched)
 * when the requested slug belongs to another post.
 */
export async function applySlugChange(doc: BlogDoc, requested: string): Promise<boolean> {
  if (requested === doc.slug) return true;
  const unique = await ensureUniqueSlug(Blog, requested, String(doc._id));
  if (unique !== requested) return false;
  const old = doc.slug;
  const everPublished = Boolean(doc.publishedAt) || doc.status === "published";
  if (old && everPublished && !doc.previousSlugs.includes(old)) {
    doc.previousSlugs.push(old);
  }
  doc.previousSlugs = doc.previousSlugs.filter((s) => s !== requested);
  doc.slug = requested;
  doc.slugLocked = true;
  return true;
}
