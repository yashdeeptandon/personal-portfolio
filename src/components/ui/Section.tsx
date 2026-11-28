"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";

/**
 * Page band. Full-bleed background, content in the 1280px column, generous
 * vertical rhythm and a hairline top divider.
 */
export function Section({
  id,
  children,
  className = "",
  divider = true,
  bleed = false,
  "aria-label": ariaLabel,
}: {
  id?: string;
  children: ReactNode;
  className?: string;
  divider?: boolean;
  /** Skip the inner container (for full-bleed content). */
  bleed?: boolean;
  "aria-label"?: string;
}) {
  return (
    <section
      id={id}
      aria-label={ariaLabel}
      className={`relative scroll-mt-16 ${divider ? "border-t border-border" : ""} ${className}`}
    >
      {bleed ? children : <div className="container-x section-y">{children}</div>}
    </section>
  );
}

/**
 * Numbered section header: "01 — ABOUT" index line, uppercase display title,
 * optional lead paragraph and right-aligned slot.
 */
export function SectionHeader({
  index,
  label,
  title,
  lead,
  aside,
  className = "",
}: {
  index: string;
  label: string;
  title: ReactNode;
  lead?: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`mb-14 md:mb-20 ${className}`}>
      <div className="mb-6 flex items-center gap-4 micro-cap text-muted-foreground">
        <span className="text-foreground">{index}</span>
        <motion.span
          aria-hidden
          className="h-px w-10 origin-left bg-foreground"
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        />
        <span>{label}</span>
      </div>
      <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
        <div className="max-w-4xl">
          <RevealText as="h2" className="display-xl text-foreground">
            {title}
          </RevealText>
          {lead && <p className="mt-6 max-w-2xl body-lg text-muted-foreground">{lead}</p>}
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </div>
    </header>
  );
}

/** Mask-reveal for headlines: text slides up from behind a clip edge. */
export function RevealText({
  children,
  as = "div",
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  as?: "h1" | "h2" | "h3" | "div" | "p" | "span";
  className?: string;
  delay?: number;
}) {
  const Tag = motion[as];
  // The observer must sit on the unclipped wrapper: the inner element starts
  // translated outside the overflow-hidden box, so it would never intersect.
  return (
    <motion.span
      className="block overflow-hidden pb-[0.06em]"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-40px" }}
    >
      <Tag
        className={`block ${className}`}
        variants={{ hidden: { y: "105%" }, visible: { y: "0%" } }}
        transition={{ duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] }}
      >
        {children}
      </Tag>
    </motion.span>
  );
}
