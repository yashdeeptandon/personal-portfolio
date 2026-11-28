"use client";

import { Star, GitFork, ArrowUpRight } from "lucide-react";
import Badge from "@/components/ui/Badge";
import type { EngineeringOutputRepoCard, GitHubRepoSummary } from "@/types/techPerformance";

function timeAgoShort(iso: string): string {
  const diffDays = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (diffDays < 1) return "today";
  if (diffDays < 30) return `${diffDays}d ago`;
  const months = Math.floor(diffDays / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

// Accepts either a curated "featured" card (with an admin-written impact
// statement + tech stack) or a plain live repo summary — same visual shell.
export default function RepoCard({
  repo,
}: {
  repo: EngineeringOutputRepoCard | GitHubRepoSummary;
}) {
  const isFeatured = "impact" in repo;
  const title = isFeatured ? repo.title : repo.name;
  const description = isFeatured ? repo.impact : repo.description;
  const githubUrl = isFeatured ? repo.githubUrl : repo.htmlUrl;
  const liveUrl = isFeatured ? repo.liveUrl : repo.homepageUrl;
  const stats = isFeatured ? repo.stats : repo;
  const technologies = isFeatured ? repo.technologies : repo.primaryLanguage ? [repo.primaryLanguage] : [];

  const linkCls =
    "micro-cap inline-flex items-center gap-1 text-foreground underline-offset-4 transition-colors hover:underline";

  return (
    <article className="flex h-full flex-col gap-4 border border-border p-5 transition-colors hover:border-foreground/40 hover:bg-surface">
      <div className="flex items-start justify-between gap-3">
        <h4 className="display-sm min-w-0 break-words text-foreground">{title}</h4>
        {stats && (
          <div className="micro-cap flex shrink-0 items-center gap-3 tabular-nums text-muted-foreground">
            <span className="flex items-center gap-1" aria-label={`${stats.stars} stars`}>
              <Star aria-hidden className="size-3" />
              {stats.stars}
            </span>
            <span className="flex items-center gap-1" aria-label={`${stats.forks} forks`}>
              <GitFork aria-hidden className="size-3" />
              {stats.forks}
            </span>
          </div>
        )}
      </div>

      {description && (
        <p className="caption line-clamp-2 text-muted-foreground">{description}</p>
      )}

      {technologies.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {technologies.slice(0, 5).map((tech) => (
            <Badge key={tech} variant="neutral">
              {tech}
            </Badge>
          ))}
        </div>
      )}

      <div className="mt-auto flex items-center justify-between border-t border-border pt-3">
        <div className="flex items-center gap-4">
          {githubUrl && (
            <a href={githubUrl} target="_blank" rel="noopener noreferrer" className={linkCls}>
              GitHub <ArrowUpRight aria-hidden className="size-3" />
            </a>
          )}
          {liveUrl && (
            <a href={liveUrl} target="_blank" rel="noopener noreferrer" className={linkCls}>
              Live <ArrowUpRight aria-hidden className="size-3" />
            </a>
          )}
        </div>
        {stats && "pushedAt" in stats && (
          <span className="micro-cap text-ink-mute">{timeAgoShort(stats.pushedAt)}</span>
        )}
      </div>
    </article>
  );
}
