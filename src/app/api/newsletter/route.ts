import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import dbConnect from "@/lib/db/connection";
import Newsletter from "@/models/Newsletter";
import Analytics from "@/models/Analytics";
import { authOptions } from "@/lib/auth/config";
import {
  newsletterCreateSchema,
  paginationSchema,
} from "@/lib/validation/schemas";
import {
  successResponse,
  errorResponse,
  unauthorizedResponse,
  validationErrorResponse,
  withErrorHandling,
  parsePaginationParams,
  createPaginationMeta,
  getClientIP,
  getUserAgent,
  parseUserAgent,
  rateLimitResponse,
} from "@/lib/utils/response";
import { RateLimiterMemory } from "rate-limiter-flexible";
import { allowAutoMail } from "@/lib/email/autoMailThrottle";
import { logSecurityEvent } from "@/lib/utils/logger";
import { API_MESSAGES, ANALYTICS_EVENTS } from "@/lib/utils/constants";
import { emailService } from "@/services/email";

// GET /api/newsletter - Get all newsletter subscribers (admin only)
export const GET = withErrorHandling(async (request: NextRequest | Request) => {
  const nextRequest = request as NextRequest;
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== "admin") {
    return unauthorizedResponse(API_MESSAGES.UNAUTHORIZED);
  }

  await dbConnect();

  const { searchParams } = new URL(nextRequest.url);
  const { page, limit, sort, order, search, skip } =
    parsePaginationParams(searchParams);

  // Build query
  let query: any = {};

  // Add search functionality
  if (search) {
    query.$or = [
      { email: { $regex: search, $options: "i" } },
      { name: { $regex: search, $options: "i" } },
    ];
  }

  // Filter by status
  const status = searchParams.get("status");
  if (status) {
    query.status = status;
  }

  // Filter by source
  const source = searchParams.get("source");
  if (source) {
    query.source = source;
  }

  // Build sort object
  let sortObj: any = {};
  sortObj[sort] = order;

  try {
    // Get total count for pagination
    const total = await Newsletter.countDocuments(query);

    // Get subscribers with pagination
    const subscribers = await Newsletter.find(query)
      .sort(sortObj)
      .skip(skip)
      .limit(limit)
      .lean();

    const pagination = createPaginationMeta(page, limit, total);

    return successResponse(
      "Newsletter subscribers retrieved successfully",
      subscribers,
      200,
      pagination
    );
  } catch (error) {
    console.error("Error fetching newsletter subscribers:", error);
    return errorResponse(API_MESSAGES.INTERNAL_ERROR);
  }
});

// Anonymous subscribe attempts per client IP (IP comes from the proxy, see getClientIP).
const subscribeLimiter = new RateLimiterMemory({
  keyPrefix: "newsletter_subscribe",
  points: 5,
  duration: 10 * 60,
});

const SUBSCRIBED_MESSAGE =
  "Thanks for subscribing! If this address isn't already on the list, a welcome email is on its way.";

// POST /api/newsletter - Subscribe to newsletter (public)
//
// The response is identical for new, existing and reactivated addresses so it
// can't be used to test who is on the list, and welcome mail to the supplied
// address is throttled per recipient (see allowAutoMail) so the endpoint can't
// be used to mail-bomb a third party.
export const POST = withErrorHandling(
  async (request: NextRequest | Request) => {
    const nextRequest = request as NextRequest;

    const ipAddress = getClientIP(nextRequest);
    try {
      await subscribeLimiter.consume(ipAddress);
    } catch {
      logSecurityEvent("newsletter_rate_limited", "low", { ipAddress });
      return rateLimitResponse();
    }

    await dbConnect();

    try {
      const body = await nextRequest.json();

      // Validate request body
      const { error, value } = newsletterCreateSchema.validate(body);
      if (error) {
        return validationErrorResponse(
          API_MESSAGES.VALIDATION_ERROR,
          error.details[0].message
        );
      }
      value.email = value.email.trim().toLowerCase();

      const ok = () =>
        successResponse("Newsletter subscription received", {
          message: SUBSCRIBED_MESSAGE,
        });

      const sendWelcome = async (sub: {
        email: string;
        name?: string;
        _id: { toString(): string };
        preferences?: unknown;
      }) => {
        if (!(await allowAutoMail(sub.email))) {
          logSecurityEvent("newsletter_welcome_throttled", "low", { ipAddress });
          return;
        }
        try {
          const result = await emailService.sendNewsletterWelcome({
            to: sub.email,
            name: sub.name,
            subscriberId: sub._id.toString(),
            preferences: sub.preferences as never,
          });
          if (!result.success) {
            console.error("Failed to send welcome email:", result.error);
          }
        } catch (emailError) {
          // Don't fail the request if email fails
          console.error("Welcome email error:", emailError);
        }
      };

      const existingSubscriber = await Newsletter.findOne({
        email: value.email,
      });

      if (existingSubscriber) {
        if (existingSubscriber.status !== "active") {
          // Reactivate subscription
          existingSubscriber.status = "active";
          existingSubscriber.subscribedAt = new Date();
          existingSubscriber.preferences = {
            ...existingSubscriber.preferences,
            ...value.preferences,
          };
          await existingSubscriber.save();
          await sendWelcome(existingSubscriber);
        }
        return ok();
      }

      const userAgent = getUserAgent(nextRequest);
      const deviceInfo = parseUserAgent(userAgent);

      // Create new newsletter subscription
      const subscriber = new Newsletter({
        ...value,
        ipAddress,
        userAgent,
      });

      await subscriber.save();

      // Track analytics
      try {
        const analytics = new Analytics({
          type: ANALYTICS_EVENTS.NEWSLETTER_SUBSCRIPTION,
          path: "/newsletter",
          referrer: nextRequest.headers.get("referer"),
          userAgent,
          ipAddress,
          device: deviceInfo.device,
          browser: deviceInfo.browser,
          os: deviceInfo.os,
          metadata: {
            subscriberId: subscriber._id,
            email: subscriber.email,
            source: subscriber.source,
            preferences: subscriber.preferences,
          },
        });

        await analytics.save();
      } catch (analyticsError) {
        // Don't fail the request if analytics fails
        console.error("Analytics error:", analyticsError);
      }

      await sendWelcome(subscriber);
      return ok();
    } catch (error) {
      console.error("Error creating newsletter subscription:", error);
      return errorResponse(API_MESSAGES.INTERNAL_ERROR);
    }
  }
);
