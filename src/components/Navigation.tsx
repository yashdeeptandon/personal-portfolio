"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import ThemeToggle from "@/components/ui/ThemeToggle";

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/** Home-page section anchors, in page order. Reused by the footer. */
export const NAV_ANCHORS = [
  { id: "home", label: "Home" },
  { id: "about", label: "About" },
  { id: "skills", label: "Skills" },
  { id: "experience", label: "Experience" },
  { id: "projects", label: "Projects" },
  { id: "contact", label: "Contact" },
] as const;

export const NAV_ROUTES = [
  { href: "/blog", label: "Blog" },
  { href: "/vitals", label: "Vitals" },
  { href: "/dev-metrics", label: "Dev Metrics" },
] as const;

type Item = { key: string; href: string; label: string; active: boolean; current: "page" | "location" };

export default function Navigation({ variant = "home" }: { variant?: "home" | "page" }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string>("home");

  const toggleRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  // Solid bar once past the hero's top edge.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Scroll-spy (home only): the section crossing the viewport's middle band wins.
  useEffect(() => {
    if (variant !== "home") return;
    const els = NAV_ANCHORS.map((a) => document.getElementById(a.id)).filter(
      (el): el is HTMLElement => el !== null
    );
    if (els.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveId(entry.target.id);
        }
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [variant]);

  const close = useCallback(() => setOpen(false), []);

  // Overlay: body scroll lock, focus first link, Esc closes, Tab stays inside.
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusables = () => {
      const inOverlay = overlayRef.current
        ? Array.from(overlayRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"))
        : [];
      return toggleRef.current ? [toggleRef.current, ...inOverlay] : inOverlay;
    };

    const raf = requestAnimationFrame(() => {
      overlayRef.current?.querySelector<HTMLElement>("a[href]")?.focus();
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        toggleRef.current?.focus();
        return;
      }
      if (e.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0) return;
      const first = list[0];
      const last = list[list.length - 1];
      const current = document.activeElement as HTMLElement | null;
      const idx = current ? list.indexOf(current) : -1;
      if (e.shiftKey && (current === first || idx === -1)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (current === last || idx === -1)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);

    return () => {
      cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Close the overlay if the viewport grows past the mobile breakpoint.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (e: MediaQueryListEvent) => e.matches && setOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const anchorHref = (id: string) => (variant === "home" ? `#${id}` : `/#${id}`);

  const items: Item[] = [
    ...NAV_ANCHORS.filter((a) => a.id !== "home").map((a) => ({
      key: a.id,
      href: anchorHref(a.id),
      label: a.label,
      active: variant === "home" && activeId === a.id,
      current: "location" as const,
    })),
    ...NAV_ROUTES.map((r) => ({
      key: r.href,
      href: r.href,
      label: r.label,
      active: pathname === r.href || (pathname?.startsWith(`${r.href}/`) ?? false),
      current: "page" as const,
    })),
  ];

  const solid = scrolled || open;

  return (
    <>
      <nav
        aria-label="Primary"
        className={`fixed inset-x-0 top-0 z-50 border-b transition-colors duration-300 ${
          solid ? "border-border bg-background" : "border-transparent bg-transparent"
        }`}
      >
        <div className="container-x flex h-16 items-center justify-between gap-6">
          <Link
            href={anchorHref("home")}
            onClick={close}
            className="display-sm whitespace-nowrap text-foreground"
            aria-label="Yashdeep Tandon — home"
          >
            Yashdeep Tandon
          </Link>

          <ul className="hidden items-center gap-7 lg:flex">
            {items.map((item) => (
              <li key={item.key}>
                <Link
                  href={item.href}
                  aria-current={item.active ? item.current : undefined}
                  className={`relative block py-2 button-cap transition-colors duration-200 ${
                    item.active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {item.label}
                  {item.active && (
                    <motion.span
                      layoutId="nav-underline"
                      aria-hidden
                      className="absolute inset-x-0 -bottom-px h-px bg-foreground"
                      transition={{ duration: 0.4, ease: EASE }}
                    />
                  )}
                </Link>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-3">
            <ThemeToggle showLabel className="hidden lg:inline-flex" />
            <ThemeToggle className="lg:hidden" />
            <button
              ref={toggleRef}
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="mobile-nav"
              aria-label={open ? "Close menu" : "Open menu"}
              className="relative inline-flex size-9 items-center justify-center border border-border text-foreground transition-colors hover:border-foreground lg:hidden"
            >
              <span aria-hidden className="relative block h-2.5 w-4">
                <span
                  className={`absolute left-0 top-0 h-px w-4 bg-foreground transition-transform duration-300 ${
                    open ? "translate-y-[5px] rotate-45" : ""
                  }`}
                />
                <span
                  className={`absolute bottom-0 left-0 h-px w-4 bg-foreground transition-transform duration-300 ${
                    open ? "-translate-y-[4px] -rotate-45" : ""
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-nav"
            ref={overlayRef}
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-background pt-16 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            <div className="container-x flex flex-1 flex-col justify-between py-10">
              <motion.ul
                className="flex flex-col"
                initial="hidden"
                animate="visible"
                variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.05, delayChildren: 0.05 } } }}
              >
                {items.map((item, i) => (
                  <motion.li
                    key={item.key}
                    className="border-b border-border"
                    variants={{
                      hidden: { opacity: 0, y: 24 },
                      visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
                    }}
                  >
                    <Link
                      href={item.href}
                      onClick={close}
                      aria-current={item.active ? item.current : undefined}
                      className={`flex items-baseline gap-4 py-4 display-lg ${
                        item.active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <span className="micro-cap text-ink-mute">{String(i + 1).padStart(2, "0")}</span>
                      {item.label}
                    </Link>
                  </motion.li>
                ))}
              </motion.ul>
              <p className="mt-10 micro-cap text-muted-foreground">Esc to close</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
