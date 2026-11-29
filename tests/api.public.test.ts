import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { asAdmin } from "./helpers/auth";

import { clearTestDb, startTestDb, stopTestDb } from "./helpers/db";
import { makeRequest, params, json } from "./helpers/request";
import { readyPostInput } from "./fixtures";
import Blog from "@/models/Blog";
import { publishPost } from "@/lib/blog/publish";
import { getPostBySlug, getRelatedPosts, getAdjacentPosts, getTaxonomy } from "@/lib/blog/queries";

import { GET as listGET } from "@/app/api/blog/route";
import { GET as postGET } from "@/app/api/blog/[slug]/route";
import { POST as viewPOST } from "@/app/api/blog/[slug]/view/route";
import { GET as likeGET, POST as likePOST } from "@/app/api/blog/[slug]/like/route";

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearTestDb);
asAdmin();

async function seed(input: Record<string, unknown>, publish = true, publishedAt?: Date) {
  const { draftJson, ...rest } = readyPostInput(input);
  const doc = new Blog({ ...rest, draftJson });
  await doc.save();
  if (publish) {
    await publishPost(doc);
    if (publishedAt) {
      doc.publishedAt = publishedAt;
      await doc.save();
    }
  }
  return doc;
}

describe("public blog API", () => {
  it("lists only published posts, newest first", async () => {
    await seed({ title: "Old", category: "react" }, true, new Date("2024-01-01"));
    await seed({ title: "New", category: "react" }, true, new Date("2024-02-01"));
    await seed({ title: "Draft" }, false);
    await seed({ title: "Future" }, true, new Date(Date.now() + 86_400_000));

    const res = await json(await listGET(makeRequest("/api/blog")));
    expect(res.data.map((p: { title: string }) => p.title)).toEqual(["New", "Old"]);
    expect(res.data[0]).not.toHaveProperty("contentHtml");
    expect(res.data[0]).not.toHaveProperty("status");
  });

  it("filters by category and tag, searches text", async () => {
    await seed({ title: "React Hooks", category: "react", tags: ["hooks"] });
    await seed({ title: "Node Streams", category: "nodejs", tags: ["streams"] });

    expect((await json(await listGET(makeRequest("/api/blog?category=nodejs")))).data).toHaveLength(1);
    expect((await json(await listGET(makeRequest("/api/blog?tag=HOOKS")))).data[0].title).toBe("React Hooks");
    expect((await json(await listGET(makeRequest("/api/blog?q=streams")))).data[0].title).toBe("Node Streams");
  });

  it("returns a published post by slug and hides drafts", async () => {
    await seed({ title: "Visible" });
    await seed({ title: "Hidden" }, false);
    const ok = await postGET(makeRequest("/x"), params({ slug: "visible" }));
    expect(ok.status).toBe(200);
    const body = (await json(ok)).data;
    expect(body.contentHtml).toContain("<h2");
    expect(body.toc).toHaveLength(1);
    expect((await postGET(makeRequest("/x"), params({ slug: "hidden" }))).status).toBe(404);
    expect((await postGET(makeRequest("/x"), params({ slug: "../etc" }))).status).toBe(404);
  });

  it("resolves previous slugs to a redirect", async () => {
    const doc = await seed({ title: "Original" });
    doc.previousSlugs.push(doc.slug);
    doc.slug = "renamed";
    await doc.save();
    const lookup = await getPostBySlug("original");
    expect(lookup).toEqual({ kind: "redirect", slug: "renamed" });
    const res = await postGET(makeRequest("/x"), params({ slug: "original" }));
    expect(res.status).toBe(308);
  });

  it("counts a view once per browser and ignores bots", async () => {
    await seed({ title: "Viewed" });
    const first = await viewPOST(makeRequest("/x", { method: "POST" }), params({ slug: "viewed" }));
    expect((await json(first)).data.counted).toBe(true);
    const cookie = first.headers.get("set-cookie") ?? "";
    const token = /bv=([^;]+)/.exec(cookie)?.[1] ?? "";
    expect(token).not.toBe("");

    const again = await viewPOST(makeRequest("/x", { method: "POST", cookies: { bv: token } }), params({ slug: "viewed" }));
    expect((await json(again)).data.counted).toBe(false);

    const bot = await viewPOST(
      makeRequest("/x", { method: "POST", headers: { "user-agent": "Googlebot/2.1" } }),
      params({ slug: "viewed" })
    );
    expect((await json(bot)).data.counted).toBe(false);

    expect((await Blog.findOne({ slug: "viewed" }).lean())?.views).toBe(1);
    expect((await viewPOST(makeRequest("/x", { method: "POST" }), params({ slug: "nope-nope" }))).status).toBe(404);
  });

  it("toggles likes per browser", async () => {
    await seed({ title: "Liked" });
    const like = await likePOST(makeRequest("/x", { method: "POST" }), params({ slug: "liked" }));
    expect((await json(like)).data).toEqual({ likes: 1, liked: true });
    const token = /bl=([^;]+)/.exec(like.headers.get("set-cookie") ?? "")?.[1] ?? "";

    const status = await likeGET(makeRequest("/x", { cookies: { bl: token } }), params({ slug: "liked" }));
    expect((await json(status)).data).toEqual({ likes: 1, liked: true });

    const unlike = await likePOST(makeRequest("/x", { method: "POST", cookies: { bl: token } }), params({ slug: "liked" }));
    expect((await json(unlike)).data).toEqual({ likes: 0, liked: false });
  });
});

describe("public queries", () => {
  it("finds related and adjacent posts and taxonomy", async () => {
    const a = await seed({ title: "A", category: "react", tags: ["hooks", "state"] }, true, new Date("2024-01-01"));
    const b = await seed({ title: "B", category: "react", tags: ["hooks"] }, true, new Date("2024-02-01"));
    const c = await seed({ title: "C", category: "nodejs", tags: ["streams"] }, true, new Date("2024-03-01"));

    const related = await getRelatedPosts(String(b._id), "react", ["hooks"]);
    expect(related.map((p) => p.title)).toEqual(["A"]);

    const adj = await getAdjacentPosts(b.publishedAt!.toISOString(), String(b._id));
    expect(adj.previous?.title).toBe("A");
    expect(adj.next?.title).toBe("C");
    // Slugs shorter than 3 chars get a suffix so URLs stay meaningful.
    expect(a.slug).toBe("a-post");
    expect(c.slug).toBe("c-post");

    const tax = await getTaxonomy();
    expect(tax.categories).toEqual([
      { name: "react", count: 2 },
      { name: "nodejs", count: 1 },
    ]);
    expect(tax.tags.find((t) => t.name === "hooks")?.count).toBe(2);
  });
});
