"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  PlusIcon,
  PencilIcon,
  EyeIcon,
  MagnifyingGlassIcon,
} from "@heroicons/react/24/outline";
import { IProject } from "@/types";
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

interface ProjectsResponse {
  success: boolean;
  message: string;
  data: IProject[];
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
  planning: "warning",
  "in-progress": "info",
  completed: "success",
  archived: "neutral",
};

export default function ProjectsPage() {
  const [projects, setProjects] = useState<IProject[]>([]);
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

  const fetchProjects = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: "10",
        ...(searchTerm && { search: searchTerm }),
        ...(statusFilter !== "all" && { status: statusFilter }),
      });

      const response = await fetch(`/api/projects?${params}`);
      if (!response.ok) throw new Error("Failed to fetch projects");

      const data: ProjectsResponse = await response.json();
      setProjects(data.data || []);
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
  };

  useEffect(() => {
    fetchProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, searchTerm, statusFilter]);

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this project?")) return;

    try {
      const response = await fetch(`/api/projects/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error("Failed to delete project");

      await fetchProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete project");
    }
  };

  if (loading && projects.length === 0) {
    return (
      <div className="py-16">
        <StatusMessage kind="loading" title="Loading projects" />
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="sm:flex sm:items-end sm:justify-between">
        <div>
          <p className="micro-cap text-muted-foreground">Admin / Work</p>
          <h1 className="mt-3 display-lg text-foreground">
            Projects
          </h1>
          <p className="mt-3 caption text-muted-foreground">
            Manage your portfolio projects and showcase your work.
          </p>
        </div>
        <div className="mt-4 sm:mt-0">
          <Button variant="solid" size="cta" render={<Link href="/admin/projects/new" />}>
            <PlusIcon className="size-3.5" aria-hidden />
            New Project
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="border-y border-border py-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="search" className="sr-only">
                Search projects
              </Label>
              <div className="relative">
                <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  id="search"
                  className="min-h-11 pl-8"
                  placeholder="Search projects..."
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
                  <SelectItem value="planning">Planning</SelectItem>
                  <SelectItem value="in-progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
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

      {/* Projects List */}
      <div className="border-y border-border">
        <ul className="divide-y divide-border">
          {projects.length === 0 ? (
            <li className="py-16 text-center micro-cap text-muted-foreground">
              {searchTerm || statusFilter !== "all"
                ? "No projects found matching your criteria."
                : "No projects yet. Create your first project!"}
            </li>
          ) : (
            projects.map((project) => (
              <li key={project._id} className="py-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3">
                      {project.featuredImage && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          className="size-12 border border-border object-cover grayscale"
                          src={project.featuredImage}
                          alt={project.title}
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate display-sm text-foreground">
                          {project.title}
                        </h3>
                        <p className="truncate caption text-muted-foreground">
                          {project.shortDescription}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          <Badge variant={STATUS_BADGE[project.status] ?? "neutral"}>
                            {project.status.charAt(0).toUpperCase() +
                              project.status.slice(1).replace("-", " ")}
                          </Badge>
                          <span className="micro-cap text-muted-foreground">
                            {project.technologies?.slice(0, 3).join(", ") ||
                              "No technologies"}
                            {(project.technologies?.length || 0) > 3 && "..."}
                          </span>
                          <span className="micro-cap text-muted-foreground">
                            {new Date(project.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {project.liveUrl && (
                      <Button
                        variant="hairline"
                        size="sm"
                        aria-label={`View ${project.title} live`}
                        render={
                          <a
                            href={project.liveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          />
                        }
                      >
                        <EyeIcon className="size-3.5" aria-hidden />
                        View
                      </Button>
                    )}
                    <Button
                      variant="hairline"
                      size="sm"
                      render={<Link href={`/admin/projects/${project._id}/edit`} />}
                      aria-label={`Edit ${project.title}`}
                    >
                      <PencilIcon className="size-3.5" aria-hidden />
                      Edit
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDelete(project._id)}
                      aria-label={`Delete ${project.title}`}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                      Delete
                    </Button>
                  </div>
                </div>
              </li>
            ))
          )}
        </ul>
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
