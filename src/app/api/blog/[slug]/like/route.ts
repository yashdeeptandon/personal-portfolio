import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/db/connection";
import Blog from "@/models/Blog";
import { getClientIP, notFoundResponse, rateLimitResponse, successResponse, withErrorHandling } from "@/lib/utils/response";
import { isValidSlug } from "@/lib/blog/slug";
import { LIKE_COOKIE, cookieOptions, likeLimiter, readTokens, serializeTokens, slugToken } from "@/lib/blog/engagement";

type Params = { params: Promise<{ slug: string }> };

async function likesFor(slug: string): Promise<number | null> {
  await dbConnect();
  const doc = await Blog.findOne({ slug, status: "published" }).select("likes").lean<{ likes: number } | null>();
  return doc ? doc.likes ?? 0 : null;
}

// GET /api/blog/[slug]/like — current count + whether this browser liked it.
export const GET = withErrorHandling(async (request: NextRequest | Request, context?: Params) => {
  const req = request as NextRequest;
  const { slug } = (await context?.params) ?? { slug: "" };
  if (!isValidSlug(slug)) return notFoundResponse();
  const likes = await likesFor(slug);
  if (likes === null) return notFoundResponse();
  const liked = readTokens(req, LIKE_COOKIE).includes(slugToken(slug));
  return successResponse("Likes", { likes, liked });
});

// POST /api/blog/[slug]/like — toggle like for this browser.
export const POST = withErrorHandling(async (request: NextRequest | Request, context?: Params) => {
  const req = request as NextRequest;
  const { slug } = (await context?.params) ?? { slug: "" };
  if (!isValidSlug(slug)) return notFoundResponse();

  try {
    await likeLimiter.consume(getClientIP(req));
  } catch {
    return rateLimitResponse();
  }

  const token = slugToken(slug);
  const tokens = readTokens(req, LIKE_COOKIE);
  const liked = tokens.includes(token);

  await dbConnect();
  const doc = await Blog.findOneAndUpdate(
    { slug, status: "published", ...(liked ? { likes: { $gt: 0 } } : {}) },
    { $inc: { likes: liked ? -1 : 1 } },
    { new: true, projection: { likes: 1 } }
  ).lean<{ likes: number } | null>();

  if (!doc) {
    // Either not found, or un-liking a post already at 0 → just clear the cookie.
    const likes = await likesFor(slug);
    if (likes === null) return notFoundResponse();
    const res: NextResponse = successResponse("Likes", { likes, liked: false });
    res.cookies.set(LIKE_COOKIE, serializeTokens(tokens.filter((t) => t !== token)), cookieOptions());
    return res;
  }

  const next = liked ? tokens.filter((t) => t !== token) : [...tokens, token];
  const res: NextResponse = successResponse(liked ? "Unliked" : "Liked", { likes: doc.likes, liked: !liked });
  res.cookies.set(LIKE_COOKIE, serializeTokens(next), cookieOptions());
  return res;
});
