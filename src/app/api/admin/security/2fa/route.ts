import { NextRequest } from "next/server";
import { withAdminAuth } from "@/middleware/adminAuth";
import { getTwoFactorStatus } from "@/lib/auth/mfa/account";
import { mfaError, mfaJson } from "@/lib/auth/mfa/http";
import { sessionUserId } from "@/lib/auth/mfa/settingsFlow";

/** Current 2FA status. Never returns secrets, code hashes or recovery codes. */
export const GET = withAdminAuth(async (_req: NextRequest) => {
  const userId = await sessionUserId();
  const status = userId ? await getTwoFactorStatus(userId) : null;
  if (!status) return mfaError(404, "Not found");
  return mfaJson({ success: true, data: status });
});
