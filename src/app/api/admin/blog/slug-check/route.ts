import { NextRequest } from "next/server";
import { withAdminAuth } from "@/middleware/adminAuth";
import dbConnect from "@/lib/db/connection";
import Blog from "@/models/Blog";
import { successResponse, withErrorHandling } from "@/lib/utils/response";
import { ensureUniqueSlug, isValidSlug, slugify } from "@/lib/blog/slug";
import { isObjectId } from "@/lib/blog/admin-route";

// GET /api/admin/blog/slug-check?slug=&excludeId=
export const GET = withAdminAuth(
  withErrorHandling(async (request: NextRequest | Request) => {
    await dbConnect();
    const { searchParams } = new URL(request.url);
    const raw = searchParams.get("slug") ?? "";
    const excludeId = searchParams.get("excludeId");
    const normalized = slugify(raw);
    const valid = isValidSlug(normalized);
    if (!valid) {
      return successResponse("Slug checked", { slug: normalized, valid: false, available: false, suggestion: null });
    }
    const unique = await ensureUniqueSlug(Blog, normalized, excludeId && isObjectId(excludeId) ? excludeId : null);
    return successResponse("Slug checked", {
      slug: normalized,
      valid: true,
      available: unique === normalized,
      suggestion: unique === normalized ? null : unique,
    });
  })
);
