import mongoose, { Schema, Types } from "mongoose";

/**
 * A short-lived, server-side authentication challenge.
 *
 * The browser only ever holds an opaque random token (HttpOnly cookie); the
 * database stores its SHA-256. A challenge never grants access by itself —
 * it is only redeemable through NextAuth `authorize()` (purpose `login` or
 * `reissue`, status `verified`) or by the 2FA settings routes (`stepup`,
 * `enroll`). Expired documents are removed by the TTL index.
 *
 *  purpose  login    password ok → second factor (or forced enrollment) → session
 *           stepup   re-authentication before a sensitive settings change
 *           enroll   pending method change from settings (holds pending secret)
 *           reissue  re-issues the current browser's session after a change
 *
 *  status   pending → verified → consumed, or pending → locked (too many attempts)
 */

export type ChallengePurpose = "login" | "stepup" | "enroll" | "reissue";
export type ChallengeStatus = "pending" | "verified" | "consumed" | "locked";
export type ChallengeMethod = "email" | "totp";

export interface IAuthChallenge {
  _id: Types.ObjectId;
  tokenHash: string;
  userId: Types.ObjectId;
  purpose: ChallengePurpose;
  status: ChallengeStatus;
  /** Factor the user must present (login/stepup), or the method being enrolled. */
  method: ChallengeMethod | null;
  /** Login only: account has no 2FA yet and must enroll before a session. */
  needsEnrollment: boolean;
  /** Enrollment: the registered mailbox has been proven with an email OTP. */
  mailboxVerified: boolean;
  /** Enrollment target chosen after the mailbox proof (login enrollment). */
  enrollMethod: ChallengeMethod | null;
  otpHash: string | null;
  otpExpiresAt: Date | null;
  otpSentAt: Date | null;
  sendCount: number;
  attempts: number;
  maxAttempts: number;
  /** Encrypted TOTP secret awaiting first-code confirmation. */
  pendingTotpSecretEnc: string | null;
  uaHash: string | null;
  ip: string | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AuthChallengeSchema = new Schema<IAuthChallenge>(
  {
    tokenHash: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    purpose: { type: String, enum: ["login", "stepup", "enroll", "reissue"], required: true },
    status: { type: String, enum: ["pending", "verified", "consumed", "locked"], default: "pending" },
    method: { type: String, enum: ["email", "totp", null], default: null },
    needsEnrollment: { type: Boolean, default: false },
    mailboxVerified: { type: Boolean, default: false },
    enrollMethod: { type: String, enum: ["email", "totp", null], default: null },
    otpHash: { type: String, default: null },
    otpExpiresAt: { type: Date, default: null },
    otpSentAt: { type: Date, default: null },
    sendCount: { type: Number, default: 0, min: 0 },
    attempts: { type: Number, default: 0, min: 0 },
    maxAttempts: { type: Number, default: 5, min: 1 },
    pendingTotpSecretEnc: { type: String, default: null },
    uaHash: { type: String, default: null },
    ip: { type: String, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

AuthChallengeSchema.index({ tokenHash: 1 }, { unique: true });
AuthChallengeSchema.index({ userId: 1, purpose: 1, status: 1 });
// Mongo's TTL monitor runs about once a minute; code never relies on it for
// expiry (every read checks `expiresAt`), it only keeps the collection small.
AuthChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const AuthChallenge =
  (mongoose.models.AuthChallenge as mongoose.Model<IAuthChallenge>) ||
  mongoose.model<IAuthChallenge>("AuthChallenge", AuthChallengeSchema);

export default AuthChallenge;
