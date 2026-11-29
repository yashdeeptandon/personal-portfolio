import { NextRequest } from "next/server";

export function makeRequest(
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string>; cookies?: Record<string, string> } = {}
): NextRequest {
  const url = new URL(path, "http://localhost:3000");
  const headers = new Headers(init.headers ?? {});
  if (init.body !== undefined && !headers.has("content-type")) headers.set("content-type", "application/json");
  if (init.cookies) {
    headers.set("cookie", Object.entries(init.cookies).map(([k, v]) => `${k}=${v}`).join("; "));
  }
  if (!headers.has("user-agent")) headers.set("user-agent", "Mozilla/5.0 (test)");
  return new NextRequest(url, {
    method: init.method ?? "GET",
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
}

export const params = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) });

export async function json<T = any>(res: Response): Promise<T> {
  return (await res.json()) as T;
}
