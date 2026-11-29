import type { PublicPostSummary } from "@/types/blog";
import PostRow from "./PostRow";

export default function PostList({
  posts,
  startIndex = 0,
  emptyTitle = "Nothing here yet",
  emptyBody = "New articles will appear here as soon as they are published.",
}: {
  posts: PublicPostSummary[];
  startIndex?: number;
  emptyTitle?: string;
  emptyBody?: string;
}) {
  if (posts.length === 0) {
    return (
      <div className="border-y border-border py-20 text-center">
        <p className="micro-cap text-muted-foreground">00 — Empty</p>
        <h3 className="mt-4 display-sm text-foreground">{emptyTitle}</h3>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{emptyBody}</p>
      </div>
    );
  }
  return (
    <ol className="border-t border-foreground">
      {posts.map((post, i) => (
        <PostRow key={post.id} post={post} index={startIndex + i} />
      ))}
    </ol>
  );
}
