import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/db/connection";
import Blog from "@/models/Blog";
import { getClientIP, notFoundResponse, rateLimitResponse, successResponse, withErrorHandling } from "@/lib/utils/response";
import { isValidSlug } from "@/lib/blog/slug";
import {
  VIEW_COOKIE,
  cookieOptions,
  isBot,
  readTokens,
  serializeTokens,
  slugToken,
  viewLimiter,
} from "@/lib/blog/engagement";

type Params = { params: Promise<{ slug: string }> };

// POST /api/blog/[slug]/view — count one view per browser per post.
export const POST = withErrorHandling(async (request: NextRequest | Request, context?: Params) => {
  const req = request as NextRequest;
  const { slug } = (await context?.params) ?? { slug: "" };
  if (!isValidSlug(slug)) return notFoundResponse();

  if (isBot(req.headers.get("user-agent"))) {
    return successResponse("Ignored", { counted: false });
  }

  try {
    await viewLimiter.consume(getClientIP(req));
  } catch {
    return rateLimitResponse();
  }

  const token = slugToken(slug);
  const seen = readTokens(req, VIEW_COOKIE);
  if (seen.includes(token)) {
    return successResponse("Already counted", { counted: false });
  }

  await dbConnect();
  const result = await Blog.updateOne({ slug, status: "published" }, { $inc: { views: 1 } });
  if (result.matchedCount === 0) return notFoundResponse();

  const res: NextResponse = successResponse("View counted", { counted: true });
  res.cookies.set(VIEW_COOKIE, serializeTokens([...seen, token]), cookieOptions());
  return res;
});
