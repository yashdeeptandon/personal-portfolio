import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/config";

/** Fields anonymous visitors may see. Contributor email and moderation data stay private. */
export const PUBLIC_TESTIMONIAL_FIELDS =
  "name company position avatar content rating featured order projectId linkedinUrl createdAt";

export const TESTIMONIAL_SORT_FIELDS = ["createdAt", "rating", "order", "name", "featured"] as const;

export const MAX_SEARCH_LENGTH = 100;
export const MAX_PAGE_SIZE = 50;
export const QUERY_TIME_LIMIT_MS = 2000;

/** True only for an active admin session (mirrors withAdminAuth). */
export async function isAdminRequest(): Promise<boolean> {
  const session = await getServerSession(authOptions);
  return Boolean(session?.user && session.user.role === "admin" && session.user.isActive);
}

/** Escape a user string so it matches literally inside a MongoDB $regex. */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
