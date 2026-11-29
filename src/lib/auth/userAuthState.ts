import mongoose from "mongoose";
import dbConnect from "@/lib/db/connection";
import User from "@/models/User";

/**
 * Current, authoritative auth facts for a user, read from the database.
 *
 * JWT sessions are stateless, so without this a role/isActive change (or a
 * password reset) would not take effect until the 30-day token expired. The
 * NextAuth `jwt` callback calls this on every session check; a short
 * in-process cache keeps that to at most one DB read per user per TTL. The app
 * runs as a single long-lived Node process, so the Map is shared by all
 * requests.
 */

export interface UserAuthState {
  role: string;
  isActive: boolean;
  name?: string;
  email?: string;
  passwordChangedAt?: Date | null;
  sessionVersion?: number;
}

/** Max delay before a deactivation/demotion/password change takes effect. */
export const AUTH_STATE_TTL_MS = parseInt(process.env.AUTH_STATE_TTL_MS || "30000", 10);

const cache = new Map<string, { state: UserAuthState | null; at: number }>();

/**
 * Returns the user's current auth state, or `null` when the user no longer
 * exists. Throws if the database can't be reached (callers must fail closed).
 */
export async function getUserAuthState(userId: string, now = Date.now()): Promise<UserAuthState | null> {
  const hit = cache.get(userId);
  if (hit && now - hit.at < AUTH_STATE_TTL_MS) return hit.state;

  let state: UserAuthState | null = null;
  if (mongoose.isValidObjectId(userId)) {
    await dbConnect();
    const user = await User.findById(userId)
      .select("role isActive name email passwordChangedAt sessionVersion")
      .lean<UserAuthState | null>();
    state = user
      ? {
          role: user.role,
          isActive: user.isActive,
          name: user.name,
          email: user.email,
          passwordChangedAt: user.passwordChangedAt ?? null,
          sessionVersion: user.sessionVersion ?? 0,
        }
      : null;
  }

  cache.set(userId, { state, at: now });
  return state;
}

/** Drop a cached entry, e.g. right after changing a user's role or password. */
export function invalidateUserAuthState(userId?: string): void {
  if (userId) cache.delete(userId);
  else cache.clear();
}
