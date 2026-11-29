/**
 * Email newsletter subscribers about a freshly published post. Fire-and-forget
 * from the publish route and the scheduler; never blocks the response.
 */

import Blog from "@/models/Blog";
import Newsletter from "@/models/Newsletter";
import { sendBlogNotification } from "@/services/email/service";
import { logError, logSuccess, logWarning } from "@/lib/utils/logger";
import type { IBlog } from "@/types";

interface SubscriberRow {
  _id: unknown;
  email: string;
  name?: string;
}

export async function countBlogSubscribers(): Promise<number> {
  return Newsletter.countDocuments({ status: "active", "preferences.blogUpdates": true });
}

export async function notifySubscribersOfPost(
  post: Pick<IBlog, "_id" | "title" | "excerpt" | "slug" | "author" | "publishedAt" | "readTime" | "tags" | "notifiedAt">
): Promise<{ sent: number; failed: number; skipped: boolean }> {
  if (post.notifiedAt) {
    return { sent: 0, failed: 0, skipped: true };
  }

  // Atomically claim the send before mailing anyone: only the caller whose
  // update flips `notifiedAt` from unset proceeds, so the publish route and the
  // scheduler (or two processes) racing on one post can't both blast the list.
  // Claiming first also means a crash mid-way can't cause a second blast later.
  const claim = await Blog.updateOne(
    { _id: post._id, notifiedAt: null },
    { $set: { notifiedAt: new Date(), pendingNotify: false } }
  );
  if (claim.modifiedCount !== 1) {
    return { sent: 0, failed: 0, skipped: true };
  }

  const subscribers = await Newsletter.find({ status: "active", "preferences.blogUpdates": true })
    .select("email name")
    .lean<SubscriberRow[]>();

  if (subscribers.length === 0) {
    return { sent: 0, failed: 0, skipped: false };
  }

  let sent = 0;
  let failed = 0;
  for (const sub of subscribers) {
    try {
      const result = await sendBlogNotification({
        to: sub.email,
        blogPost: {
          title: post.title,
          excerpt: post.excerpt,
          slug: post.slug,
          author: post.author,
          publishedAt: post.publishedAt ?? new Date(),
          readTime: post.readTime,
          tags: post.tags,
        },
        subscriber: { name: sub.name, subscriberId: String(sub._id) },
      });
      // The provider reports failures in the result rather than throwing.
      if (result && result.success === false) throw new Error(result.error || "send failed");
      sent += 1;
    } catch (error) {
      failed += 1;
      logError(error, { context: "notifySubscribersOfPost", email: sub.email, postId: String(post._id) });
    }
  }

  if (failed) logWarning("Some blog notifications failed", { sent, failed, postId: String(post._id) });
  else logSuccess("Blog notifications sent", { sent, postId: String(post._id) });

  return { sent, failed, skipped: false };
}

/** Run notification in the background; errors are logged, never thrown. */
export function notifyInBackground(post: Parameters<typeof notifySubscribersOfPost>[0]): void {
  notifySubscribersOfPost(post).catch((error) =>
    logError(error, { context: "notifyInBackground", postId: String(post._id) })
  );
}
