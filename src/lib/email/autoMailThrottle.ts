import { RateLimiterMemory } from "rate-limiter-flexible";

/**
 * Throttles mail that anonymous visitors can cause the site to send to an
 * address they typed in (newsletter welcome, contact-form confirmation).
 *
 * Without this, anyone could use the site's sending domain to mail-bomb a
 * third party. Two independent budgets apply:
 *  - per recipient: a given address gets at most a couple of auto-mails a day,
 *    no matter how many IPs ask;
 *  - global: a hard hourly cap across all recipients protects the provider
 *    quota and the domain's reputation.
 *
 * In-memory is fine: the app runs as a single long-lived Node process.
 */

const perRecipient = new RateLimiterMemory({
  keyPrefix: "automail_rcpt",
  points: parseInt(process.env.AUTOMAIL_PER_RECIPIENT_PER_DAY || "2", 10),
  duration: 24 * 60 * 60,
});

const global = new RateLimiterMemory({
  keyPrefix: "automail_global",
  points: parseInt(process.env.AUTOMAIL_GLOBAL_PER_HOUR || "60", 10),
  duration: 60 * 60,
});

/**
 * Returns true when an auto-mail to `recipient` may be sent now, and consumes
 * budget. Returns false when either budget is exhausted; callers should then
 * skip the mail but otherwise complete the request normally.
 */
export async function allowAutoMail(recipient: string): Promise<boolean> {
  const key = recipient.trim().toLowerCase();
  try {
    await perRecipient.consume(key);
  } catch {
    return false;
  }
  try {
    await global.consume("all");
  } catch {
    // Refund the recipient point so a global spike doesn't lock them out.
    await perRecipient.reward(key).catch(() => {});
    return false;
  }
  return true;
}

/** Test hook: clears the global budget (per-recipient keys expire on their own). */
export async function resetAutoMailThrottle(): Promise<void> {
  await global.delete("all").catch(() => {});
}
