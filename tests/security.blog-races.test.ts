/**
 * Race regressions for blog publishing side-effects:
 *  - two callers notifying for the same post (publish route + scheduler, or
 *    two processes) must send one email per subscriber, not two;
 *  - the scheduler must not republish a post the admin unpublished between
 *    its find() and its write.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const { sendBlogNotification } = vi.hoisted(() => ({ sendBlogNotification: vi.fn() }));
vi.mock("@/services/email/service", () => ({ sendBlogNotification }));

import { clearTestDb, startTestDb, stopTestDb } from "./helpers/db";
import { readyPostInput } from "./fixtures";
import Blog from "@/models/Blog";
import Newsletter from "@/models/Newsletter";
import { schedulePost } from "@/lib/blog/publish";
import { notifySubscribersOfPost } from "@/services/blog/notify";
import { publishDueScheduledPosts } from "@/services/blog/scheduler";

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(async () => {
  await clearTestDb();
  vi.restoreAllMocks();
  sendBlogNotification.mockReset();
});

describe("blog notification fan-out", () => {
  it("sends once per subscriber even when two callers race on the same post", async () => {
    sendBlogNotification.mockResolvedValue({ success: true });
    await Newsletter.create([
      { email: "a@example.com", status: "active" },
      { email: "b@example.com", status: "active" },
    ]);
    const post = new Blog(readyPostInput({ title: "Racy Post" }));
    await post.save();
    // Both callers hold the same stale in-memory doc (notifiedAt unset).
    const stale = post.toObject();

    const [r1, r2] = await Promise.all([notifySubscribersOfPost(stale), notifySubscribersOfPost(stale)]);

    expect(sendBlogNotification).toHaveBeenCalledTimes(2);
    expect([r1.skipped, r2.skipped].sort()).toEqual([false, true]);
    expect((await Blog.findById(post._id).lean())?.notifiedAt).toBeTruthy();
  });

  it("never emails unsubscribed subscribers", async () => {
    sendBlogNotification.mockResolvedValue({ success: true });
    await Newsletter.create([
      { email: "in@example.com", status: "active" },
      { email: "out@example.com", status: "unsubscribed" },
    ]);
    const post = new Blog(readyPostInput({ title: "Audience Post" }));
    await post.save();
    await notifySubscribersOfPost(post.toObject());
    expect(sendBlogNotification.mock.calls.map(([p]) => p.to)).toEqual(["in@example.com"]);
  });
});

describe("blog scheduler", () => {
  it("does not republish a post that was unpublished after the scheduler loaded it", async () => {
    const doc = new Blog(readyPostInput({ title: "Changed Mind" }));
    await doc.save();
    await schedulePost(doc, { scheduledFor: new Date(Date.now() + 60_000) });

    // Scheduler loads the due post...
    const staleDue = await Blog.find({ status: "scheduled" });
    // ...then the admin moves it back to draft before the scheduler writes.
    await Blog.updateOne({ _id: doc._id }, { $set: { status: "draft" }, $unset: { scheduledFor: "" } });
    vi.spyOn(Blog, "find").mockReturnValueOnce(Promise.resolve(staleDue) as never);

    const flipped = await publishDueScheduledPosts(new Date(Date.now() + 120_000));

    expect(flipped).toEqual([]);
    expect((await Blog.findById(doc._id).lean<{ status: string }>())?.status).toBe("draft");
  });
});
