import { Types } from "mongoose";
import User from "@/models/User";
import {
  generateRecoveryCode,
  macHash,
  normalizeRecoveryCode,
  RECOVERY_CODE_PATTERN,
} from "./crypto";

export const RECOVERY_CODE_COUNT = 10;

/** Keyed + user-bound hash: a DB leak alone can't be brute-forced or reused across accounts. */
export const recoveryHash = (userId: string, code: string) =>
  macHash("recovery", `${userId}:${normalizeRecoveryCode(code)}`);

/** Fresh set of plaintext codes + their stored form. Plaintext is returned once, never stored. */
export function newRecoveryCodeSet(userId: string): { codes: string[]; stored: { hash: string; usedAt: null }[] } {
  const codes = new Set<string>();
  while (codes.size < RECOVERY_CODE_COUNT) codes.add(generateRecoveryCode());
  const list = [...codes];
  return { codes: list, stored: list.map((c) => ({ hash: recoveryHash(userId, c), usedAt: null })) };
}

/**
 * Replaces the user's recovery codes; every previous code stops working in
 * the same write. Returns the plaintext codes for one-time display.
 */
export async function regenerateRecoveryCodes(userId: string): Promise<string[]> {
  const { codes, stored } = newRecoveryCodeSet(userId);
  await User.updateOne(
    { _id: new Types.ObjectId(userId) },
    { $set: { "twoFactor.recoveryCodes": stored, "twoFactor.recoveryCodesGeneratedAt": new Date() } }
  );
  return codes;
}

/**
 * Marks a recovery code used, atomically: the update only matches while that
 * exact code is still unused, so concurrent submissions of the same code
 * succeed at most once.
 */
export async function consumeRecoveryCode(userId: string, input: string): Promise<boolean> {
  const normalized = normalizeRecoveryCode(input);
  if (!RECOVERY_CODE_PATTERN.test(normalized)) return false;
  const hash = recoveryHash(userId, normalized);
  const res = await User.updateOne(
    {
      _id: new Types.ObjectId(userId),
      "twoFactor.enabled": true,
      "twoFactor.recoveryCodes": { $elemMatch: { hash, usedAt: null } },
    },
    { $set: { "twoFactor.recoveryCodes.$[c].usedAt": new Date() } },
    { arrayFilters: [{ "c.hash": hash, "c.usedAt": null }] }
  );
  return res.modifiedCount === 1;
}

export async function countRemainingRecoveryCodes(userId: string): Promise<number> {
  const u = await User.findById(userId).select("+twoFactor.recoveryCodes").lean<{
    twoFactor?: { recoveryCodes?: { usedAt: Date | null }[] };
  } | null>();
  return (u?.twoFactor?.recoveryCodes ?? []).filter((c) => !c.usedAt).length;
}
