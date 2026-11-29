import { withAdminAuth } from "@/middleware/adminAuth";
import dbConnect from "@/lib/db/connection";
import Blog from "@/models/Blog";
import { successResponse, withErrorHandling } from "@/lib/utils/response";
import { ADMIN_LIST_PROJECTION, toAdminSummary, type BlogLike } from "@/lib/blog/mappers";
import { countBlogSubscribers } from "@/services/blog/notify";
import type { BlogStats } from "@/types/blog";

// GET /api/admin/blog/stats
export const GET = withAdminAuth(
  withErrorHandling(async () => {
    await dbConnect();
    const [byStatus, totals, recent, subscribers] = await Promise.all([
      Blog.aggregate<{ _id: string; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Blog.aggregate<{ _id: null; views: number; likes: number }>([
        { $group: { _id: null, views: { $sum: "$views" }, likes: { $sum: "$likes" } } },
      ]),
      Blog.find().select(ADMIN_LIST_PROJECTION).sort({ updatedAt: -1 }).limit(5).lean<BlogLike[]>(),
      countBlogSubscribers().catch(() => 0),
    ]);

    const count = (s: string) => byStatus.find((b) => b._id === s)?.count ?? 0;
    const stats: BlogStats = {
      total: byStatus.reduce((n, b) => n + b.count, 0),
      published: count("published"),
      drafts: count("draft"),
      scheduled: count("scheduled"),
      archived: count("archived"),
      totalViews: totals[0]?.views ?? 0,
      totalLikes: totals[0]?.likes ?? 0,
      subscribers,
      recentlyUpdated: recent.map(toAdminSummary),
    };
    return successResponse("Stats retrieved", stats);
  })
);
