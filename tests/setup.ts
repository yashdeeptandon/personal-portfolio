import { vi } from "vitest";
import "@testing-library/jest-dom/vitest";

// `next/cache` is request-scoped; outside a Next server it throws. Tests
// only need the cached functions to run through and revalidation to be a no-op.
vi.mock("next/cache", () => ({
  unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

// Admin auth: route handlers call `getServerSession` from next-auth. Tests
// drive it through `getServerSessionMock` (see helpers/auth.ts).
vi.mock("next-auth", async () => {
  const { getServerSessionMock } = await import("./helpers/auth");
  return {
    default: vi.fn(),
    getServerSession: (...args: unknown[]) => getServerSessionMock(...args),
  };
});
// Keep the provider options (incl. the real `authorize`) so tests can call it.
vi.mock("next-auth/providers/credentials", () => ({
  default: (opts: Record<string, unknown>) => ({ id: "credentials", type: "credentials", ...opts }),
}));

// Silence pino in tests.
process.env.LOG_LEVEL = "silent";

export {};
