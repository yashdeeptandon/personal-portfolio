import { NextRequest, NextResponse } from "next/server";
import { notFoundResponse, successResponse, withErrorHandling } from "@/lib/utils/response";
import { API_MESSAGES } from "@/lib/utils/constants";
import { getPostBySlug } from "@/lib/blog/queries";
import { isValidSlug } from "@/lib/blog/slug";

type Params = { params: Promise<{ slug: string }> };

// GET /api/blog/[slug] — a single published post (full HTML body).
export const GET = withErrorHandling(async (_request: NextRequest | Request, context?: Params) => {
  const { slug } = (await context?.params) ?? { slug: "" };
  if (!isValidSlug(slug)) return notFoundResponse(API_MESSAGES.BLOG_NOT_FOUND);

  const result = await getPostBySlug(slug);
  if (result.kind === "redirect") {
    return NextResponse.json(
      { success: false, message: "Post has moved", data: { slug: result.slug } },
      { status: 308, headers: { Location: `/api/blog/${result.slug}` } }
    );
  }
  if (result.kind === "missing") return notFoundResponse(API_MESSAGES.BLOG_NOT_FOUND);
  return successResponse("Post retrieved", result.post);
});
