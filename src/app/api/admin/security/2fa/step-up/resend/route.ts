import { NextRequest } from "next/server";
import { withAdminAuth } from "@/middleware/adminAuth";
import { loadMfaUser } from "@/lib/auth/mfa/account";
import { mfaError } from "@/lib/auth/mfa/http";
import {
  resendForPurpose,
  settingsPreamble,
} from "@/lib/auth/mfa/settingsFlow";

export const POST = withAdminAuth(async (req: NextRequest) => {
  const pre = await settingsPreamble(req, { limit: false });
  if ("response" in pre) return pre.response;
  const user = await loadMfaUser(pre.userId);
  if (!user) return mfaError(401, "Unauthorized");
  return resendForPurpose(req, "stepup", pre.userId, user.email);
});
