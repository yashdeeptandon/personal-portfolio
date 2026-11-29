/**
 * CSRF defence for cookie-authenticated state-changing routes.
 *
 * Browsers attach `Origin` to every cross-origin POST and `Sec-Fetch-Site`
 * to every request, so either signal identifies a forged cross-site request.
 *  - strict: the request must positively come from our origin (used by all
 *    2FA routes, which are only ever called by our own pages);
 *  - lenient: reject only when a header proves it's cross-site (used for the
 *    generic admin API so non-browser tooling without headers keeps working;
 *    SameSite=Lax on the session cookie still applies).
 */

function allowedOrigins(): Set<string> {
  const out = new Set<string>();
  for (const v of [process.env.NEXTAUTH_URL, process.env.NEXT_PUBLIC_SITE_URL]) {
    if (!v) continue;
    try {
      out.add(new URL(v).origin);
    } catch {
      /* ignore malformed */
    }
  }
  return out;
}

/**
 * Host the request was addressed to. Set by the victim's browser (or by our
 * own nginx from it), never by a cross-site attacker, so it is a valid
 * "target origin" for the OWASP Origin-vs-target comparison.
 */
function targetHosts(req: Request): Set<string> {
  const out = new Set<string>();
  const host = req.headers.get("host");
  if (host) out.add(host.toLowerCase());
  const fwd = req.headers.get("x-forwarded-host");
  if (fwd) out.add(fwd.split(",")[0].trim().toLowerCase());
  return out;
}

export function isSameOriginRequest(req: Request, mode: "strict" | "lenient" = "strict"): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site === "cross-site" || site === "same-site") return false;

  const origin = req.headers.get("origin");
  if (origin) {
    if (origin === "null") return false;
    if (allowedOrigins().has(origin)) return true;
    try {
      return targetHosts(req).has(new URL(origin).host.toLowerCase());
    } catch {
      return false;
    }
  }
  // No Origin header: browsers always send it on POST fetches, so in strict
  // mode only accept when Sec-Fetch-Site vouches for same-origin.
  if (mode === "strict") return site === "same-origin";
  return true;
}
