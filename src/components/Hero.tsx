"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowRight } from "lucide-react";
import profileImage from "../../public/avatar.jpg";
import HeroBackground from "@/components/RouteAwareBackground";
import { RevealText } from "@/components/ui/Section";
import { LiveDot } from "@/components/ui/StatusMessage";
import { buttonVariants } from "@/components/ui/button";
import { SOCIAL_LINKS } from "@/components/Footer";

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const roles = [
  "Full-Stack Developer",
  "Sr. Software Engineer",
  "React Specialist",
  "Problem Solver",
  "Endurance Athlete",
];

const TIME_ZONE = "Asia/Kolkata";

function useLocalTime() {
  const [time, setTime] = useState<string | null>(null);
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZone: TIME_ZONE,
    });
    const tick = () => setTime(fmt.format(new Date()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

const fadeUp = (delay: number) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, delay, ease: EASE },
});

export default function Hero() {
  const [roleIdx, setRoleIdx] = useState(0);
  const time = useLocalTime();

  useEffect(() => {
    const id = setInterval(() => setRoleIdx((i) => (i + 1) % roles.length), 3000);
    return () => clearInterval(id);
  }, []);

  return (
    <section
      id="home"
      aria-label="Introduction"
      className="relative flex min-h-svh flex-col overflow-hidden bg-background"
    >
      <HeroBackground />

      <div className="container-x relative z-10 flex flex-1 flex-col pt-28 pb-8 md:pt-32">
        {/* Top telemetry line */}
        <motion.div
          {...fadeUp(0.1)}
          className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border pb-4 micro-cap text-muted-foreground"
        >
          <span className="text-foreground">Senior Software Developer</span>
          <span>Noida, IN</span>
          <span className="tabular-nums" aria-label="Local time in Noida">
            {time ?? "--:--:--"} IST
          </span>
          <span className="ml-auto">
            <LiveDot label="Available for work" />
          </span>
        </motion.div>

        <div className="grid flex-1 items-center gap-12 py-14 md:grid-cols-[minmax(0,1fr)_auto] md:gap-16 md:py-20">
          <div className="min-w-0">
            <h1 className="display-xxl text-foreground">
              <span className="sr-only">Yashdeep Tandon</span>
              <span aria-hidden>
                <RevealText as="span" delay={0.15}>
                  Yashdeep
                </RevealText>
                <RevealText as="span" delay={0.3}>
                  Tandon
                </RevealText>
              </span>
            </h1>

            {/* Rotating role, terminal style */}
            <motion.p {...fadeUp(0.55)} className="mt-8 flex items-center font-mono text-sm text-foreground md:text-base">
              <span className="mr-3 text-muted-foreground" aria-hidden>
                &gt;
              </span>
              <span className="sr-only">Roles: {roles.join(", ")}</span>
              <span aria-hidden className="relative inline-flex h-[1.5em] items-center overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={roleIdx}
                    initial={{ y: "100%", opacity: 0 }}
                    animate={{ y: "0%", opacity: 1 }}
                    exit={{ y: "-100%", opacity: 0 }}
                    transition={{ duration: 0.35, ease: EASE }}
                    className="block uppercase tracking-[0.08em]"
                  >
                    {roles[roleIdx]}
                  </motion.span>
                </AnimatePresence>
              </span>
              <span aria-hidden className="ml-0.5 animate-blink">
                _
              </span>
            </motion.p>

            <motion.p {...fadeUp(0.7)} className="mt-6 max-w-xl body-lg text-muted-foreground">
              I create innovative web applications with clean, efficient code — scalable,
              maintainable solutions that meet today&apos;s requirements and adapt to tomorrow&apos;s.
            </motion.p>

            <motion.div {...fadeUp(0.85)} className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-5">
              <a href="#projects" className={buttonVariants({ variant: "cta", size: "cta" })}>
                View work
                <ArrowRight aria-hidden />
              </a>
              <a
                href="#contact"
                className="button-cap text-foreground underline-offset-[6px] transition-colors hover:underline"
              >
                Contact <span aria-hidden>→</span>
              </a>
            </motion.div>

            <motion.ul {...fadeUp(1)} className="mt-10 flex flex-wrap gap-x-6 gap-y-3" aria-label="Social profiles">
              {SOCIAL_LINKS.map((s) => (
                <li key={s.name}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="micro-cap text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {s.name} <span aria-hidden>↗</span>
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </motion.ul>
          </div>

          {/* Portrait */}
          <motion.figure
            initial={{ opacity: 0, clipPath: "inset(100% 0 0 0)" }}
            animate={{ opacity: 1, clipPath: "inset(0% 0 0 0)" }}
            transition={{ duration: 1.1, delay: 0.4, ease: EASE }}
            className="w-full max-w-[220px] justify-self-start sm:max-w-[260px] md:w-[260px] md:justify-self-end lg:w-[320px] lg:max-w-[320px]"
          >
            <div className="border border-border-strong p-2">
              <div className="relative aspect-square overflow-hidden bg-surface">
                <Image
                  src={profileImage}
                  alt="Portrait of Yashdeep Tandon"
                  fill
                  priority
                  sizes="(max-width: 640px) 220px, (max-width: 1024px) 260px, 320px"
                  className="object-cover grayscale contrast-110"
                />
              </div>
            </div>
            <figcaption className="mt-3 flex justify-between micro-cap text-ink-mute">
              <span>Fig. 01</span>
              <span>Y. Tandon</span>
            </figcaption>
          </motion.figure>
        </div>

        {/* Bottom row */}
        <motion.div
          {...fadeUp(1.2)}
          className="flex items-end justify-between gap-6 border-t border-border pt-4 micro-cap text-muted-foreground"
        >
          <a href="#about" className="group inline-flex items-center gap-3 transition-colors hover:text-foreground">
            <span className="inline-flex size-8 items-center justify-center border border-border transition-colors group-hover:border-foreground">
              <motion.span
                animate={{ y: [0, 3, 0] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                className="inline-flex"
              >
                <ArrowDown className="size-3.5" aria-hidden />
              </motion.span>
            </span>
            Scroll
          </a>
          <span className="text-right">
            Based in Noida, IN
            <span className="hidden sm:inline"> — UTC+05:30</span>
          </span>
        </motion.div>
      </div>
    </section>
  );
}
