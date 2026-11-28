"use client";

import { useCallback, useEffect, useState } from "react";
import ChartCard from "@/components/ui/ChartCard";
import StatusMessage from "@/components/ui/StatusMessage";
import { ChartEmpty } from "@/components/ui/chart-kit";
import { SkeletonCard } from "@/components/ui/Skeleton";
import TimelineEventRow from "./TimelineEventRow";
import type { TimelineEvent } from "@/types/techPerformance";

const PAGE_SIZE = 20;

// Self-contained fetch, not routed through useTechPerformanceData — same
// "own secondary fetch" precedent as RunningTab/ECGTab on the sibling
// /performance dashboard, since cursor pagination doesn't fit the
// fetch-once-on-mount shape the shared hook uses for every other section.
export default function ActivityTimeline() {
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const load = useCallback(async (before: string | null, append: boolean) => {
    const url = new URL("/api/tech-performance/timeline", window.location.origin);
    url.searchParams.set("limit", String(PAGE_SIZE));
    if (before) url.searchParams.set("before", before);

    const res = await fetch(url.toString());
    const body = await res.json();
    if (!res.ok || !body.success) throw new Error(body.message || "Failed to load timeline");

    const data = body.data as { events: TimelineEvent[]; nextCursor: string | null };
    setEvents((prev) => (append ? [...prev, ...data.events] : data.events));
    setCursor(data.nextCursor);
    setHasMore(Boolean(data.nextCursor));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    load(null, false)
      .catch((err: Error) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setIsLoading(false));
    return () => {
      cancelled = true;
    };
  }, [load]);

  const loadMore = async () => {
    setIsLoadingMore(true);
    try {
      await load(cursor, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load more");
    } finally {
      setIsLoadingMore(false);
    }
  };

  return (
    <ChartCard
      index="01"
      title="Developer Activity Timeline"
      subtitle="Commits, PRs, coding sessions, and milestones — most recent first"
      fullWidth
      expandable={false}
    >
      {isLoading && (
        <div className="space-y-px" role="status" aria-label="Loading timeline">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} className="h-12" />
          ))}
        </div>
      )}

      {!isLoading && error && (
        <StatusMessage kind="error" title="Timeline unavailable">{error}</StatusMessage>
      )}

      {!isLoading && !error && events.length === 0 && (
        <ChartEmpty height={160} label="No activity recorded yet" />
      )}

      {!isLoading && !error && events.length > 0 && (
        <>
          <ol className="border-t border-border">
            {events.map((event, i) => (
              <TimelineEventRow key={`${event.provider}-${event.type}-${event.timestamp}-${i}`} event={event} />
            ))}
          </ol>
          {hasMore && (
            <button
              type="button"
              onClick={loadMore}
              disabled={isLoadingMore}
              aria-busy={isLoadingMore}
              className="micro-cap mt-4 w-full border border-border py-3 text-muted-foreground transition-colors hover:border-foreground hover:text-foreground disabled:opacity-50"
            >
              {isLoadingMore ? "Loading…" : "Load more"}
            </button>
          )}
        </>
      )}
    </ChartCard>
  );
}
