"use client";

import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { Section, SectionHeader } from "@/components/ui/Section";
import { Segmented } from "@/components/ui/chart-kit";
import type { IProject } from "@/types";
import type { GithubSectionData } from "@/types/techPerformance";

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface ProjectItem {
  key: string;
  title: string;
  description: string;
  tech: string[];
  category: string;
  year: string;
  liveUrl?: string;
  repoUrl?: string;
  image?: string;
}

type Source = "projects" | "github" | "pinned";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const body = await res.json();
  if (!res.ok || !body?.success) throw new Error(body?.message || "Request failed");
  return body.data as T;
}

const yearOf = (d?: string | Date | null) => {
  if (!d) return "";
  const y = new Date(d).getFullYear();
  return Number.isFinite(y) ? String(y) : "";
};

/** Project docs from /api/projects → common shape. Archived projects are hidden. */
function fromProjects(list: IProject[] | undefined): ProjectItem[] {
  return (list ?? [])
    .filter((p) => p.status !== "archived")
    .map((p) => ({
      key: p._id ?? p.slug ?? p.title,
      title: p.title,
      description: p.shortDescription || p.description || "",
      tech: p.technologies ?? [],
      category: p.category || "project",
      year: yearOf(p.endDate ?? p.startDate),
      liveUrl: p.liveUrl || p.demoUrl || undefined,
      repoUrl: p.githubUrl || undefined,
      image: p.featuredImage || p.images?.[0] || undefined,
    }));
}

function fromGithub(data: GithubSectionData | null): ProjectItem[] {
  // Prefer the repos pinned on the GitHub profile (a deliberate curation);
  // fall back to recently active repos when none are pinned yet.
  const pinned = data?.pinned?.repos ?? [];
  const source = pinned.length > 0 ? pinned : (data?.repos?.repos ?? []);
  return source
    .filter((r) => !r.isFork && !r.isPrivate)
    .slice(0, 8)
    .map((r) => ({
      key: r.fullName,
      title: r.name.replace(/[-_]+/g, " "),
      description: r.description ?? "",
      tech: r.primaryLanguage ? [r.primaryLanguage] : [],
      category: r.primaryLanguage ?? "repository",
      year: yearOf(r.pushedAt),
      liveUrl: r.homepageUrl || undefined,
      repoUrl: r.htmlUrl,
    }));
}

export default function Projects({ index = "04" }: { index?: string }) {
  const [items, setItems] = useState<ProjectItem[] | null>(null);
  const [source, setSource] = useState<Source>("projects");
  const [filter, setFilter] = useState("all");
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // 1) featured  2) all  3) GitHub repos
      try {
        const featured = fromProjects(await getJson<IProject[]>("/api/projects?featured=true&limit=12"));
        if (featured.length) {
          if (!cancelled) setItems(featured);
          return;
        }
        const all = fromProjects(await getJson<IProject[]>("/api/projects?limit=24"));
        if (all.length) {
          if (!cancelled) setItems(all);
          return;
        }
      } catch {
        /* fall through to GitHub */
      }
      try {
        const gh = await getJson<GithubSectionData>("/api/tech-performance/github");
        const repos = fromGithub(gh);
        if (!cancelled) {
          setSource((gh?.pinned?.repos?.length ?? 0) > 0 ? "pinned" : "github");
          setItems(repos);
        }
      } catch {
        if (!cancelled) setItems([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set((items ?? []).map((p) => p.category.toLowerCase()));
    return [...set].sort();
  }, [items]);

  const visible = useMemo(
    () => (items ?? []).filter((p) => filter === "all" || p.category.toLowerCase() === filter),
    [items, filter]
  );

  // Cursor-following preview (desktop, fine pointers only).
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 260, damping: 30, mass: 0.6 });
  const y = useSpring(my, { stiffness: 260, damping: 30, mass: 0.6 });
  const preview = visible.find((p) => p.key === hovered && p.image);
  const onMove = (e: MouseEvent) => {
    const nx = e.clientX + 24;
    const ny = e.clientY - 90;
    mx.set(nx);
    my.set(ny);
    // Snap (no spring) while hidden so the frame never flies in from afar.
    if (!preview) {
      x.jump(nx);
      y.jump(ny);
    }
  };

  return (
    <Section id="projects">
      <SectionHeader
        index={index}
        label="Projects"
        title="Selected work"
        lead={
          source === "pinned"
            ? "Repositories I've pinned on GitHub."
            : source === "github"
              ? "Recently active public repositories on GitHub."
              : "Things I've designed, built and shipped."
        }
        aside={
          categories.length > 1 ? (
            <Segmented
              ariaLabel="Filter projects by category"
              value={filter}
              onChange={setFilter}
              options={[{ value: "all", label: "All" }, ...categories.map((c) => ({ value: c, label: c }))]}
            />
          ) : undefined
        }
      />

      {items === null ? (
        <div aria-busy="true" aria-label="Loading projects" className="border-t border-border">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-6 border-b border-border py-7">
              <span className="h-3 w-8 animate-pulse bg-surface-2" />
              <span className="h-6 w-1/2 animate-pulse bg-surface-2" />
              <span className="ml-auto h-3 w-12 animate-pulse bg-surface-2" />
            </div>
          ))}
        </div>
      ) : visible.length === 0 ? (
        <p className="border-y border-border py-10 micro-cap text-muted-foreground">
          No projects published yet.
        </p>
      ) : (
        <div onMouseMove={onMove} onMouseLeave={() => setHovered(null)}>
          <div className="hidden grid-cols-[4rem_minmax(0,1fr)_10rem_minmax(0,14rem)_4rem_2rem] gap-6 border-b border-border pb-3 micro-cap text-ink-mute md:grid">
            <span>No.</span>
            <span>Title</span>
            <span>Category</span>
            <span>Stack</span>
            <span>Year</span>
            <span />
          </div>
          <ul className="group/list">
            {visible.map((p, i) => {
              const href = p.liveUrl ?? p.repoUrl;
              const RowTag = href ? "a" : "div";
              return (
                <motion.li
                  key={p.key}
                  layout="position"
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ duration: 0.5, ease: EASE, delay: Math.min(i, 6) * 0.04 }}
                  className="border-b border-border"
                >
                  <RowTag
                    {...(href ? { href, target: "_blank", rel: "noopener noreferrer" } : {})}
                    onMouseEnter={() => setHovered(p.key)}
                    onFocus={() => setHovered(p.key)}
                    onBlur={() => setHovered(null)}
                    className="group grid grid-cols-[2.5rem_minmax(0,1fr)_1.5rem] gap-x-4 gap-y-2 py-6 transition-opacity duration-200 group-hover/list:opacity-40 hover:opacity-100! focus-visible:opacity-100! md:grid-cols-[4rem_minmax(0,1fr)_10rem_minmax(0,14rem)_4rem_2rem] md:items-baseline md:gap-6 md:py-8"
                  >
                    <span className="micro-cap text-ink-mute">{String(i + 1).padStart(2, "0")}</span>
                    <span className="min-w-0">
                      <span className="block display-md text-foreground">{p.title}</span>
                      {p.description && (
                        <span className="mt-2 block max-w-xl line-clamp-2 caption text-muted-foreground">
                          {p.description}
                        </span>
                      )}
                      {p.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.image}
                          alt=""
                          loading="lazy"
                          className="mt-4 aspect-video w-full max-w-sm border border-border object-cover grayscale md:hidden"
                        />
                      )}
                      <span className="mt-3 flex flex-wrap gap-x-3 gap-y-1 micro-cap text-muted-foreground md:hidden">
                        <span>{p.category}</span>
                        {p.year && <span>{p.year}</span>}
                        {p.tech.length > 0 && <span className="text-ink-mute">{p.tech.slice(0, 4).join(" / ")}</span>}
                      </span>
                    </span>
                    <span className="hidden micro-cap text-muted-foreground md:block">{p.category}</span>
                    <span className="hidden truncate font-mono text-xs text-muted-foreground md:block">
                      {p.tech.slice(0, 4).join(" / ")}
                    </span>
                    <span className="hidden font-mono text-xs tabular-nums text-muted-foreground md:block">
                      {p.year}
                    </span>
                    <span className="justify-self-end text-foreground" aria-hidden>
                      {href && (
                        <ArrowUpRight className="size-5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      )}
                    </span>
                    {href && <span className="sr-only"> (opens in a new tab)</span>}
                  </RowTag>
                </motion.li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Floating preview */}
      <AnimatePresence>
        {preview && (
          <motion.div
            key="preview"
            aria-hidden
            style={{ x, y }}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="pointer-events-none fixed top-0 left-0 z-30 hidden h-[180px] w-[280px] overflow-hidden border border-border-strong bg-background p-1.5 md:block [@media(hover:none)]:hidden"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview.image} alt="" className="h-full w-full object-cover grayscale" />
          </motion.div>
        )}
      </AnimatePresence>
    </Section>
  );
}
