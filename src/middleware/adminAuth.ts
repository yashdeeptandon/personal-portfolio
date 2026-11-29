import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/config";
import {
  unauthorizedResponse,
  forbiddenResponse,
  withErrorHandling,
} from "@/lib/utils/response";
import { logAuthEvent, logSecurityEvent } from "@/lib/utils/logger";
import { API_MESSAGES } from "@/lib/utils/constants";
import { isSameOriginRequest } from "@/lib/auth/mfa/origin";

/**
 * Admin authentication middleware
 * Ensures user is authenticated and has admin role
 */
export function withAdminAuth(
  handler: (request: NextRequest, context?: any) => Promise<NextResponse>
) {
  return withErrorHandling(
    async (
      request: NextRequest | Request,
      context?: any
    ): Promise<NextResponse> => {
      const nextRequest = request as NextRequest;
      const session = await getServerSession(authOptions);
      const pathname = new URL(nextRequest.url).pathname;
      const method = nextRequest.method;

      // CSRF: cookie-authenticated state changes must not come from another
      // site. Lenient mode only rejects when the browser says it's cross-site.
      if (!["GET", "HEAD", "OPTIONS"].includes(method) && !isSameOriginRequest(nextRequest, "lenient")) {
        logSecurityEvent("admin_cross_origin_blocked", "high", {
          endpoint: pathname,
          method,
          origin: request.headers.get("origin") || "none",
        });
        return forbiddenResponse(API_MESSAGES.FORBIDDEN);
      }

      // Check if user is authenticated
      if (!session || !session.user) {
        logAuthEvent("unauthorized_access", undefined, undefined, {
          endpoint: pathname,
          method,
          reason: "No session",
        });

        logSecurityEvent("unauthorized_admin_access", "medium", {
          endpoint: pathname,
          method,
          ipAddress: request.headers.get("x-forwarded-for") || "unknown",
          userAgent: request.headers.get("user-agent") || "unknown",
        });

        return unauthorizedResponse(API_MESSAGES.UNAUTHORIZED);
      }

      // Check if user has admin role
      if (session.user.role !== "admin") {
        logAuthEvent("forbidden_access", session.user.id, session.user.email, {
          endpoint: pathname,
          method,
          role: session.user.role,
          reason: "Insufficient privileges",
        });

        logSecurityEvent("forbidden_admin_access", "high", {
          endpoint: pathname,
          method,
          userId: session.user.id,
          userEmail: session.user.email,
          userRole: session.user.role,
          ipAddress: request.headers.get("x-forwarded-for") || "unknown",
        });

        return forbiddenResponse(API_MESSAGES.FORBIDDEN);
      }

      // Defence in depth: sessions are only ever issued after a verified
      // second factor, and carry that fact; refuse anything else.
      if (session.user.mfa !== true) {
        logSecurityEvent("admin_access_without_mfa", "high", {
          endpoint: pathname,
          method,
          userId: session.user.id,
        });
        return unauthorizedResponse(API_MESSAGES.UNAUTHORIZED);
      }

      // Check if user account is active
      if (!session.user.isActive) {
        logAuthEvent(
          "inactive_account_access",
          session.user.id,
          session.user.email,
          {
            endpoint: pathname,
            method,
            reason: "Account inactive",
          }
        );

        return forbiddenResponse("Account is inactive");
      }

      // Log successful admin access
      logAuthEvent("admin_access", session.user.id, session.user.email, {
        endpoint: pathname,
        method,
        role: session.user.role,
      });
      return handler(nextRequest, context);
    }
  );
}

/**
 * Check if current session has admin privileges
 * Used in React components and pages
 */
export async function checkAdminAuth(request?: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return { isAdmin: false, user: null, error: "Not authenticated" };
    }

    if (session.user.role !== "admin") {
      return {
        isAdmin: false,
        user: session.user,
        error: "Insufficient privileges",
      };
    }

    if (!session.user.isActive) {
      return { isAdmin: false, user: session.user, error: "Account inactive" };
    }

    if (session.user.mfa !== true) {
      return { isAdmin: false, user: session.user, error: "Two-factor verification required" };
    }

    return { isAdmin: true, user: session.user, error: null };
  } catch (error) {
    return { isAdmin: false, user: null, error: "Authentication check failed" };
  }
}

/**
 * Admin role validation for client-side components
 */
export function validateAdminRole(user: any): boolean {
  return user && user.role === "admin" && user.isActive && user.mfa === true;
}
