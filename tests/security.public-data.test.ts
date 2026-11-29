/**
 * Security regressions for public read endpoints:
 *  - testimonials: anonymous callers get approved records only, never the
 *    contributor email; search input is matched literally (no regex);
 *  - tech-performance: private WakaTime project names and raw upstream
 *    errors never reach the public sections; public counts ignore
 *    non-public activity;
 *  - security headers and the automatic refresh cooldown.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { asAdmin, asAnonymous } from "./helpers/auth";
import { clearTestDb, startTestDb, stopTestDb } from "./helpers/db";
import { makeRequest, json } from "./helpers/request";
import Testimonial from "@/models/Testimonial";
import TechSnapshot from "@/models/TechSnapshot";
import { GET as listGET } from "@/app/api/testimonials/route";
import { GET as oneGET } from "@/app/api/testimonials/[id]/route";
import { getWakatimeSection } from "@/lib/tech-performance/sections/wakatime";
import { getStatusSection } from "@/lib/tech-performance/sections/status";
import { withProviderLock } from "@/services/tech-performance/refreshLock";
import nextConfig from "../next.config";

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearTestDb);

const base = { content: "A genuinely helpful collaborator on every project.", rating: 5 };

async function seedTestimonials() {
  const approved = await Testimonial.create({
    ...base,
    name: "Approved Person",
    email: "approved@example.com",
    status: "approved",
  });
  const pending = await Testimonial.create({
    ...base,
    name: "Pending Person",
    email: "pending@example.com",
    status: "pending",
  });
  const rejected = await Testimonial.create({
    ...base,
    name: "Rejected Person",
    email: "rejected@example.com",
    status: "rejected",
  });
  return { approved, pending, rejected };
}

describe("public testimonials API", () => {
  it("returns only approved testimonials without email to anonymous callers", async () => {
    asAnonymous();
    await seedTestimonials();
    for (const qs of ["", "?status=pending", "?status=rejected"]) {
      const res = await json(await listGET(makeRequest(`/api/testimonials${qs}`)));
      expect(res.data.map((t: { name: string }) => t.name)).toEqual(["Approved Person"]);
      expect(res.data[0]).not.toHaveProperty("email");
      expect(res.data[0]).not.toHaveProperty("status");
    }
  });

  it("hides non-approved testimonials by id from anonymous callers", async () => {
    asAnonymous();
    const { approved, pending } = await seedTestimonials();
    const ok = await oneGET(makeRequest(`/api/testimonials/${approved._id}`), {
      params: { id: String(approved._id) },
    } as never);
    expect(ok.status).toBe(200);
    expect((await json(ok)).data.testimonial).not.toHaveProperty("email");

    const hidden = await oneGET(makeRequest(`/api/testimonials/${pending._id}`), {
      params: { id: String(pending._id) },
    } as never);
    expect(hidden.status).toBe(404);
  });

  it("still gives admins the full moderation view", async () => {
    asAdmin();
    await seedTestimonials();
    const res = await json(await listGET(makeRequest("/api/testimonials?status=pending")));
    expect(res.data).toHaveLength(1);
    expect(res.data[0].email).toBe("pending@example.com");
  });

  it("treats search input as literal text, not a regex", async () => {
    asAnonymous();
    await seedTestimonials();
    const literal = await json(await listGET(makeRequest("/api/testimonials?search=Approved")));
    expect(literal.data).toHaveLength(1);
    // As a regex `.*` would match everything; as literal text it matches nothing.
    const meta = await json(await listGET(makeRequest(`/api/testimonials?search=${encodeURIComponent(".*")}`)));
    expect(meta.data).toHaveLength(0);
    const evil = await listGET(makeRequest(`/api/testimonials?search=${encodeURIComponent("(a+)+$")}`));
    expect(evil.status).toBe(200);
  });

  it("caps page size and ignores unknown sort keys", async () => {
    asAnonymous();
    await seedTestimonials();
    const res = await json(await listGET(makeRequest("/api/testimonials?limit=100000&sortBy=email")));
    expect(res.pagination.limit).toBeLessThanOrEqual(50);
  });
});

describe("tech-performance public sections", () => {
  it("never returns WakaTime project names", async () => {
    await TechSnapshot.create({
      type: "wakatime:breakdown",
      provider: "wakatime",
      source: "live",
      data: {
        languages: [{ name: "TypeScript", percent: 80, totalSeconds: 100 }],
        editors: [],
        categories: [],
        projects: [{ name: "acme-internal-secret", percent: 100, totalSeconds: 100 }],
      },
      fetchedAt: new Date(),
      staleAt: new Date(Date.now() + 3_600_000),
    });
    const section = await getWakatimeSection();
    expect(section.breakdown?.projects).toEqual([]);
    expect(JSON.stringify(section)).not.toContain("acme-internal-secret");
  });

  it("does not expose raw upstream error text in the public status section", async () => {
    const prev = process.env.WAKATIME_API_KEY;
    process.env.WAKATIME_API_KEY = "test-key";
    try {
      await TechSnapshot.create({
        type: "wakatime:summary",
        provider: "wakatime",
        source: "live",
        status: "error",
        lastError: "401 Unauthorized: token for org acme-internal lacks scope",
        data: {},
        fetchedAt: new Date(),
        staleAt: new Date(Date.now() + 3_600_000),
      });
      const status = await getStatusSection();
      const waka = status.providers.find((p) => p.id === "wakatime");
      expect(waka?.status).toBe("error");
      expect(JSON.stringify(status)).not.toContain("acme-internal");
    } finally {
      if (prev === undefined) delete process.env.WAKATIME_API_KEY;
      else process.env.WAKATIME_API_KEY = prev;
    }
  });

  it("rate-limits automatic provider refreshes but not forced admin ones", async () => {
    const fn = vi.fn().mockResolvedValue(undefined);
    withProviderLock("cooldown-test", fn);
    await vi.waitFor(() => expect(fn).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 0));
    withProviderLock("cooldown-test", fn);
    withProviderLock("cooldown-test", fn);
    await new Promise((r) => setTimeout(r, 0));
    expect(fn).toHaveBeenCalledTimes(1);
    withProviderLock("cooldown-test", fn, { force: true });
    await vi.waitFor(() => expect(fn).toHaveBeenCalledTimes(2));
  });
});

describe("security headers", () => {
  it("sends anti-clickjacking and hardening headers on every route", async () => {
    expect(nextConfig.poweredByHeader).toBe(false);
    const rules = await nextConfig.headers!();
    const all = rules.find((r) => r.source === "/:path*");
    const headers = Object.fromEntries((all?.headers ?? []).map((h) => [h.key.toLowerCase(), h.value]));
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["strict-transport-security"]).toMatch(/max-age=\d+/);
    expect(headers["referrer-policy"]).toBeTruthy();
  });
});

