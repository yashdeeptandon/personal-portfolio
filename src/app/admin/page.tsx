"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  DocumentTextIcon,
  FolderIcon,
  ChatBubbleLeftRightIcon,
  UsersIcon,
  EyeIcon,
  HeartIcon,
  ArrowTrendingUpIcon,
  ClockIcon,
} from "@heroicons/react/24/outline";
import { Button } from "@/components/ui/button";
import StatusMessage from "@/components/ui/StatusMessage";

interface DashboardStats {
  blogs: {
    total: number;
    published: number;
    drafts: number;
    totalViews: number;
    totalLikes: number;
  };
  projects: {
    total: number;
    completed: number;
    inProgress: number;
  };
  contacts: {
    total: number;
    unread: number;
    replied: number;
  };
  testimonials: {
    total: number;
    pending: number;
    approved: number;
  };
  analytics: {
    totalPageViews: number;
    uniqueVisitors: number;
    bounceRate: number;
  };
}

interface RecentActivity {
  id: string;
  type: "blog" | "project" | "contact" | "testimonial";
  title: string;
  description: string;
  timestamp: string;
  status?: string;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/admin/dashboard");

      if (!response.ok) {
        throw new Error("Failed to fetch dashboard data");
      }

      const data = await response.json();
      setStats(data.data.stats);
      setRecentActivity(data.data.recentActivity);
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
      setError("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16">
        <StatusMessage kind="loading" title="Loading dashboard" />
      </div>
    );
  }

  if (error) {
    return (
      <StatusMessage kind="error">
        <p>{error}</p>
        <button
          onClick={fetchDashboardData}
          className="mt-2 micro-cap underline underline-offset-4"
        >
          Try again
        </button>
      </StatusMessage>
    );
  }

  const statCards = [
    {
      name: "Blog Posts",
      value: stats?.blogs.total || 0,
      subtext: `${stats?.blogs.published || 0} published, ${stats?.blogs.drafts || 0} drafts`,
      icon: DocumentTextIcon,
      href: "/admin/blog",
    },
    {
      name: "Projects",
      value: stats?.projects.total || 0,
      subtext: `${stats?.projects.completed || 0} completed, ${stats?.projects.inProgress || 0} in progress`,
      icon: FolderIcon,
      href: "/admin/projects",
    },
    {
      name: "Contact Messages",
      value: stats?.contacts.total || 0,
      subtext: `${stats?.contacts.unread || 0} unread`,
      icon: ChatBubbleLeftRightIcon,
      href: "/admin/contact",
    },
    {
      name: "Testimonials",
      value: stats?.testimonials.total || 0,
      subtext: `${stats?.testimonials.pending || 0} pending approval`,
      icon: UsersIcon,
      href: "/admin/testimonials",
    },
  ];

  const analyticsCards = [
    { name: "Total Views", value: stats?.blogs.totalViews || 0, icon: EyeIcon },
    { name: "Total Likes", value: stats?.blogs.totalLikes || 0, icon: HeartIcon },
    {
      name: "Page Views",
      value: stats?.analytics.totalPageViews || 0,
      icon: ArrowTrendingUpIcon,
    },
    {
      name: "Unique Visitors",
      value: stats?.analytics.uniqueVisitors || 0,
      icon: UsersIcon,
    },
  ];

  const quickActions = [
    { label: "New Blog Post", href: "/admin/blog/new", icon: DocumentTextIcon },
    { label: "New Project", href: "/admin/projects", icon: FolderIcon },
    { label: "View Messages", href: "/admin/contact", icon: ChatBubbleLeftRightIcon },
    { label: "View Analytics", href: "/admin/analytics", icon: ArrowTrendingUpIcon },
  ];

  return (
    <div className="space-y-14">
      {/* Welcome Section */}
      <header>
        <p className="micro-cap text-muted-foreground">Admin / Overview</p>
        <h1 className="mt-3 display-lg text-foreground">Dashboard</h1>
        <p className="mt-3 max-w-2xl caption text-muted-foreground">
          Manage your portfolio content, view analytics, and handle user
          interactions.
        </p>
      </header>

      {/* Stats Grid */}
      <section aria-labelledby="content-heading">
        <h2 id="content-heading" className="mb-4 micro-cap text-muted-foreground">
          Content
        </h2>
        <div className="hairline-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map((card) => (
            <Link
              key={card.name}
              href={card.href}
              className="group flex flex-col gap-4 p-6 transition-colors hover:bg-surface"
            >
              <div className="flex items-center justify-between">
                <span className="micro-cap text-muted-foreground">{card.name}</span>
                <card.icon className="size-4 text-muted-foreground transition-colors group-hover:text-foreground" aria-hidden />
              </div>
              <p className="metric text-5xl text-foreground">{card.value}</p>
              <p className="caption text-muted-foreground">{card.subtext}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Analytics Cards */}
      <section aria-labelledby="analytics-heading">
        <h2 id="analytics-heading" className="mb-4 micro-cap text-muted-foreground">
          Analytics Overview
        </h2>
        <div className="hairline-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          {analyticsCards.map((card) => (
            <div key={card.name} className="flex flex-col gap-3 p-6">
              <div className="flex items-center justify-between">
                <span className="micro-cap text-muted-foreground">{card.name}</span>
                <card.icon className="size-4 text-muted-foreground" aria-hidden />
              </div>
              <p className="metric text-4xl text-foreground">{card.value}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Activity */}
      <section aria-labelledby="activity-heading">
        <h2 id="activity-heading" className="mb-4 display-md text-foreground">
          Recent Activity
        </h2>
        {recentActivity.length > 0 ? (
          <ul className="border-t border-border">
            {recentActivity.slice(0, 5).map((activity) => (
              <li
                key={activity.id}
                className="flex items-start gap-4 border-b border-border py-4"
              >
                <ClockIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-foreground">{activity.title}</p>
                  <p className="caption text-muted-foreground">
                    {activity.description}
                  </p>
                </div>
                <time className="micro-cap whitespace-nowrap text-muted-foreground">
                  {new Date(activity.timestamp).toLocaleDateString()}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="border-y border-border py-8 text-center micro-cap text-muted-foreground">
            No recent activity
          </p>
        )}
      </section>

      {/* Quick Actions */}
      <section aria-labelledby="actions-heading">
        <h2 id="actions-heading" className="mb-4 display-md text-foreground">
          Quick Actions
        </h2>
        <div className="flex flex-wrap gap-3">
          {quickActions.map((action) => (
            <Button
              key={action.label}
              variant="cta"
              size="cta"
              render={<Link href={action.href} />}
            >
              <action.icon className="size-3.5" aria-hidden />
              {action.label}
            </Button>
          ))}
        </div>
      </section>
    </div>
  );
}
