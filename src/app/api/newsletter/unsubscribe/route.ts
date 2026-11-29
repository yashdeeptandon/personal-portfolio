import { NextRequest } from "next/server";
import dbConnect from "@/lib/db/connection";
import Newsletter from "@/models/Newsletter";
import {
  successResponse,
  errorResponse,
  validationErrorResponse,
  withErrorHandling,
} from "@/lib/utils/response";
import { API_MESSAGES } from "@/lib/utils/constants";
import { verifyUnsubscribeToken } from "@/lib/newsletter/unsubscribeToken";

const DONE = {
  message: "You have been unsubscribed from the newsletter.",
  status: "unsubscribed",
} as const;

// POST /api/newsletter/unsubscribe - Unsubscribe via a signed link token (public)
//
// Only a server-issued HMAC token authorizes the change; a bare email or
// subscriber id is rejected. The response is identical whether or not the
// subscriber still exists or was already unsubscribed, so it reveals nothing
// about list membership. There is deliberately no GET: mail scanners and link
// prefetchers must not be able to unsubscribe people by following a link.
export const POST = withErrorHandling(async (request: NextRequest | Request) => {
  let body: unknown;
  try {
    body = await (request as NextRequest).json();
  } catch {
    return validationErrorResponse("Invalid request", "Body must be JSON");
  }

  const token = (body as { token?: unknown } | null)?.token;
  const subscriberId = verifyUnsubscribeToken(token);
  if (!subscriberId) {
    return validationErrorResponse(
      "Invalid unsubscribe link",
      "This unsubscribe link is invalid or incomplete."
    );
  }

  await dbConnect();
  try {
    await Newsletter.updateOne(
      { _id: subscriberId, status: { $ne: "unsubscribed" } },
      { $set: { status: "unsubscribed", unsubscribedAt: new Date() } }
    );
    return successResponse("Unsubscribed", DONE);
  } catch (error) {
    console.error("Error unsubscribing from newsletter:", error);
    return errorResponse(API_MESSAGES.INTERNAL_ERROR);
  }
});
