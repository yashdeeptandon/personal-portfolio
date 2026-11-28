"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useSpring, useTransform } from "framer-motion";
import { Plus } from "lucide-react";
import { Section, SectionHeader } from "@/components/ui/Section";
import Badge from "@/components/ui/Badge";
import CountUp from "@/components/ui/CountUp";

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const experiences = [
  {
    id: 1,
    title: "Senior Software Developer",
    company: "GoTrust",
    location: "Noida, Uttar Pradesh, IN",
    period: "Aug, 2025 - Present",
    type: "Full-time",
    description:
      "Leading development of two key modules (Cookie Management and Consent Management) in GoTrust using React, Node.js, and cloud technologies. Mentoring junior developers and architecting scalable solutions.",
    achievements: [
      "Led a team of 3 developers in optimising the product that increased the product by 40%",
      "Implemented microservices architecture reducing system downtime by 60%",
      "Optimized application performance resulting in 50% faster load times",
      "Established code review processes and development best practices",
    ],
    technologies: ["React", "TypeScript", "Redux Toolkit", "TailwindCSS", "Shadcn", "Node.js", "AWS", "PostgreSQL", "Docker", "Keycloak"],
    current: true,
  },
  {
    id: 2,
    title: "Software Developer",
    company: "GoTrust",
    location: "Noida, Uttar Pradesh, IN",
    period: "Jan, 2024 - July, 2025",
    type: "Full-time",
    description:
      "One of the founding developers at GoTrust, contributing to building the platform from scratch in a fast-paced startup environment with weekly feature deployments. Worked across frontend architecture, collaborating with backend and DevOps teams to deliver high-performance solutions.",
    achievements: [
      "Module owner for Cookie Consent Management and Universal Consent Management",
      "Increased Web Vitals performance score from 38 to 77 through image lazy loading, React.memo, and rendering optimizations",
      "Contributed to CRM, ROPA, Policy Management, and Consent Management modules",
      "Developed analytics dashboards with real-time metrics, logging, and error handling",
      "Led and mentored a team of 3 junior developers, enforcing best practices",
      "Implemented JWT and OTP-based authentication, integrated Keycloak for SSO",
      "Participated in product strategy discussions, POCs, demos, and issue resolution cycles",
    ],
    technologies: ["React", "TypeScript", "Redux Toolkit", "TailwindCSS", "Shadcn", "Node.js", "AWS", "PostgreSQL", "Docker", "Keycloak"],
    current: false,
  },
];

const stats = [
  { value: 2, suffix: "+", label: "Years Experience" },
  { value: 1, suffix: "", label: "Companies" },
  { value: 50, suffix: "+", label: "Projects Delivered" },
  { value: 15, suffix: "+", label: "Technologies Mastered" },
];

export default function Experience({ index = "03" }: { index?: string }) {
  const timelineRef = useRef<HTMLOListElement>(null);
  const [open, setOpen] = useState<Set<number>>(() => new Set([experiences[0].id]));

  const { scrollYProgress } = useScroll({
    target: timelineRef,
    offset: ["start 75%", "end 60%"],
  });
  const progress = useSpring(useTransform(scrollYProgress, [0, 1], [0, 1]), {
    stiffness: 120,
    damping: 30,
    restDelta: 0.001,
  });

  const toggle = (id: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Section id="experience">
      <SectionHeader
        index={index}
        label="Experience"
        title="Professional experience"
        lead="My journey through various roles, building expertise and delivering impactful solutions."
      />

      <ol ref={timelineRef} className="relative">
        {/* Track + scroll-linked fill */}
        <span aria-hidden className="absolute top-0 bottom-0 left-[5px] w-px bg-border md:left-[calc(25%+5px)]" />
        <motion.span
          aria-hidden
          style={{ scaleY: progress }}
          className="absolute top-0 bottom-0 left-[5px] w-px origin-top bg-foreground md:left-[calc(25%+5px)]"
        />

        {experiences.map((exp, i) => {
          const isOpen = open.has(exp.id);
          const panelId = `exp-panel-${exp.id}`;
          return (
            <li key={exp.id} className="relative grid gap-6 pb-20 last:pb-0 md:grid-cols-4 md:gap-0">
              {/* Meta column (desktop) */}
              <div className="hidden pr-10 md:block">
                <p className="micro-cap text-foreground">{exp.period}</p>
                <p className="mt-2 micro-cap text-muted-foreground">{exp.location}</p>
                <p className="mt-1 micro-cap text-muted-foreground">{exp.type}</p>
              </div>

              <div className="relative pl-10 md:col-span-3 md:pl-12">
                {/* Square node */}
                <motion.span
                  aria-hidden
                  initial={{ scale: 0 }}
                  whileInView={{ scale: 1 }}
                  viewport={{ once: true, margin: "-80px" }}
                  transition={{ duration: 0.5, ease: EASE }}
                  className={`absolute top-3 left-0 block size-[11px] border border-foreground ${
                    exp.current ? "bg-foreground animate-pulse-square" : "bg-background"
                  }`}
                />

                <div className="flex flex-wrap items-center gap-3 micro-cap text-muted-foreground">
                  <span className="text-ink-mute">{String(i + 1).padStart(2, "0")}</span>
                  {exp.current && <Badge variant="solid">Current</Badge>}
                  <span className="md:hidden">{exp.period}</span>
                </div>

                <h3 className="mt-3 display-lg text-foreground">{exp.company}</h3>
                <p className="mt-2 display-sm text-foreground">{exp.title}</p>
                <p className="mt-2 micro-cap text-muted-foreground md:hidden">
                  {exp.location} · {exp.type}
                </p>

                <p className="mt-6 max-w-3xl body-lg text-muted-foreground">{exp.description}</p>

                <div className="mt-8 border-y border-border">
                  <button
                    type="button"
                    onClick={() => toggle(exp.id)}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    className="flex min-h-11 w-full items-center justify-between gap-4 py-3 text-left micro-cap text-foreground transition-colors hover:text-muted-foreground"
                  >
                    <span>
                      Key achievements <span className="text-ink-mute">({exp.achievements.length})</span>
                    </span>
                    <Plus
                      aria-hidden
                      className={`size-4 transition-transform duration-300 ${isOpen ? "rotate-45" : ""}`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={panelId}
                        key="panel"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.45, ease: EASE }}
                        className="overflow-hidden"
                      >
                        <ul className="pb-4">
                          {exp.achievements.map((a, j) => (
                            <li key={a} className="flex gap-5 border-t border-border py-3 text-sm text-foreground">
                              <span className="micro-cap pt-0.5 text-ink-mute">{String(j + 1).padStart(2, "0")}</span>
                              <span>{a}</span>
                            </li>
                          ))}
                        </ul>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <ul className="mt-6 flex flex-wrap gap-2" aria-label="Technologies">
                  {exp.technologies.map((t) => (
                    <li key={t}>
                      <Badge variant="outline">{t}</Badge>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Career highlights */}
      <div className="mt-24 md:mt-32">
        <h3 className="mb-6 micro-cap text-ink-mute">Career highlights</h3>
        <dl className="hairline-grid grid-cols-2 md:grid-cols-4">
          {stats.map(({ value, suffix, label }) => (
            <div key={label} className="flex flex-col-reverse gap-4 p-6 md:p-8">
              <dt className="micro-cap text-muted-foreground">{label}</dt>
              <dd className="metric text-5xl text-foreground md:text-6xl">
                <CountUp target={value} suffix={suffix} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  );
}
