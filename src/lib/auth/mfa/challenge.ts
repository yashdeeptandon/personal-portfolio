import { Types } from "mongoose";
import dbConnect from "@/lib/db/connection";
import AuthChallenge, {
  ChallengeMethod,
  ChallengePurpose,
  IAuthChallenge,
} from "@/models/AuthChallenge";
import { generateOpaqueToken, sha256Hex } from "./crypto";

/** Lifetimes. OTP lifetime is separate from (and shorter than) the challenge's. */
export const CHALLENGE_TTL_MS: Record<ChallengePurpose, number> = {
  login: 10 * 60 * 1000,
  stepup: 5 * 60 * 1000,
  enroll: 10 * 60 * 1000,
  reissue: 60 * 1000,
};
export const MAX_ATTEMPTS = 5;

export interface CreateChallengeInput {
  userId: string | Types.ObjectId;
  purpose: ChallengePurpose;
  method?: ChallengeMethod | null;
  needsEnrollment?: boolean;
  status?: "pending" | "verified";
  userAgent?: string | null;
  ip?: string | null;
  pendingTotpSecretEnc?: string | null;
  enrollMethod?: ChallengeMethod | null;
}

export const uaHash = (ua?: string | null) => (ua ? sha256Hex(ua).slice(0, 32) : null);

/**
 * Creates a challenge and returns the raw token for the cookie. Any earlier
 * live challenge of the same user + purpose is invalidated first, so only the
 * newest one (and its newest OTP) can ever succeed.
 */
export async function createChallenge(input: CreateChallengeInput): Promise<{ token: string; challenge: IAuthChallenge }> {
  await dbConnect();
  const userId = new Types.ObjectId(String(input.userId));
  await AuthChallenge.updateMany(
    { userId, purpose: input.purpose, status: { $in: ["pending", "verified"] } },
    { $set: { status: "consumed", otpHash: null, pendingTotpSecretEnc: null } }
  );

  const token = generateOpaqueToken();
  const challenge = await AuthChallenge.create({
    tokenHash: sha256Hex(token),
    userId,
    purpose: input.purpose,
    status: input.status ?? "pending",
    method: input.method ?? null,
    needsEnrollment: input.needsEnrollment ?? false,
    enrollMethod: input.enrollMethod ?? null,
    pendingTotpSecretEnc: input.pendingTotpSecretEnc ?? null,
    maxAttempts: MAX_ATTEMPTS,
    uaHash: uaHash(input.userAgent),
    ip: input.ip ?? null,
    expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS[input.purpose]),
  });
  return { token, challenge: challenge.toObject() as IAuthChallenge };
}

/**
 * Loads a live (pending or verified, unexpired) challenge for `purpose` by
 * raw cookie token. Bound to the User-Agent that created it, so a stolen
 * cookie replayed from another client is rejected.
 */
export async function loadChallenge(
  token: string | null,
  purpose: ChallengePurpose,
  userAgent?: string | null,
  statuses: ("pending" | "verified")[] = ["pending"]
): Promise<IAuthChallenge | null> {
  if (!token) return null;
  await dbConnect();
  const doc = await AuthChallenge.findOne({
    tokenHash: sha256Hex(token),
    purpose,
    status: { $in: statuses },
    expiresAt: { $gt: new Date() },
  }).lean<IAuthChallenge | null>();
  if (!doc) return null;
  if (doc.uaHash && doc.uaHash !== uaHash(userAgent)) return null;
  return doc;
}

/**
 * Atomically reserves one verification attempt. Returns the challenge as it
 * is *after* the increment, or null when it is no longer pending, expired or
 * out of attempts. Concurrent requests each consume their own attempt, so
 * parallel guessing gets no more tries than sequential guessing.
 */
export async function reserveAttempt(id: Types.ObjectId): Promise<IAuthChallenge | null> {
  return AuthChallenge.findOneAndUpdate(
    {
      _id: id,
      status: "pending",
      expiresAt: { $gt: new Date() },
      $expr: { $lt: ["$attempts", "$maxAttempts"] },
    },
    { $inc: { attempts: 1 } },
    { new: true }
  ).lean<IAuthChallenge | null>();
}

/** After a failed attempt: lock the challenge once the cap is reached. Returns remaining attempts. */
export async function recordFailure(ch: IAuthChallenge): Promise<number> {
  const remaining = Math.max(0, ch.maxAttempts - ch.attempts);
  if (remaining === 0) {
    await AuthChallenge.updateOne(
      { _id: ch._id, status: "pending" },
      { $set: { status: "locked", otpHash: null, pendingTotpSecretEnc: null } }
    );
  }
  return remaining;
}

/**
 * Conditional pending → verified transition. Only one caller can win, so a
 * code submitted twice concurrently verifies at most once. Clears the OTP
 * hash so it can never match again.
 */
export async function markVerified(id: Types.ObjectId, extra: Record<string, unknown> = {}): Promise<boolean> {
  const res = await AuthChallenge.updateOne(
    { _id: id, status: "pending", expiresAt: { $gt: new Date() } },
    { $set: { status: "verified", otpHash: null, otpExpiresAt: null, ...extra } }
  );
  return res.modifiedCount === 1;
}

/** Conditional update of a pending challenge (e.g. mailbox proven, method chosen). */
export async function updatePending(id: Types.ObjectId, set: Record<string, unknown>): Promise<boolean> {
  const res = await AuthChallenge.updateOne(
    { _id: id, status: "pending", expiresAt: { $gt: new Date() } },
    { $set: set }
  );
  return res.modifiedCount === 1;
}

/**
 * Redeems a verified challenge exactly once (verified → consumed). This is
 * the only way a challenge turns into anything: NextAuth `authorize()` calls
 * it for login/reissue, settings routes for step-up.
 */
export async function consumeVerified(
  token: string | null,
  purposes: ChallengePurpose[],
  userAgent?: string | null
): Promise<IAuthChallenge | null> {
  if (!token) return null;
  await dbConnect();
  const doc = await AuthChallenge.findOneAndUpdate(
    {
      tokenHash: sha256Hex(token),
      purpose: { $in: purposes },
      status: "verified",
      expiresAt: { $gt: new Date() },
    },
    { $set: { status: "consumed", pendingTotpSecretEnc: null } },
    { new: false }
  ).lean<IAuthChallenge | null>();
  if (!doc) return null;
  if (doc.uaHash && doc.uaHash !== uaHash(userAgent)) return null;
  return doc;
}

/** Invalidates every live challenge of a user (e.g. after a 2FA change). */
export async function invalidateUserChallenges(userId: string | Types.ObjectId, purposes?: ChallengePurpose[]) {
  await AuthChallenge.updateMany(
    {
      userId: new Types.ObjectId(String(userId)),
      status: { $in: ["pending", "verified"] },
      ...(purposes ? { purpose: { $in: purposes } } : {}),
    },
    { $set: { status: "consumed", otpHash: null, pendingTotpSecretEnc: null } }
  );
}
