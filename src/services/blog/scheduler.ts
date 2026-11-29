/**
 * Flips `scheduled` posts to `published` once their time arrives. Runs as a
 * `setInterval` from `src/instrumentation.ts` — this app is a single
 * long-running Node process, so the ticker survives for the process lifetime.
 */

import dbConnect from "@/lib/db/connection";
import Blog from "@/models/Blog";
import { revalidateBlog } from "@/lib/blog/publish";
import { logError, logStartup, logSuccess, logWarning } from "@/lib/utils/logger";
import { notifyInBackground } from "./notify";

export const BLOG_SCHEDULER_INTERVAL_MS = 60_000;

let started = false;
let running = false;

/** Publish every scheduled post whose time has come. Returns the slugs flipped. */
export async function publishDueScheduledPosts(now = new Date()): Promise<string[]> {
  await dbConnect();
  const due = await Blog.find({ status: "scheduled", scheduledFor: { $lte: now } });
  const flipped: string[] = [];

  for (const doc of due) {
    try {
      const publishedAt = doc.scheduledFor ?? now;
      const shouldNotify = doc.pendingNotify;
      // Conditional flip: if the admin unpublished or rescheduled the post
      // after the find() above, this matches nothing and the post stays put.
      // (Mirrors the pre-save hook's publish side-effects.)
      const res = await Blog.updateOne(
        { _id: doc._id, status: "scheduled", scheduledFor: { $lte: now } },
        {
          $set: {
            status: "published",
            publishedAt,
            slugLocked: true,
            pendingNotify: false,
            version: (doc.version ?? 0) + 1,
          },
          $unset: { scheduledFor: "" },
        }
      );
      if (res.modifiedCount !== 1) continue;
      doc.status = "published";
      doc.publishedAt = publishedAt;
      flipped.push(doc.slug);
      if (shouldNotify) notifyInBackground(doc);
    } catch (error) {
      logError(error, { context: "publishDueScheduledPosts", id: String(doc._id) });
    }
  }

  if (flipped.length) {
    revalidateBlog(flipped);
    logSuccess("Scheduled blog posts published", { slugs: flipped });
  }
  return flipped;
}

/**
 * Bring the `blogs` collection's indexes in line with the schema. MongoDB
 * allows a single text index per collection, so the legacy
 * `title/content/excerpt/tags/category` text index must be dropped before the
 * weighted `blog_text` index (which covers `contentText`) can be created.
 * Safe to run on every boot; a no-op when already in sync.
 */
export async function syncBlogIndexes(): Promise<void> {
  try {
    await dbConnect();
    const dropped = await Blog.syncIndexes();
    if (dropped.length) logWarning("Dropped stale blog indexes", { dropped });
    logStartup("Blog indexes in sync");
  } catch (error) {
    logError(error, { context: "syncBlogIndexes" });
  }
}

export function startBlogScheduler(): void {
  if (started) return;
  started = true;
  logStartup("Blog scheduler started", { intervalMs: BLOG_SCHEDULER_INTERVAL_MS });
  void syncBlogIndexes();

  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await publishDueScheduledPosts();
    } catch (error) {
      logError(error, { context: "blog scheduler tick" });
    } finally {
      running = false;
    }
  };

  // Catch up right away, then every minute.
  void tick();
  setInterval(tick, BLOG_SCHEDULER_INTERVAL_MS);
}
