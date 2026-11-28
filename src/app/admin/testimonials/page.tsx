"use client";

import { useState, useEffect, useCallback } from "react";
import {
  PlusIcon,
  PencilIcon,
  CheckIcon,
  XMarkIcon,
  MagnifyingGlassIcon,
  StarIcon,
} from "@heroicons/react/24/outline";
import { ITestimonial } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import StatusMessage from "@/components/ui/StatusMessage";
import { Trash2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Badge, { type BadgeVariant } from "@/components/ui/Badge";

interface TestimonialsResponse {
  success: boolean;
  message: string;
  data: ITestimonial[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
    nextPage: number | null;
    prevPage: number | null;
  };
}

const STATUS_BADGE: Record<string, BadgeVariant> = {
  pending: "warning",
  approved: "success",
  rejected: "neutral",
};

export default function TestimonialsPage() {
  const [testimonials, setTestimonials] = useState<ITestimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0,
    hasNext: false,
    hasPrev: false,
  });

  const fetchTestimonials = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: "10",
        ...(searchTerm && { search: searchTerm }),
        ...(statusFilter !== "all" && { status: statusFilter }),
      });

      const response = await fetch(`/api/testimonials?${params}`);
      if (!response.ok) throw new Error("Failed to fetch testimonials");

      const data: TestimonialsResponse = await response.json();
      setTestimonials(data.data || []);
      setPagination({
        page: data.pagination?.page || 1,
        limit: data.pagination?.limit || 10,
        total: data.pagination?.total || 0,
        pages: data.pagination?.totalPages || 0,
        hasNext: data.pagination?.hasNextPage || false,
        hasPrev: data.pagination?.hasPrevPage || false,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  }, [currentPage, searchTerm, statusFilter]);

  useEffect(() => {
    fetchTestimonials();
  }, [fetchTestimonials]);

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this testimonial?")) return;

    try {
      const response = await fetch(`/api/testimonials/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Failed to delete testimonial");

      await fetchTestimonials();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete testimonial"
      );
    }
  };

  const handleStatusUpdate = async (id: string, status: string) => {
    try {
      const response = await fetch(`/api/testimonials/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });

      if (!response.ok) throw new Error("Failed to update testimonial status");

      await fetchTestimonials();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update testimonial"
      );
    }
  };

  const renderStars = (rating: number) => {
    return (
      <div className="mt-1 flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((star) => (
          <StarIcon
            key={star}
            aria-hidden
            className={`size-3.5 ${
              star <= rating
                ? "fill-current text-foreground"
                : "text-ink-mute"
            }`}
          />
        ))}
      </div>
    );
  };

  if (loading && testimonials.length === 0) {
    return (
      <div className="py-16">
        <StatusMessage kind="loading" title="Loading testimonials" />
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="sm:flex sm:items-end sm:justify-between">
        <div>
          <p className="micro-cap text-muted-foreground">Admin / Social proof</p>
          <h1 className="mt-3 display-lg text-foreground">
            Testimonials
          </h1>
          <p className="mt-3 caption text-muted-foreground">
            Manage client testimonials and reviews for your portfolio.
          </p>
        </div>
        <div className="mt-4 sm:mt-0">
          <Button
            variant="solid"
            size="cta"
            onClick={() => alert("Add testimonial form would open here")}
          >
            <PlusIcon className="size-3.5" aria-hidden />
            Add Testimonial
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="border-y border-border py-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="search" className="sr-only">
                Search testimonials
              </Label>
              <div className="relative">
                <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  id="search"
                  className="min-h-11 pl-8"
                  placeholder="Search testimonials..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="status" className="sr-only">
                Filter by status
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
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
      </div>

      {/* Error Message */}
      {error && (
        <StatusMessage kind="error">
          <p>{error}</p>
        </StatusMessage>
      )}

      {/* Testimonials Grid */}
      <div className="hairline-grid grid-cols-1 lg:grid-cols-2">
        {testimonials.length === 0 ? (
          <div className="col-span-full py-16 text-center micro-cap text-muted-foreground">
            {searchTerm || statusFilter !== "all"
              ? "No testimonials found matching your criteria."
              : "No testimonials yet. Add your first testimonial!"}
          </div>
        ) : (
          testimonials.map((testimonial) => (
            <article key={testimonial._id} className="flex flex-col gap-4 p-6">
                {/* Header */}
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    {testimonial.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        className="size-12 border border-border object-cover grayscale"
                        src={testimonial.avatar}
                        alt={testimonial.name}
                      />
                    ) : (
                      <div className="flex size-12 items-center justify-center border border-border bg-surface">
                        <span className="display-sm text-foreground">
                          {testimonial.name.charAt(0)}
                        </span>
                      </div>
                    )}
                    <div>
                      <h3 className="display-sm text-foreground">
                        {testimonial.name}
                      </h3>
                      {testimonial.position && testimonial.company && (
                        <p className="caption text-muted-foreground">
                          {testimonial.position} at {testimonial.company}
                        </p>
                      )}
                      {renderStars(testimonial.rating)}
                    </div>
                  </div>
                  <Badge variant={STATUS_BADGE[testimonial.status] ?? "neutral"}>
                    {testimonial.status.charAt(0).toUpperCase() +
                      testimonial.status.slice(1)}
                  </Badge>
                </div>

                {/* Content */}
                <p className="flex-1 body-lg text-muted-foreground">
                  &ldquo;{testimonial.content}&rdquo;
                </p>

                {/* Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                  <div className="micro-cap text-muted-foreground">
                    {new Date(testimonial.createdAt).toLocaleDateString()}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {testimonial.status === "pending" && (
                      <>
                        <Button
                          variant="hairline"
                          size="sm"
                          onClick={() =>
                            handleStatusUpdate(testimonial._id, "approved")
                          }
                        >
                          <CheckIcon className="size-3.5" aria-hidden />
                          Approve
                        </Button>
                        <Button
                          variant="hairline"
                          size="sm"
                          onClick={() =>
                            handleStatusUpdate(testimonial._id, "rejected")
                          }
                        >
                          <XMarkIcon className="size-3.5" aria-hidden />
                          Reject
                        </Button>
                      </>
                    )}
                    <Button
                      variant="hairline"
                      size="sm"
                      onClick={() => alert("Edit testimonial form would open here")}
                      aria-label={`Edit testimonial from ${testimonial.name}`}
                    >
                      <PencilIcon className="size-3.5" aria-hidden />
                      Edit
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDelete(testimonial._id)}
                      aria-label={`Delete testimonial from ${testimonial.name}`}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                      Delete
                    </Button>
                  </div>
                </div>
            </article>
          ))
        )}
      </div>

      {/* Pagination */}
      {pagination.pages > 1 && (
        <div className="flex items-center justify-between border-t border-border pt-4">
          <p className="micro-cap text-muted-foreground">
            Showing{" "}
            <span className="font-medium text-foreground">
              {(currentPage - 1) * pagination.limit + 1}
            </span>{" "}
            to{" "}
            <span className="font-medium text-foreground">
              {Math.min(currentPage * pagination.limit, pagination.total)}
            </span>{" "}
            of{" "}
            <span className="font-medium text-foreground">
              {pagination.total}
            </span>{" "}
            results
          </p>
          <div className="flex gap-2">
            <Button
              variant="hairline"
              size="sm"
              onClick={() => setCurrentPage(currentPage - 1)}
              disabled={!pagination.hasPrev}
            >
              Previous
            </Button>
            <Button
              variant="hairline"
              size="sm"
              onClick={() => setCurrentPage(currentPage + 1)}
              disabled={!pagination.hasNext}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
