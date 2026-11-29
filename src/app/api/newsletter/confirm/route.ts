import { NextRequest } from "next/server";
import dbConnect from "@/lib/db/connection";
import Newsletter from "@/models/Newsletter";
import {
  successResponse,
  errorResponse,
  notFoundResponse,
  validationErrorResponse,
  withErrorHandling,
} from "@/lib/utils/response";
import { API_MESSAGES } from "@/lib/utils/constants";
import { verifyConfirmToken } from "@/lib/newsletter/unsubscribeToken";
import { emailService } from "@/services/email";

// POST /api/newsletter/confirm - Complete double opt-in (public)
//
// The signed, expiring token in the confirmation email is the proof that the
// address owner asked to subscribe; it's the only way a subscriber becomes
// `active`. POST-only (the page confirms on a button press) so mail scanners
// that prefetch links can't confirm on someone's behalf.
export const POST = withErrorHandling(async (request: NextRequest | Request) => {
  let body: unknown;
  try {
    body = await (request as NextRequest).json();
  } catch {
    return validationErrorResponse("Invalid request", "Body must be JSON");
  }

  const subscriberId = verifyConfirmToken((body as { token?: unknown } | null)?.token);
  if (!subscriberId) {
    return validationErrorResponse(
      "Invalid confirmation link",
      "This confirmation link is invalid or has expired. Please sign up again to get a new one."
    );
  }

  await dbConnect();
  try {
    const now = new Date();
    // Atomic transition so a double click (or two tabs) sends one welcome email.
    const activated = await Newsletter.findOneAndUpdate(
      { _id: subscriberId, status: { $ne: "active" } },
      { $set: { status: "active", confirmedAt: now, subscribedAt: now, unsubscribedAt: null } },
      { new: true }
    );

    if (!activated) {
      const exists = await Newsletter.exists({ _id: subscriberId });
      if (!exists) return notFoundResponse("This subscription no longer exists. Please sign up again.");
      return successResponse("Already confirmed", {
        message: "Your subscription is already confirmed.",
        status: "active",
      });
    }

    try {
      const result = await emailService.sendNewsletterWelcome({
        to: activated.email,
        name: activated.name,
        subscriberId: activated._id.toString(),
        preferences: activated.preferences,
      });
      if (!result.success) console.error("Failed to send welcome email:", result.error);
    } catch (emailError) {
      console.error("Welcome email error:", emailError);
    }

    return successResponse("Subscription confirmed", {
      message: "You're subscribed! A welcome email is on its way.",
      status: "active",
    });
  } catch (error) {
    console.error("Error confirming newsletter subscription:", error);
    return errorResponse(API_MESSAGES.INTERNAL_ERROR);
  }
});
