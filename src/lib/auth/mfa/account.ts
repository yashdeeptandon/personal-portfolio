import { Types } from "mongoose";
import dbConnect from "@/lib/db/connection";
import User from "@/models/User";
import type { TwoFactorMethod } from "@/types";
import { invalidateUserAuthState } from "@/lib/auth/userAuthState";
import { decryptSecret } from "./crypto";
import { countRemainingRecoveryCodes, newRecoveryCodeSet } from "./recovery";

/** User fields the MFA flows need, including the normally-hidden secrets. */
export interface MfaUser {
  _id: Types.ObjectId;
  email: string;
  name: string;
  role: "admin" | "user";
  isActive: boolean;
  password?: string;
  sessionVersion?: number;
  twoFactor?: {
    enabled?: boolean;
    method?: TwoFactorMethod | null;
    totpSecretEnc?: string | null;
    totpLastStep?: number | null;
    recoveryCodes?: { hash: string; usedAt: Date | null }[];
    enabledAt?: Date | null;
    methodChangedAt?: Date | null;
    recoveryCodesGeneratedAt?: Date | null;
  };
}

export async function loadMfaUser(userId: string | Types.ObjectId, withPassword = false): Promise<MfaUser | null> {
  await dbConnect();
  if (!Types.ObjectId.isValid(String(userId))) return null;
  const select = ["+twoFactor.totpSecretEnc", "+twoFactor.totpLastStep", withPassword ? "+password" : ""]
    .filter(Boolean)
    .join(" ");
  return User.findById(userId).select(select).lean<MfaUser | null>();
}

/** Context string bound into the TOTP ciphertext (AES-GCM AAD). */
export const totpAad = (userId: string | Types.ObjectId) => `totp:${String(userId)}`;

export function decryptUserTotpSecret(user: MfaUser): string | null {
  const enc = user.twoFactor?.totpSecretEnc;
  if (!enc) return null;
  return decryptSecret(enc, totpAad(user._id));
}

/**
 * Records an accepted TOTP time-step atomically. The filter only matches while
 * the stored step is older, so the same code (same step) can't be accepted
 * twice — even by two concurrent requests.
 */
export async function consumeTotpStep(userId: string | Types.ObjectId, step: number): Promise<boolean> {
  const res = await User.updateOne(
    {
      _id: new Types.ObjectId(String(userId)),
      $or: [{ "twoFactor.totpLastStep": null }, { "twoFactor.totpLastStep": { $lt: step } }],
    },
    { $set: { "twoFactor.totpLastStep": step } }
  );
  return res.modifiedCount === 1;
}

/**
 * Turns 2FA on, or switches its method, after the new factor was verified.
 * Bumps `sessionVersion` so every other session is revoked. Generates
 * recovery codes when the account has none (first enable) or when asked.
 * Returns the plaintext recovery codes when a new set was generated.
 */
export async function activateTwoFactor(
  userId: string,
  method: TwoFactorMethod,
  opts: { totpSecretEnc?: string | null; totpStep?: number | null; forceNewRecoveryCodes?: boolean } = {}
): Promise<{ recoveryCodes: string[] | null }> {
  await dbConnect();
  const remaining = await countRemainingRecoveryCodes(userId);
  const current = await User.findById(userId).select("twoFactor.enabled").lean<MfaUser | null>();
  const now = new Date();

  const set: Record<string, unknown> = {
    "twoFactor.enabled": true,
    "twoFactor.method": method,
    "twoFactor.methodChangedAt": now,
    "twoFactor.totpSecretEnc": method === "totp" ? opts.totpSecretEnc ?? null : null,
    "twoFactor.totpLastStep": method === "totp" ? opts.totpStep ?? null : null,
  };
  if (!current?.twoFactor?.enabled) set["twoFactor.enabledAt"] = now;

  let recoveryCodes: string[] | null = null;
  if (opts.forceNewRecoveryCodes || remaining === 0) {
    const fresh = newRecoveryCodeSet(userId);
    recoveryCodes = fresh.codes;
    set["twoFactor.recoveryCodes"] = fresh.stored;
    set["twoFactor.recoveryCodesGeneratedAt"] = now;
  }

  await User.updateOne({ _id: new Types.ObjectId(userId) }, { $set: set, $inc: { sessionVersion: 1 } });
  invalidateUserAuthState(userId);
  return { recoveryCodes };
}

/** Removes every 2FA artifact and revokes all sessions. */
export async function disableTwoFactor(userId: string): Promise<void> {
  await dbConnect();
  await User.updateOne(
    { _id: new Types.ObjectId(userId) },
    {
      $set: {
        "twoFactor.enabled": false,
        "twoFactor.method": null,
        "twoFactor.totpSecretEnc": null,
        "twoFactor.totpLastStep": null,
        "twoFactor.recoveryCodes": [],
        "twoFactor.enabledAt": null,
        "twoFactor.methodChangedAt": new Date(),
        "twoFactor.recoveryCodesGeneratedAt": null,
      },
      $inc: { sessionVersion: 1 },
    }
  );
  invalidateUserAuthState(userId);
}

/** Admin is required to use 2FA (product decision). Disabling is opt-in via env. */
export function isTwoFactorDisableAllowed(): boolean {
  return process.env.ALLOW_ADMIN_2FA_DISABLE === "true";
}

export interface TwoFactorStatus {
  enabled: boolean;
  method: TwoFactorMethod | null;
  enabledAt: string | null;
  methodChangedAt: string | null;
  recoveryCodesRemaining: number;
  recoveryCodesGeneratedAt: string | null;
  disableAllowed: boolean;
}

/** Safe public view of a user's 2FA state — never includes secrets or code hashes. */
export async function getTwoFactorStatus(userId: string): Promise<TwoFactorStatus | null> {
  await dbConnect();
  const u = await User.findById(userId)
    .select("twoFactor.enabled twoFactor.method twoFactor.enabledAt twoFactor.methodChangedAt twoFactor.recoveryCodesGeneratedAt")
    .lean<MfaUser | null>();
  if (!u) return null;
  const tf = u.twoFactor ?? {};
  return {
    enabled: !!tf.enabled,
    method: tf.enabled ? tf.method ?? null : null,
    enabledAt: tf.enabledAt ? new Date(tf.enabledAt).toISOString() : null,
    methodChangedAt: tf.methodChangedAt ? new Date(tf.methodChangedAt).toISOString() : null,
    recoveryCodesRemaining: tf.enabled ? await countRemainingRecoveryCodes(userId) : 0,
    recoveryCodesGeneratedAt: tf.recoveryCodesGeneratedAt ? new Date(tf.recoveryCodesGeneratedAt).toISOString() : null,
    disableAllowed: isTwoFactorDisableAllowed(),
  };
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return "your email";
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${"•".repeat(Math.max(1, Math.min(6, local.length - visible.length)))}@${domain}`;
}
