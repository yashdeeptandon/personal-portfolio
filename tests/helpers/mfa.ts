import { vi } from "vitest";
import type { NextRequest, NextResponse } from "next/server";
import { makeRequest } from "./request";
import { authOptions } from "@/lib/auth/config";

export const ORIGIN = "http://localhost:3000";
export const UA = "Mozilla/5.0 (test)";

/** Minimal cookie jar: collects Set-Cookie from responses, replays them. */
export class Jar {
  cookies: Record<string, string> = {};
  absorb(res: Response) {
    const list = (res.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie?.() ?? [];
    for (const line of list) {
      const [pair, ...attrs] = line.split(";");
      const idx = pair.indexOf("=");
      const name = pair.slice(0, idx).trim();
      const value = pair.slice(idx + 1).trim();
      const expired = attrs.some((a) => /max-age=0/i.test(a.trim())) || value === "";
      if (expired) delete this.cookies[name];
      else this.cookies[name] = value;
    }
  }
  header(): string {
    return Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join("; ");
  }
}

type Handler = (req: NextRequest, ctx?: unknown) => Promise<NextResponse>;

/** POSTs to a route handler like a same-origin browser fetch would. */
export async function post(
  handler: Handler,
  path: string,
  body: unknown,
  jar: Jar,
  headers: Record<string, string> = {}
) {
  const req = makeRequest(path, {
    method: "POST",
    body,
    cookies: jar.cookies,
    headers: { origin: ORIGIN, "sec-fetch-site": "same-origin", "user-agent": UA, ...headers },
  });
  const res = await handler(req);
  jar.absorb(res);
  return { status: res.status, body: (await res.json()) as any, res };
}

/** Calls the real NextAuth credentials `authorize()` with the jar's cookies. */
export async function authorize(jar: Jar, ua = UA) {
  const provider = authOptions.providers[0] as unknown as {
    authorize: (c: unknown, req: unknown) => Promise<any>;
  };
  return provider.authorize({ email: "ignored", password: "ignored" }, { headers: { cookie: jar.header(), "user-agent": ua } });
}

/** Captures emailed codes. Install with vi.mock in the test file. */
export const sentCodes: { to: string; code: string; purpose: string }[] = [];
export const sendTwoFactorCodeMock = vi.fn(async (p: { to: string; code: string; purpose: string }) => {
  sentCodes.push({ to: p.to, code: p.code, purpose: p.purpose });
  return { success: true, statusCode: 200 };
});
export const lastCode = () => sentCodes[sentCodes.length - 1]?.code;
