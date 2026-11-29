import type { BadgeVariant } from "@/components/ui/Badge";
import type { BlogStatus } from "@/types/blog";

export const STATUS_BADGE: Record<BlogStatus, BadgeVariant> = {
  published: "success",
  draft: "warning",
  scheduled: "info",
  archived: "neutral",
};

export const STATUS_LABEL: Record<BlogStatus, string> = {
  published: "Published",
  draft: "Draft",
  scheduled: "Scheduled",
  archived: "Archived",
};
