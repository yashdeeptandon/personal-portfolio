"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Download } from "lucide-react";
import { Section, SectionHeader } from "@/components/ui/Section";
import AnimatedSection from "@/components/ui/AnimatedSection";
import CountUp from "@/components/ui/CountUp";
import Badge from "@/components/ui/Badge";
import { buttonVariants } from "@/components/ui/button";

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const highlights = [
  "Strong problem-solving and analytical thinking skills",
  "Experience with agile development methodologies",
  "Excellent communication and teamwork abilities",
  "Passion for learning and adapting to new technologies",
  "Focus on user experience and accessibility",
];

const interests = [
  "Gym & Fitness",
  "Running",
  "Playing Badminton",
  "Traveling & Exploring",
  "Reading Books",
  "Photography",
  "Gaming",
];

const stats = [
  { value: 2, suffix: "+", label: "Years Experience" },
  { value: 5, suffix: "+", label: "Projects Completed" },
  { value: 15, suffix: "+", label: "Technologies Mastered" },
  { value: 100, suffix: "%", label: "Client Satisfaction" },
];

export default function About({ index = "01" }: { index?: string }) {
  const [resumeUrl, setResumeUrl] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        const url = data?.data?.settings?.resumeUrl;
        if (url) setResumeUrl(url);
      })
      .catch(() => {});
  }, []);

  // Blob storage serves an inline PDF by default; ?download=1 makes it a real download.
  const downloadHref = resumeUrl
    ? resumeUrl + (resumeUrl.includes("?") ? "&" : "?") + "download=1"
    : null;

  return (
    <Section id="about">
      <SectionHeader
        index={index}
        label="About"
        title="My journey in software engineering"
        lead="Passionate software engineer with a love for creating innovative solutions."
      />

      <div className="grid gap-16 lg:grid-cols-12 lg:gap-12">
        {/* Statement */}
        <AnimatedSection className="lg:col-span-7">
          <div className="max-w-2xl space-y-6 body-lg text-muted-foreground">
            <p className="display-md text-foreground">
              Clean, efficient code. Scalable, maintainable solutions.
            </p>
            <p>
              With over 2 years of experience in software development, I&apos;ve had the privilege
              of working on diverse projects. My journey began with a curiosity about how things
              work, which led me to pursue computer science and eventually specialize in
              full-stack development.
            </p>
            <p>
              I&apos;m passionate about solving complex problems, writing clean, efficient code
              and staying up-to-date with the latest technologies. My approach to development
              focuses on creating scalable, maintainable solutions that not only meet current
              requirements but also adapt to future needs.
            </p>
            <p>
              When I&apos;m not coding, I&apos;m chasing PRs — personal records. I log every
              run, workout, and recovery metric through Apple Watch, and I&apos;ve built a custom
              Python pipeline to surface the patterns. You can explore that data in the{" "}
              <Link
                href="/vitals"
                className="text-foreground underline decoration-border-strong underline-offset-4 transition-colors hover:decoration-foreground"
              >
                Vitals dashboard
              </Link>
              .
            </p>
          </div>
        </AnimatedSection>

        {/* Numbered highlights */}
        <div className="lg:col-span-5">
          <h3 className="mb-6 micro-cap text-ink-mute">What I bring to the table</h3>
          <motion.ol
            className="border-t border-border"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-60px" }}
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }}
          >
            {highlights.map((item, i) => (
              <motion.li
                key={item}
                variants={{
                  hidden: { opacity: 0, y: 12 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
                }}
                className="flex gap-6 border-b border-border py-5"
              >
                <span className="micro-cap pt-0.5 text-ink-mute">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-foreground">{item}</span>
              </motion.li>
            ))}
          </motion.ol>
        </div>
      </div>

      {/* Stats */}
      <AnimatedSection className="mt-20 md:mt-28">
        <h3 className="mb-6 micro-cap text-ink-mute">Professional highlights</h3>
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
      </AnimatedSection>

      {/* Interests + resume */}
      <div className="mt-16 flex flex-col gap-10 md:flex-row md:items-end md:justify-between">
        <div>
          <h3 className="mb-5 micro-cap text-ink-mute">When I&apos;m not coding</h3>
          <ul className="flex flex-wrap gap-2">
            {interests.map((interest) => (
              <li key={interest}>
                <Badge variant="outline">{interest}</Badge>
              </li>
            ))}
          </ul>
        </div>

        <a
          href={downloadHref ?? undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!downloadHref}
          onClick={(e) => {
            if (!downloadHref) e.preventDefault();
          }}
          className={`${buttonVariants({ variant: "cta", size: "cta" })} self-start md:self-auto ${
            !downloadHref ? "pointer-events-none opacity-40" : ""
          }`}
        >
          <Download aria-hidden />
          Download resume
        </a>
      </div>
    </Section>
  );
}
