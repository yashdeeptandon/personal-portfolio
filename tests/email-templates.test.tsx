/**
 * Every transactional email renders with the site's monochrome design
 * system, survives the outbound sanitizer intact, and keeps the security
 * properties of the 2FA / opt-in mails.
 */
import { describe, expect, it } from "vitest";
import {
  generateBlogNotificationTemplate,
  generateContactConfirmationTemplate,
  generateContactNotificationTemplate,
  generateContactReplyTemplate,
  generateNewsletterConfirmTemplate,
  generateNewsletterWelcomeTemplate,
  generateTwoFactorCodeTemplate,
} from "@/services/email/templates";
import { sanitizeEmailContent } from "@/services/email/config";

const contactData = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  subject: "Collaboration",
  message: "Hello!\nWould love to chat.",
  phone: "+1 555 0100",
  company: "Analytical Engines",
};

const all = () =>
  Promise.all([
    generateContactNotificationTemplate({ to: "me@example.com", contactData, submissionId: "abc123", ipAddress: "203.0.113.9", userAgent: "Mozilla/5.0" } as never),
    generateContactConfirmationTemplate({ to: "ada@example.com", contactData, submissionId: "abc123" } as never),
    generateContactReplyTemplate({ to: "ada@example.com", name: "Ada", originalSubject: "Collaboration", originalMessage: "Hello!", replyMessage: "Hi Ada,\nSure." } as never),
    generateNewsletterConfirmTemplate({ to: "ada@example.com", subscriberId: "64b7f0c2a1b2c3d4e5f60718" }),
    generateNewsletterWelcomeTemplate({ to: "ada@example.com", name: "Ada", subscriberId: "64b7f0c2a1b2c3d4e5f60718" } as never),
    generateBlogNotificationTemplate({
      to: "ada@example.com",
      blogPost: { title: "Shipping 2FA", slug: "shipping-2fa", excerpt: "How it works.", author: "Yashdeep Tandon", publishedAt: new Date("2026-11-30"), tags: ["security", "nextjs"], readTime: 6 },
      subscriber: { name: "Ada", subscriberId: "64b7f0c2a1b2c3d4e5f60718" },
    } as never),
    generateTwoFactorCodeTemplate({ to: "me@example.com", code: "482913", purpose: "login", expiresInMinutes: 5 }),
  ]);

describe("email templates", () => {
  it("all render with html + plain text and a subject", async () => {
    for (const t of await all()) {
      expect(t.subject.length).toBeGreaterThan(0);
      expect(t.html).toContain("<html");
      expect(t.text.length).toBeGreaterThan(20);
    }
  });

  it("use the monochrome palette, square layout and pill CTAs — no legacy indigo", async () => {
    for (const t of await all()) {
      expect(t.html).not.toMatch(/#6366F1|#4F46E5|#EBF4FF|linear-gradient/i);
      expect(t.html).toMatch(/JetBrains Mono/);
      expect(t.html).toContain("email-avatar.jpg");
      expect(t.html).not.toMatch(/border-radius:\s*(8|12)px/);
    }
    const [notification] = await all();
    expect(notification.html).toMatch(/border-radius:9999px/);
  });

  it("subjects carry no emoji", async () => {
    for (const t of await all()) expect(t.subject).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("survive the outbound sanitizer unchanged", async () => {
    for (const t of await all()) expect(sanitizeEmailContent(t.html)).toBe(t.html.trim());
  });

  it("2FA code is in the body, not the subject, and the mail has no links to phish with", async () => {
    const t = (await all())[6];
    expect(t.html).toContain("482913");
    expect(t.subject).not.toContain("482913");
    // Between <body> and the footer, the only link is the header's home link.
    const body = t.html.split("<body")[1].split("Automated security message")[0];
    expect(body.match(/<a\s/g) ?? []).toHaveLength(1);
  });

  it("links point at routes that exist", async () => {
    for (const t of await all()) expect(t.html).not.toMatch(/\/projects["/]/);
  });
});

describe("sanitizeEmailContent", () => {
  it("strips event handlers, scripts and javascript: URLs", () => {
    const dirty = `<a href="javascript:alert(1)" onclick="x()" onmouseover='y'>hi</a><script>bad()</script><img src=x onerror=z>`;
    const clean = sanitizeEmailContent(dirty);
    expect(clean).not.toMatch(/onclick|onmouseover|onerror|<script|javascript:/i);
  });

  it("leaves attributes that merely contain 'on' alone", () => {
    const html = `<meta content="light"/><td role="presentation" data-section="x">Contact = ok</td>`;
    expect(sanitizeEmailContent(html)).toBe(html);
  });
});
