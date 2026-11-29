import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { clearTestDb, startTestDb, stopTestDb } from "./helpers/db";
import { readyPostInput } from "./fixtures";
import Blog from "@/models/Blog";
import { schedulePost } from "@/lib/blog/publish";
import { publishDueScheduledPosts } from "@/services/blog/scheduler";

vi.mock("@/services/blog/notify", () => ({
  notifyInBackground: vi.fn(),
  countBlogSubscribers: vi.fn().mockResolvedValue(0),
}));

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearTestDb);

describe("blog scheduler", () => {
  it("publishes only posts whose time has come", async () => {
    const due = new Blog(readyPostInput({ title: "Due" }));
    await due.save();
    await schedulePost(due, { scheduledFor: new Date(Date.now() + 60_000) });

    const later = new Blog(readyPostInput({ title: "Later" }));
    await later.save();
    await schedulePost(later, { scheduledFor: new Date(Date.now() + 3_600_000) });

    const flipped = await publishDueScheduledPosts(new Date(Date.now() + 120_000));
    expect(flipped).toEqual(["due"]);

    const d = await Blog.findById(due._id).lean();
    expect(d?.status).toBe("published");
    expect(d?.publishedAt?.getTime()).toBe(due.scheduledFor!.getTime());
    expect(d?.scheduledFor).toBeUndefined();

    const l = await Blog.findById(later._id).lean();
    expect(l?.status).toBe("scheduled");

    expect(await publishDueScheduledPosts(new Date(Date.now() + 120_000))).toEqual([]);
  });
});
