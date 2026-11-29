import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { asAdmin, asAnonymous, asUser } from "./helpers/auth";

import { clearTestDb, startTestDb, stopTestDb } from "./helpers/db";
import { makeRequest, params, json } from "./helpers/request";
import { readyPostInput, sampleDoc } from "./fixtures";
import Blog from "@/models/Blog";

import { GET as listGET, POST as createPOST } from "@/app/api/admin/blog/route";
import { GET as oneGET, PATCH as onePATCH, DELETE as oneDELETE } from "@/app/api/admin/blog/[id]/route";
import { POST as publishPOST } from "@/app/api/admin/blog/[id]/publish/route";
import { POST as unpublishPOST } from "@/app/api/admin/blog/[id]/unpublish/route";
import { POST as schedulePOST } from "@/app/api/admin/blog/[id]/schedule/route";
import { POST as savePOST } from "@/app/api/admin/blog/[id]/save/route";
import { POST as duplicatePOST } from "@/app/api/admin/blog/[id]/duplicate/route";
import { GET as slugCheckGET } from "@/app/api/admin/blog/slug-check/route";
import { GET as statsGET } from "@/app/api/admin/blog/stats/route";

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(asAdmin);
afterEach(clearTestDb);

async function createPost(input = readyPostInput()) {
  const res = await createPOST(makeRequest("/api/admin/blog", { method: "POST", body: input }));
  expect(res.status).toBe(201);
  return (await json(res)).data;
}

describe("admin blog API — auth", () => {
  it("rejects anonymous and non-admin users", async () => {
    asAnonymous();
    expect((await listGET(makeRequest("/api/admin/blog"))).status).toBe(401);
    expect((await createPOST(makeRequest("/api/admin/blog", { method: "POST", body: { title: "x" } }))).status).toBe(401);
    asUser();
    expect((await listGET(makeRequest("/api/admin/blog"))).status).toBe(403);
    expect((await statsGET(makeRequest("/api/admin/blog/stats"))).status).toBe(403);
    expect((await publishPOST(makeRequest("/x", { method: "POST" }), params({ id: "0".repeat(24) }))).status).toBe(403);
  });
});

describe("admin blog API — drafts", () => {
  it("creates a draft with only a title and generates a slug", async () => {
    const post = await createPost({ title: "Hello, World! A Title" } as never);
    expect(post.status).toBe("draft");
    expect(post.slug).toBe("hello-world-a-title");
    expect(post.version).toBe(0);
    expect(post.excerpt).toBe("");
  });

  it("rejects an empty title", async () => {
    const res = await createPOST(makeRequest("/api/admin/blog", { method: "POST", body: { title: "" } }));
    expect(res.status).toBe(422);
  });

  it("suffixes colliding slugs", async () => {
    await createPost({ title: "Same" } as never);
    const second = await createPost({ title: "Same" } as never);
    expect(second.slug).toBe("same-2");
  });

  it("partial PATCH does not wipe tags or seo", async () => {
    const post = await createPost(readyPostInput({ seo: { metaTitle: "Meta" } }));
    const res = await onePATCH(
      makeRequest(`/api/admin/blog/${post.id}`, { method: "PATCH", body: { subtitle: "Sub" } }),
      params({ id: post.id })
    );
    expect(res.status).toBe(200);
    const updated = (await json(res)).data;
    expect(updated.tags).toEqual(["react", "testing"]);
    expect(updated.seo.metaTitle).toBe("Meta");
    expect(updated.subtitle).toBe("Sub");
    expect(updated.version).toBe(1);
  });

  it("autosave writes draftJson only and flags hasUnsavedDraft", async () => {
    const post = await createPost({ title: "Draft" } as never);
    const res = await onePATCH(
      makeRequest(`/api/admin/blog/${post.id}`, { method: "PATCH", body: { draftJson: sampleDoc("x y z") } }),
      params({ id: post.id })
    );
    const updated = (await json(res)).data;
    expect(updated.hasUnsavedDraft).toBe(true);
    expect(updated.contentJson).toBeNull();
  });

  it("returns 409 on version conflict", async () => {
    const post = await createPost();
    await onePATCH(makeRequest(`/x`, { method: "PATCH", body: { subtitle: "a" } }), params({ id: post.id }));
    const res = await onePATCH(
      makeRequest(`/x`, { method: "PATCH", body: { subtitle: "b", version: 0 } }),
      params({ id: post.id })
    );
    expect(res.status).toBe(409);
    expect((await json(res)).data.serverVersion).toBe(1);
  });

  it("validates slug format and uniqueness on PATCH", async () => {
    const a = await createPost({ title: "Alpha" } as never);
    const b = await createPost({ title: "Beta" } as never);
    const bad = await onePATCH(makeRequest("/x", { method: "PATCH", body: { slug: "Not Valid!" } }), params({ id: b.id }));
    expect(bad.status).toBe(422);
    const taken = await onePATCH(makeRequest("/x", { method: "PATCH", body: { slug: a.slug } }), params({ id: b.id }));
    expect(taken.status).toBe(422);
    const ok = await onePATCH(makeRequest("/x", { method: "PATCH", body: { slug: "beta-renamed" } }), params({ id: b.id }));
    expect(ok.status).toBe(200);
    expect((await json(ok)).data.slugLocked).toBe(true);
  });

  it("title changes regenerate the slug until locked", async () => {
    const post = await createPost({ title: "First" } as never);
    const r1 = await onePATCH(makeRequest("/x", { method: "PATCH", body: { title: "Second" } }), params({ id: post.id }));
    expect((await json(r1)).data.slug).toBe("second");
    await onePATCH(makeRequest("/x", { method: "PATCH", body: { slug: "fixed" } }), params({ id: post.id }));
    const r2 = await onePATCH(makeRequest("/x", { method: "PATCH", body: { title: "Third" } }), params({ id: post.id }));
    expect((await json(r2)).data.slug).toBe("fixed");
  });

  it("slug-check reports availability and suggestion", async () => {
    await createPost({ title: "Taken Slug" } as never);
    const res = await slugCheckGET(makeRequest("/api/admin/blog/slug-check?slug=Taken%20Slug"));
    const data = (await json(res)).data;
    expect(data).toMatchObject({ slug: "taken-slug", valid: true, available: false, suggestion: "taken-slug-2" });
    const free = (await json(await slugCheckGET(makeRequest("/x?slug=free-slug")))).data;
    expect(free.available).toBe(true);
  });
});

describe("admin blog API — publishing", () => {
  it("blocks publishing when not ready", async () => {
    const post = await createPost({ title: "Not Ready" } as never);
    const res = await publishPOST(makeRequest("/x", { method: "POST", body: {} }), params({ id: post.id }));
    expect(res.status).toBe(422);
    const body = await json(res);
    expect(body.error.blockers).toEqual(expect.arrayContaining(["Write some content", "Choose a category"]));
  });

  it("publishes a ready post: derives content, sets publishedAt, locks slug", async () => {
    const post = await createPost();
    const res = await publishPOST(makeRequest("/x", { method: "POST", body: {} }), params({ id: post.id }));
    expect(res.status).toBe(200);
    const live = (await json(res)).data;
    expect(live.status).toBe("published");
    expect(live.publishedAt).toBeTruthy();
    expect(live.slugLocked).toBe(true);
    expect(live.hasUnsavedDraft).toBe(false);
    expect(live.toc).toEqual([{ id: "h-intro", text: "Intro", level: 2 }]);
    expect(live.readTime).toBe(1);
    expect(live.wordCount).toBeGreaterThan(5);

    const raw = await Blog.findById(post.id).lean();
    expect(raw?.contentHtml).toContain('<h2 id="h-intro">Intro</h2>');
    expect(raw?.contentHtml).toContain('class="hljs"');
    expect(raw?.contentText).toContain("Hello world");
  });

  it("unpublish returns to draft and keeps the slug", async () => {
    const post = await createPost();
    await publishPOST(makeRequest("/x", { method: "POST", body: {} }), params({ id: post.id }));
    const res = await unpublishPOST(makeRequest("/x", { method: "POST", body: {} }), params({ id: post.id }));
    const d = (await json(res)).data;
    expect(d.status).toBe("draft");
    expect(d.slug).toBe(post.slug);
    expect(d.publishedAt).toBeTruthy();
  });

  it("renaming the slug of a published post records the old slug", async () => {
    const post = await createPost();
    await publishPOST(makeRequest("/x", { method: "POST", body: {} }), params({ id: post.id }));
    const res = await onePATCH(makeRequest("/x", { method: "PATCH", body: { slug: "new-home" } }), params({ id: post.id }));
    const d = (await json(res)).data;
    expect(d.slug).toBe("new-home");
    expect(d.previousSlugs).toEqual([post.slug]);
  });

  it("schedules a post and refuses past dates", async () => {
    const post = await createPost();
    const past = await schedulePOST(
      makeRequest("/x", { method: "POST", body: { scheduledFor: new Date(Date.now() - 1000).toISOString() } }),
      params({ id: post.id })
    );
    expect(past.status).toBe(422);
    const when = new Date(Date.now() + 3_600_000).toISOString();
    const res = await schedulePOST(makeRequest("/x", { method: "POST", body: { scheduledFor: when } }), params({ id: post.id }));
    const d = (await json(res)).data;
    expect(d.status).toBe("scheduled");
    expect(d.scheduledFor).toBe(when);
    expect(d.publishedAt).toBeUndefined();
  });

  it("save promotes the draft without changing status", async () => {
    const post = await createPost();
    const res = await savePOST(makeRequest("/x", { method: "POST" }), params({ id: post.id }));
    const d = (await json(res)).data;
    expect(d.status).toBe("draft");
    expect(d.hasUnsavedDraft).toBe(false);
    expect(d.contentJson).not.toBeNull();
  });

  it("duplicates into a new draft", async () => {
    const post = await createPost();
    const res = await duplicatePOST(makeRequest("/x", { method: "POST" }), params({ id: post.id }));
    expect(res.status).toBe(201);
    const d = (await json(res)).data;
    expect(d.title).toBe("Copy of A Ready Post");
    expect(d.slug).toBe("a-ready-post-copy");
    expect(d.status).toBe("draft");
    expect(d.hasUnsavedDraft).toBe(true);
  });

  it("deletes and 404s afterwards", async () => {
    const post = await createPost();
    expect((await oneDELETE(makeRequest("/x", { method: "DELETE" }), params({ id: post.id }))).status).toBe(200);
    expect((await oneGET(makeRequest("/x"), params({ id: post.id }))).status).toBe(404);
    expect((await oneGET(makeRequest("/x"), params({ id: "nope" }))).status).toBe(400);
  });
});

describe("admin blog API — list + stats", () => {
  it("filters by status and searches titles", async () => {
    const a = await createPost(readyPostInput({ title: "Alpha Post" }));
    await createPost(readyPostInput({ title: "Beta Post" }));
    await publishPOST(makeRequest("/x", { method: "POST", body: {} }), params({ id: a.id }));

    const all = await json(await listGET(makeRequest("/api/admin/blog")));
    expect(all.pagination.total).toBe(2);
    const drafts = await json(await listGET(makeRequest("/api/admin/blog?status=draft")));
    expect(drafts.data.map((p: { title: string }) => p.title)).toEqual(["Beta Post"]);
    const search = await json(await listGET(makeRequest("/api/admin/blog?q=alph")));
    expect(search.data).toHaveLength(1);
    expect(search.data[0]).not.toHaveProperty("contentJson");
  });

  it("returns stats", async () => {
    const a = await createPost();
    await createPost({ title: "Draft" } as never);
    await publishPOST(makeRequest("/x", { method: "POST", body: {} }), params({ id: a.id }));
    const s = (await json(await statsGET(makeRequest("/x")))).data;
    expect(s).toMatchObject({ total: 2, published: 1, drafts: 1, scheduled: 0 });
    expect(s.recentlyUpdated).toHaveLength(2);
  });
});
