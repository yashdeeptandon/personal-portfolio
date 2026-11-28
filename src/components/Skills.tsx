"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Section, SectionHeader } from "@/components/ui/Section";
import ProgressBar from "@/components/ui/ProgressBar";
import Badge from "@/components/ui/Badge";
import type { WakaTimeBreakdownEntry, WakatimeSectionData } from "@/types/techPerformance";

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const skillCategories = {
  frontend: {
    title: "Frontend",
    skills: [
      { name: "React", level: 95 },
      { name: "Next.js", level: 90 },
      { name: "TypeScript", level: 88 },
      { name: "JavaScript", level: 92 },
      { name: "HTML5", level: 95 },
      { name: "CSS3", level: 90 },
      { name: "Tailwind CSS", level: 85 },
      { name: "Shadcn", level: 100 },
    ],
  },
  backend: {
    title: "Backend",
    skills: [
      { name: "Node.js", level: 88 },
      { name: "Express.js", level: 85 },
      { name: "PostgreSQL", level: 80 },
      { name: "MongoDB", level: 75 },
    ],
  },
  tools: {
    title: "Tools",
    skills: [
      { name: "Git", level: 90 },
      { name: "Docker", level: 75 },
      { name: "AWS", level: 70 },
      { name: "Vercel", level: 85 },
      { name: "Jest", level: 80 },
      { name: "Webpack", level: 75 },
      { name: "VS Code", level: 95 },
    ],
  },
  soft: {
    title: "Soft Skills",
    skills: [
      { name: "Problem Solving", level: 92 },
      { name: "Team Leadership", level: 85 },
      { name: "Communication", level: 88 },
      { name: "Project Management", level: 80 },
      { name: "Mentoring", level: 82 },
      { name: "Agile/Scrum", level: 85 },
      { name: "Code Review", level: 90 },
      { name: "Documentation", level: 85 },
    ],
  },
};

type CategoryKey = keyof typeof skillCategories;

/** Top libraries detected by WakaTime this month; null while loading or on failure. */
function useLibrariesThisMonth(limit = 8) {
  const [libs, setLibs] = useState<WakaTimeBreakdownEntry[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/tech-performance/wakatime")
      .then((r) => r.json())
      .then((body: { success?: boolean; data?: WakatimeSectionData }) => {
        if (cancelled || !body?.success) return;
        const deps = [...(body.data?.breakdown?.dependencies ?? [])]
          .filter((d) => d.totalSeconds > 0)
          .sort((a, b) => b.totalSeconds - a.totalSeconds)
          .slice(0, limit);
        setLibs(deps);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [limit]);
  return libs;
}
const categories = Object.keys(skillCategories) as CategoryKey[];

export default function Skills({ index = "02" }: { index?: string }) {
  const [active, setActive] = useState<CategoryKey>("frontend");
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    let next = -1;
    if (e.key === "ArrowRight") next = (i + 1) % categories.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + categories.length) % categories.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = categories.length - 1;
    if (next < 0) return;
    e.preventDefault();
    const key = categories[next];
    setActive(key);
    tabRefs.current[key]?.focus();
  };

  const skills = skillCategories[active].skills;
  const libs = useLibrariesThisMonth(8);

  return (
    <Section id="skills">
      <SectionHeader
        index={index}
        label="Skills"
        title="Skills & expertise"
        lead="A comprehensive overview of my technical skills and professional competencies."
      />

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Skill categories"
        className="mb-10 flex gap-8 overflow-x-auto border-b border-border"
      >
        {categories.map((key, i) => {
          const selected = key === active;
          return (
            <button
              key={key}
              ref={(el) => {
                tabRefs.current[key] = el;
              }}
              type="button"
              role="tab"
              id={`skills-tab-${key}`}
              aria-selected={selected}
              aria-controls="skills-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(key)}
              onKeyDown={(e) => onTabKey(e, i)}
              className={`relative shrink-0 pb-4 micro-cap transition-colors duration-200 ${
                selected ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span className="mr-2 text-ink-mute">{String(i + 1).padStart(2, "0")}</span>
              {skillCategories[key].title}
              <span className="ml-2 text-ink-mute">({skillCategories[key].skills.length})</span>
              {selected && (
                <motion.span
                  layoutId="skills-tab-indicator"
                  aria-hidden
                  className="absolute inset-x-0 -bottom-px h-px bg-foreground"
                  transition={{ duration: 0.45, ease: EASE }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div id="skills-panel" role="tabpanel" aria-labelledby={`skills-tab-${active}`}>
        <div className="hidden grid-cols-[3rem_minmax(0,1fr)_minmax(0,2fr)_4rem] gap-6 border-b border-border pb-3 micro-cap text-ink-mute md:grid">
          <span>No.</span>
          <span>Skill</span>
          <span>Proficiency</span>
          <span className="text-right">Level</span>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.ul
            key={active}
            className="group/list"
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={{
              hidden: {},
              visible: { transition: { staggerChildren: 0.035 } },
              exit: { opacity: 0, transition: { duration: 0.15 } },
            }}
          >
            {skills.map((skill, i) => (
              <motion.li
                key={skill.name}
                variants={{
                  hidden: { opacity: 0, y: 8 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } },
                }}
                className="grid grid-cols-[2.5rem_minmax(0,1fr)_3.5rem] items-center gap-x-4 gap-y-3 border-b border-border py-4 transition-[opacity,background-color] duration-200 group-hover/list:opacity-35 hover:bg-surface hover:opacity-100! md:grid-cols-[3rem_minmax(0,1fr)_minmax(0,2fr)_4rem] md:gap-6 md:py-5"
              >
                <span className="micro-cap text-ink-mute">{String(i + 1).padStart(2, "0")}</span>
                <span className="display-sm text-foreground">{skill.name}</span>
                <span className="col-span-3 col-start-1 row-start-2 md:col-span-1 md:col-start-auto md:row-start-auto">
                  <ProgressBar value={skill.level} height={3} ticks animate={false} />
                </span>
                <span className="text-right font-mono text-sm tabular-nums text-foreground">
                  {skill.level}%
                </span>
              </motion.li>
            ))}
          </motion.ul>
        </AnimatePresence>
      </div>

      {libs && libs.length > 0 && (
        <div className="mt-12 border-t border-border pt-6" aria-labelledby="skills-in-use-heading">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h3 id="skills-in-use-heading" className="micro-cap text-foreground">
              In use this month
            </h3>
            <p className="caption text-muted-foreground">Detected from code I edited — via WakaTime</p>
          </div>
          <ul className="flex flex-wrap gap-2">
            {libs.map((lib) => (
              <li key={lib.name}>
                <Badge variant="outline" className="normal-case! tracking-normal!">
                  <span className="max-w-[14rem] truncate">{lib.name}</span>
                  <span className="font-mono tabular-nums text-muted-foreground">
                    {(lib.totalSeconds / 3600).toFixed(1)}h
                  </span>
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}
