"use client";

import { useState, useEffect } from "react";
import { AlertTriangle, Check, Mail, MailMinus, Search, Trash2, Users } from "lucide-react";
import StatusMessage from "@/components/ui/StatusMessage";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import Badge, { type BadgeVariant } from "@/components/ui/Badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Newsletter {
  _id: string;
  email: string;
  name?: string;
  status: "pending" | "active" | "unsubscribed" | "bounced";
  source: "website" | "blog" | "social" | "referral";
  preferences: {
    blogUpdates: boolean;
    projectUpdates: boolean;
    newsletter: boolean;
  };
  subscribedAt: string;
  unsubscribedAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  pages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

const STATUS_BADGE: Record<string, BadgeVariant> = {
  pending: "neutral",
  active: "success",
  unsubscribed: "neutral",
  bounced: "warning",
};

const SOURCE_BADGE: Record<string, BadgeVariant> = {
  website: "outline",
  blog: "outline",
  social: "outline",
  referral: "outline",
};

const NewsletterManagement = () => {
  const [newsletters, setNewsletters] = useState<Newsletter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0,
    hasNext: false,
    hasPrev: false,
  });

  const fetchNewsletters = async (page = 1) => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
        ...(searchTerm && { search: searchTerm }),
        ...(statusFilter !== "all" && { status: statusFilter }),
        ...(sourceFilter !== "all" && { source: sourceFilter }),
      });

      const response = await fetch(`/api/newsletter?${params}`);
      const data = await response.json();

      if (response.ok) {
        setNewsletters(data.data);
        setPagination(data.pagination);
      } else {
        setError(data.message || "Failed to fetch newsletter subscribers");
      }
    } catch (error) {
      console.error("Error fetching newsletters:", error);
      setError("Failed to fetch newsletter subscribers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNewsletters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, statusFilter, sourceFilter]);

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this subscriber?")) {
      return;
    }

    try {
      const response = await fetch(`/api/newsletter/${id}`, {
        method: "DELETE",
      });

      if (response.ok) {
        fetchNewsletters(pagination.page);
      } else {
        const data = await response.json();
        setError(data.message || "Failed to delete subscriber");
      }
    } catch (error) {
      console.error("Error deleting subscriber:", error);
      setError("Failed to delete subscriber");
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const stats = {
    total: newsletters.length,
    active: newsletters.filter((n) => n.status === "active").length,
    unsubscribed: newsletters.filter((n) => n.status === "unsubscribed").length,
    bounced: newsletters.filter((n) => n.status === "bounced").length,
  };

  const statCards = [
    { label: "Total Subscribers", value: pagination.total, icon: Users },
    { label: "Active", value: stats.active, icon: Check },
    { label: "Unsubscribed", value: stats.unsubscribed, icon: MailMinus },
    { label: "Bounced", value: stats.bounced, icon: AlertTriangle },
  ];

  return (
    <div className="space-y-10">
      {/* Header */}
      <header className="border-b border-border pb-8">
        <p className="micro-cap text-muted-foreground">Admin / Audience</p>
        <h1 className="mt-3 display-lg text-foreground">Newsletter Management</h1>
        <p className="mt-3 caption text-muted-foreground">
          Manage newsletter subscribers and send updates
        </p>
      </header>

      {/* Stats */}
      <div className="hairline-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <div key={card.label} className="p-6">
            <div className="flex items-center justify-between micro-cap text-muted-foreground">
              <span>{card.label}</span>
              <card.icon className="size-4" aria-hidden />
            </div>
            <p className="mt-6 metric text-5xl text-foreground">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <section aria-label="Filters" className="border border-border p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="search" className="micro-cap text-muted-foreground">
              Search
            </Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="text"
                id="search"
                className="min-h-11 pl-9"
                placeholder="Search subscribers..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="status" className="micro-cap text-muted-foreground">
              Status
            </Label>
            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter((value as string) ?? "all")}
            >
              <SelectTrigger id="status" className="min-h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending confirmation</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="unsubscribed">Unsubscribed</SelectItem>
                <SelectItem value="bounced">Bounced</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="source" className="micro-cap text-muted-foreground">
              Source
            </Label>
            <Select
              value={sourceFilter}
              onValueChange={(value) => setSourceFilter((value as string) ?? "all")}
            >
              <SelectTrigger id="source" className="min-h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sources</SelectItem>
                <SelectItem value="website">Website</SelectItem>
                <SelectItem value="blog">Blog</SelectItem>
                <SelectItem value="social">Social</SelectItem>
                <SelectItem value="referral">Referral</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      {/* Error Message */}
      {error && <StatusMessage kind="error">{error}</StatusMessage>}

      {/* Newsletter List */}
      <section className="border border-border">
        <div className="border-b border-border px-5 py-5">
          <h2 className="display-sm text-foreground">Newsletter Subscribers</h2>
          <p className="mt-1 caption text-muted-foreground">
            Manage your newsletter subscriber list
          </p>
        </div>

        {loading ? (
          <div className="p-6">
            <StatusMessage kind="loading" title="Loading subscribers..." />
          </div>
        ) : newsletters.length === 0 ? (
          <div className="p-10 text-center">
            <Mail className="mx-auto size-8 text-muted-foreground" aria-hidden />
            <h3 className="mt-3 display-sm text-foreground">No subscribers found</h3>
            <p className="mt-1 caption text-muted-foreground">
              No newsletter subscribers match your current filters.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {newsletters.map((newsletter) => (
              <li key={newsletter._id} className="px-5 py-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {newsletter.name || newsletter.email}
                        </p>
                        {newsletter.name && (
                          <p className="truncate text-sm text-muted-foreground">
                            {newsletter.email}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <Badge variant={STATUS_BADGE[newsletter.status] ?? "neutral"}>
                          {newsletter.status}
                        </Badge>
                        <Badge variant={SOURCE_BADGE[newsletter.source] ?? "neutral"}>
                          {newsletter.source}
                        </Badge>
                      </div>
                    </div>
                    <p className="mt-2 micro-cap text-muted-foreground">
                      Subscribed {formatDate(newsletter.subscribedAt)}
                      {newsletter.unsubscribedAt && (
                        <span className="ml-2">
                          / Unsubscribed {formatDate(newsletter.unsubscribedAt)}
                        </span>
                      )}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-4 micro-cap text-ink-mute">
                      <span>Blog: {newsletter.preferences.blogUpdates ? "✓" : "✗"}</span>
                      <span>
                        Projects: {newsletter.preferences.projectUpdates ? "✓" : "✗"}
                      </span>
                      <span>
                        Newsletter: {newsletter.preferences.newsletter ? "✓" : "✗"}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="destructive"
                    className="min-h-11 gap-2 px-4 button-cap"
                    onClick={() => handleDelete(newsletter._id)}
                    aria-label={`Delete ${newsletter.email}`}
                  >
                    <Trash2 aria-hidden />
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="flex flex-col gap-3 border-t border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="micro-cap text-muted-foreground">
              Showing{" "}
              <span className="text-foreground">
                {(pagination.page - 1) * pagination.limit + 1}
              </span>{" "}
              to{" "}
              <span className="text-foreground">
                {Math.min(pagination.page * pagination.limit, pagination.total)}
              </span>{" "}
              of <span className="text-foreground">{pagination.total}</span> results
            </p>
            <div className="flex gap-2">
              <Button
                variant="hairline"
                className="min-h-11 button-cap"
                onClick={() => fetchNewsletters(pagination.page - 1)}
                disabled={!pagination.hasPrev}
              >
                Previous
              </Button>
              <Button
                variant="hairline"
                className="min-h-11 button-cap"
                onClick={() => fetchNewsletters(pagination.page + 1)}
                disabled={!pagination.hasNext}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default NewsletterManagement;
