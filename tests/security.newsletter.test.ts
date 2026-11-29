/**
 * Security regressions for the public newsletter / contact surface:
 *  - unsubscribe requires a server-signed token (no bare email/id, no
 *    NoSQL operator objects), with a uniform response;
 *  - client IP for rate limiting comes from the proxy, not the spoofable
 *    left-most X-Forwarded-For entry;
 *  - mail the site sends to visitor-supplied addresses is throttled and
 *    subscribe responses don't reveal list membership.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { sendNewsletterWelcome, sendNewsletterConfirmation, sendContactNotification, sendContactConfirmation } =
  vi.hoisted(() => ({
  sendNewsletterWelcome: vi.fn(),
  sendNewsletterConfirmation: vi.fn(),
  sendContactNotification: vi.fn(),
  sendContactConfirmation: vi.fn(),
}));
vi.mock("@/services/email", () => ({
  emailService: { sendNewsletterWelcome, sendNewsletterConfirmation, sendContactNotification, sendContactConfirmation },
}));

import { asAnonymous } from "./helpers/auth";
import { clearTestDb, startTestDb, stopTestDb } from "./helpers/db";
import { makeRequest, json } from "./helpers/request";
import Newsletter from "@/models/Newsletter";
import {
  createConfirmToken,
  createUnsubscribeToken,
  verifyConfirmToken,
  verifyUnsubscribeToken,
  CONFIRM_TOKEN_TTL_SECONDS,
} from "@/lib/newsletter/unsubscribeToken";
import { getClientIP } from "@/lib/utils/response";
import { generateUnsubscribeUrl } from "@/services/email/config";
import * as unsubscribeRoute from "@/app/api/newsletter/unsubscribe/route";
import { POST as subscribePOST } from "@/app/api/newsletter/route";
import { POST as confirmPOST } from "@/app/api/newsletter/confirm/route";
import { generateConfirmUrl } from "@/services/email/config";
import { POST as contactPOST } from "@/app/api/contact/route";
import { resetAutoMailThrottle } from "@/lib/email/autoMailThrottle";

process.env.NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || "test-secret";
process.env.ADMIN_EMAIL = "owner@example.com";

beforeAll(startTestDb);
afterAll(stopTestDb);
afterEach(clearTestDb);
beforeEach(async () => {
  asAnonymous();
  vi.clearAllMocks();
  for (const m of [sendNewsletterWelcome, sendNewsletterConfirmation, sendContactNotification, sendContactConfirmation]) {
    m.mockResolvedValue({ success: true });
  }
  await resetAutoMailThrottle();
});

let ipCounter = 0;
/** Unique proxy-set client IP per request so per-IP limiters don't interfere. */
const freshIp = () => `198.51.100.${++ipCounter % 250}`;

async function seedSubscribers() {
  const a = await Newsletter.create({ email: "a@example.com", name: "Alice", status: "active" });
  const b = await Newsletter.create({ email: "b@example.com", name: "Bob", status: "active" });
  return { a, b };
}

const unsubscribe = (body: unknown) =>
  unsubscribeRoute.POST(makeRequest("/api/newsletter/unsubscribe", { method: "POST", body }));

describe("unsubscribe token", () => {
  it("round-trips and rejects tampering", () => {
    const id = "64b7f0c2a1b2c3d4e5f60718";
    const token = createUnsubscribeToken(id);
    expect(verifyUnsubscribeToken(token)).toBe(id);
    expect(verifyUnsubscribeToken(token.slice(0, -1) + (token.endsWith("A") ? "B" : "A"))).toBeNull();
    expect(verifyUnsubscribeToken(`64b7f0c2a1b2c3d4e5f60719.${token.split(".")[1]}`)).toBeNull();
    expect(verifyUnsubscribeToken(id)).toBeNull();
    expect(verifyUnsubscribeToken({ $ne: null })).toBeNull();
    expect(verifyUnsubscribeToken(undefined)).toBeNull();
  });

  it("is what unsubscribe links in emails carry", () => {
    const url = new URL(generateUnsubscribeUrl("64b7f0c2a1b2c3d4e5f60718", "https://site.test"));
    expect(url.searchParams.get("id")).toBeNull();
    expect(verifyUnsubscribeToken(url.searchParams.get("token"))).toBe("64b7f0c2a1b2c3d4e5f60718");
  });
});

describe("POST /api/newsletter/unsubscribe", () => {
  it("has no state-changing GET handler", () => {
    expect((unsubscribeRoute as Record<string, unknown>).GET).toBeUndefined();
  });

  it("rejects NoSQL operator objects instead of unsubscribing arbitrary subscribers", async () => {
    await seedSubscribers();
    for (const body of [
      { subscriberId: { $ne: null } },
      { subscriberId: { $gt: "000000000000000000000000" } },
      { email: { $regex: ".*" } },
      { token: { $ne: null } },
    ]) {
      const res = await unsubscribe(body);
      expect(res.status).toBe(422);
    }
    expect(await Newsletter.countDocuments({ status: "active" })).toBe(2);
  });

  it("rejects a bare email or subscriber id (no token)", async () => {
    const { a } = await seedSubscribers();
    expect((await unsubscribe({ email: "a@example.com" })).status).toBe(422);
    expect((await unsubscribe({ subscriberId: a._id.toString() })).status).toBe(422);
    expect((await unsubscribe({ token: a._id.toString() })).status).toBe(422);
    expect(await Newsletter.countDocuments({ status: "active" })).toBe(2);
  });

  it("unsubscribes only the subscriber the signed token names", async () => {
    const { a, b } = await seedSubscribers();
    const res = await unsubscribe({ token: createUnsubscribeToken(a._id.toString()) });
    expect(res.status).toBe(200);
    expect((await Newsletter.findById(a._id).lean<{ status: string }>())?.status).toBe("unsubscribed");
    expect((await Newsletter.findById(b._id).lean<{ status: string }>())?.status).toBe("active");
  });

  it("gives the same response for unknown, already-unsubscribed and fresh subscribers", async () => {
    const { a } = await seedSubscribers();
    const token = createUnsubscribeToken(a._id.toString());
    const unknown = createUnsubscribeToken("64b7f0c2a1b2c3d4e5f60718");

    const first = await json(await unsubscribe({ token }));
    const again = await json(await unsubscribe({ token }));
    const ghost = await json(await unsubscribe({ token: unknown }));
    expect(again).toEqual(first);
    expect(ghost).toEqual(first);
  });
});

describe("getClientIP", () => {
  const req = (headers: Record<string, string>) => new Request("http://localhost/", { headers });

  it("prefers the proxy-set X-Real-IP", () => {
    expect(getClientIP(req({ "x-real-ip": "203.0.113.9", "x-forwarded-for": "1.2.3.4, 203.0.113.9" }))).toBe(
      "203.0.113.9"
    );
  });

  it("never trusts the client-supplied left-most X-Forwarded-For entry", () => {
    expect(getClientIP(req({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" }))).toBe("203.0.113.9");
    expect(getClientIP(req({ "x-client-ip": "6.6.6.6" }))).toBe("unknown");
  });

  it("can't be rotated to dodge the contact-form rate limit", async () => {
    const body = {
      name: "Visitor",
      email: "visitor@example.com",
      subject: "Hello there",
      message: "This is a sufficiently long message body.",
    };
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) {
      const res = await contactPOST(
        makeRequest("/api/contact", {
          method: "POST",
          body,
          // Attacker rotates the left-most XFF entry; nginx-set values stay fixed.
          headers: { "x-forwarded-for": `10.0.0.${i}, 203.0.113.50`, "x-real-ip": "203.0.113.50" },
        })
      );
      statuses.push(res.status);
    }
    expect(statuses).toContain(429);
  });
});

describe("mail to visitor-supplied addresses", () => {
  const subscribe = (body: Record<string, unknown>, ip = freshIp()) =>
    subscribePOST(makeRequest("/api/newsletter", { method: "POST", body, headers: { "x-real-ip": ip } }));

  it("does not reveal whether an address is already subscribed", async () => {
    const fresh = await subscribe({ email: "new@example.com" });
    const dup = await subscribe({ email: "new@example.com" });
    const dupMixedCase = await subscribe({ email: "NEW@Example.com" });
    expect(fresh.status).toBe(200);
    expect(dup.status).toBe(200);
    expect(dupMixedCase.status).toBe(200);
    const [a, b, c] = await Promise.all([json(fresh), json(dup), json(dupMixedCase)]);
    expect(b).toEqual(a);
    expect(c).toEqual(a);
    expect(a.data).not.toHaveProperty("id");
    expect(await Newsletter.countDocuments({ email: "new@example.com" })).toBe(1);
  });

  it("throttles confirmation mail per recipient even across many IPs", async () => {
    const victim = "victim@example.com";
    for (let i = 0; i < 5; i++) await subscribe({ email: victim, name: "Click https://evil.example" });
    const toVictim = sendNewsletterConfirmation.mock.calls.filter(([p]) => p.to === victim);
    expect(toVictim.length).toBe(2);
    expect(sendNewsletterWelcome).not.toHaveBeenCalled();
  });

  it("rate-limits subscribe attempts per client IP", async () => {
    const ip = "203.0.113.77";
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await subscribe({ email: `u${i}@example.com` }, ip)).status);
    expect(statuses.slice(0, 5).every((s) => s === 200)).toBe(true);
    expect(statuses[5]).toBe(429);
  });

  it("throttles contact-form confirmations per recipient", async () => {
    const body = {
      name: "Visitor",
      email: "target@example.com",
      subject: "Hello there",
      message: "This is a sufficiently long message body.",
    };
    for (let i = 0; i < 4; i++) {
      const res = await contactPOST(
        makeRequest("/api/contact", { method: "POST", body, headers: { "x-real-ip": freshIp() } })
      );
      expect(res.status).toBeLessThan(300);
    }
    expect(sendContactConfirmation).toHaveBeenCalledTimes(2);
    expect(sendContactNotification).toHaveBeenCalledTimes(4);
  });

  it("keeps visitor-supplied text out of auto-mail subjects", async () => {
    const { generateNewsletterWelcomeTemplate, generateContactConfirmationTemplate } = await import(
      "@/services/email/templates"
    );
    const welcome = await generateNewsletterWelcomeTemplate({
      to: "x@example.com",
      name: "Visit evil.example now",
      subscriberId: "64b7f0c2a1b2c3d4e5f60718",
    } as never);
    expect(welcome.subject).not.toContain("evil");
    const confirm = await generateContactConfirmationTemplate({
      to: "x@example.com",
      contactData: { name: "Visit evil.example now", email: "x@example.com", subject: "s", message: "m" },
      submissionId: "1",
    } as never);
    expect(confirm.subject).not.toContain("evil");
  });
});

describe("double opt-in", () => {
  const subscribe = (body: Record<string, unknown>) =>
    subscribePOST(makeRequest("/api/newsletter", { method: "POST", body, headers: { "x-real-ip": freshIp() } }));
  const confirm = (body: unknown) =>
    confirmPOST(makeRequest("/api/newsletter/confirm", { method: "POST", body }));

  it("signup creates a pending subscriber and sends only a confirmation email", async () => {
    await subscribe({ email: "doi-1@example.com", name: "New" });
    const doc = await Newsletter.findOne({ email: "doi-1@example.com" }).lean<{ status: string; _id: unknown }>();
    expect(doc?.status).toBe("pending");
    expect(sendNewsletterConfirmation).toHaveBeenCalledTimes(1);
    expect(sendNewsletterConfirmation.mock.calls[0][0]).toMatchObject({
      to: "doi-1@example.com",
      subscriberId: String(doc?._id),
    });
    expect(sendNewsletterWelcome).not.toHaveBeenCalled();
  });

  it("pending subscribers are not emailed blog posts", async () => {
    const { countBlogSubscribers } = await import("@/services/blog/notify");
    await subscribe({ email: "pending@example.com" });
    expect(await countBlogSubscribers()).toBe(0);
  });

  it("the signed link activates the subscriber and sends the welcome once", async () => {
    await subscribe({ email: "doi-2@example.com" });
    const { subscriberId } = sendNewsletterConfirmation.mock.calls[0][0];
    const token = createConfirmToken(subscriberId);

    const [r1, r2] = await Promise.all([confirm({ token }), confirm({ token })]);
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);

    const doc = await Newsletter.findById(subscriberId).lean<{ status: string; confirmedAt: Date }>();
    expect(doc?.status).toBe("active");
    expect(doc?.confirmedAt).toBeTruthy();
    expect(sendNewsletterWelcome).toHaveBeenCalledTimes(1);
  });

  it("rejects forged, expired, wrong-purpose and operator-object tokens", async () => {
    await subscribe({ email: "doi-3@example.com" });
    const { subscriberId } = sendNewsletterConfirmation.mock.calls[0][0];
    const longAgo = Date.now() - (CONFIRM_TOKEN_TTL_SECONDS + 60) * 1000;

    for (const token of [
      createConfirmToken(subscriberId, longAgo), // expired
      createUnsubscribeToken(subscriberId), // wrong purpose
      `${subscriberId}.9999999999.forged`,
      subscriberId,
      { $ne: null },
    ]) {
      expect((await confirm({ token })).status).toBe(422);
    }
    expect(await Newsletter.countDocuments({ status: "active" })).toBe(0);
    expect(sendNewsletterWelcome).not.toHaveBeenCalled();
  });

  it("an anonymous signup never reactivates or alters an unsubscribed address", async () => {
    await Newsletter.create({
      email: "left@example.com",
      status: "unsubscribed",
      preferences: { blogUpdates: false, projectUpdates: false, newsletter: false },
    });
    await subscribe({ email: "left@example.com", preferences: { blogUpdates: true } });
    const doc = await Newsletter.findOne({ email: "left@example.com" }).lean<{
      status: string;
      preferences: { blogUpdates: boolean };
    }>();
    expect(doc?.status).toBe("unsubscribed");
    expect(doc?.preferences.blogUpdates).toBe(false);
    // ...but the owner can opt back in via the emailed link.
    expect(sendNewsletterConfirmation).toHaveBeenCalledTimes(1);
  });

  it("does not resend confirmation to an already-active subscriber", async () => {
    await Newsletter.create({ email: "here@example.com", status: "active" });
    await subscribe({ email: "here@example.com" });
    expect(sendNewsletterConfirmation).not.toHaveBeenCalled();
  });

  it("confirmation links are signed and expire", () => {
    const id = "64b7f0c2a1b2c3d4e5f60718";
    const url = new URL(generateConfirmUrl(id, "https://site.test"));
    expect(url.pathname).toBe("/newsletter/confirm");
    const token = url.searchParams.get("token");
    expect(verifyConfirmToken(token)).toBe(id);
    expect(verifyConfirmToken(token, Date.now() + (CONFIRM_TOKEN_TTL_SECONDS + 1) * 1000)).toBeNull();
  });
});
