"use client";

import { useState, useEffect, useCallback } from "react";
import { BarChart3, Calendar, Eye, MousePointerClick, Users } from "lucide-react";
import StatusMessage from "@/components/ui/StatusMessage";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface AnalyticsData {
  overview: {
    totalEvents: number;
    uniqueVisitors: number;
    pageViews: number;
    bounceRate: number;
  };
  topPages: Array<{ page: string; views: number }>;
  topReferrers: Array<{ referrer: string; visits: number }>;
  deviceStats: Array<{ device: string; count: number }>;
  browserStats: Array<{ browser: string; count: number }>;
  countryStats: Array<{ country: string; count: number }>;
  dailyStats: Array<{
    date: string;
    pageViews: number;
    uniqueVisitors: number;
    totalEvents: number;
  }>;
  period: string;
  dateRange: {
    start: string;
    end: string;
  };
}

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState("30d");

  const fetchAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/analytics?period=${period}`);
      if (!response.ok) throw new Error("Failed to fetch analytics");

      const data = await response.json();
      setAnalytics(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const formatNumber = (num: number) => {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + "M";
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(1) + "K";
    }
    return num.toString();
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <StatusMessage kind="loading" title="Loading analytics" />
      </div>
    );
  }

  if (error) {
    return <StatusMessage kind="error">{error}</StatusMessage>;
  }

  if (!analytics) {
    return (
      <div className="border border-dashed border-border py-12 text-center micro-cap text-muted-foreground">
        No analytics data available.
      </div>
    );
  }

  const stats = [
    {
      name: "Total Page Views",
      value: formatNumber(analytics.overview.pageViews),
      icon: Eye,
      change: "+12%",
      changeType: "positive",
    },
    {
      name: "Unique Visitors",
      value: formatNumber(analytics.overview.uniqueVisitors),
      icon: Users,
      change: "+8%",
      changeType: "positive",
    },
    {
      name: "Total Events",
      value: formatNumber(analytics.overview.totalEvents),
      icon: MousePointerClick,
      change: "+15%",
      changeType: "positive",
    },
    {
      name: "Bounce Rate",
      value: `${analytics.overview.bounceRate.toFixed(1)}%`,
      icon: BarChart3,
      change: "-3%",
      changeType: "negative",
    },
  ];

  const statTables = [
    {
      title: "Top Pages",
      items: analytics.topPages.slice(0, 5).map((p) => ({
        label: p.page,
        value: p.views,
      })),
    },
    {
      title: "Top Referrers",
      items: analytics.topReferrers.slice(0, 5).map((r) => ({
        label: r.referrer || "Direct",
        value: r.visits,
      })),
    },
    {
      title: "Devices",
      items: analytics.deviceStats.slice(0, 5).map((d) => ({
        label: d.device || "Unknown",
        value: d.count,
      })),
    },
    {
      title: "Browsers",
      items: analytics.browserStats.slice(0, 5).map((b) => ({
        label: b.browser || "Unknown",
        value: b.count,
      })),
    },
  ];

  return (
    <div className="space-y-10">
      {/* Header */}
      <header className="flex flex-col gap-6 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="micro-cap text-muted-foreground">Admin / Telemetry</p>
          <h1 className="mt-3 display-lg text-foreground">Analytics</h1>
          <p className="mt-3 caption text-muted-foreground">
            Track your website performance and visitor behavior.
          </p>
        </div>
        <div className="flex items-center gap-3 sm:w-56">
          <Calendar className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <Select
            value={period}
            onValueChange={(value) => setPeriod((value as string) ?? "30d")}
          >
            <SelectTrigger className="min-h-11 w-full" aria-label="Period">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
              <SelectItem value="1y">Last year</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </header>

      {/* Stats Overview */}
      <div className="hairline-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.name} className="p-6">
            <div className="flex items-center justify-between micro-cap text-muted-foreground">
              <span>{stat.name}</span>
              <stat.icon className="size-4" aria-hidden />
            </div>
            <div className="mt-6 flex items-baseline gap-3">
              <span className="metric text-5xl text-foreground">{stat.value}</span>
              <span className="micro-cap text-muted-foreground">
                <span aria-hidden>{stat.changeType === "positive" ? "▲" : "▼"}</span>{" "}
                {stat.change}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Charts and Tables */}
      <div className="hairline-grid grid-cols-1 lg:grid-cols-2">
        {statTables.map((table) => {
          const max = Math.max(1, ...table.items.map((i) => i.value));
          return (
            <section key={table.title}>
              <h2 className="border-b border-border px-5 py-4 display-sm text-foreground">
                {table.title}
              </h2>
              <div className="space-y-4 p-5">
                {table.items.length === 0 && (
                  <p className="micro-cap text-muted-foreground">No data recorded</p>
                )}
                {table.items.map((item, index) => (
                  <div key={item.label}>
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="micro-cap text-ink-mute">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="max-w-xs truncate text-sm text-foreground">
                          {item.label}
                        </span>
                      </div>
                      <span className="shrink-0 metric text-base text-foreground">
                        {formatNumber(item.value)}
                      </span>
                    </div>
                    <div aria-hidden className="mt-2 h-px w-full bg-border">
                      <div
                        className="h-px bg-foreground"
                        style={{ width: `${(item.value / max) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {/* Daily Stats Chart Placeholder */}
      <section className="border border-border">
        <h2 className="border-b border-border px-5 py-4 display-sm text-foreground">
          Daily Activity
        </h2>
        <div className="p-5">
          <div className="flex h-64 items-center justify-center border border-dashed border-border bg-surface">
            <div className="max-w-md px-4 text-center">
              <BarChart3 className="mx-auto size-8 text-muted-foreground" aria-hidden />
              <h3 className="mt-3 micro-cap text-foreground">Chart visualization</h3>
              <p className="mt-1 caption text-muted-foreground">
                Daily analytics chart would be displayed here with a charting
                library like Chart.js or Recharts.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
