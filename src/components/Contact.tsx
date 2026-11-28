"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, Copy, Loader2 } from "lucide-react";
import { useContactForm } from "@/hooks/useContactForm";
import { Section, SectionHeader } from "@/components/ui/Section";
import AnimatedSection from "@/components/ui/AnimatedSection";
import StatusMessage, { LiveDot } from "@/components/ui/StatusMessage";
import { buttonVariants } from "@/components/ui/button";
import { SOCIAL_LINKS } from "@/components/Footer";

const EMAIL = "yashdeeptandon007@gmail.com";

const details = [
  { label: "Email", value: EMAIL, href: `mailto:${EMAIL}`, copy: true },
  { label: "Phone", value: "+91 70171 12845", href: "tel:+917017112845", copy: false },
  { label: "Location", value: "Noida, Uttar Pradesh, India", href: null, copy: false },
];

const fieldCls =
  "block w-full min-h-11 border border-border bg-transparent px-3 py-2.5 text-sm text-foreground placeholder:text-ink-mute transition-colors duration-200 hover:border-muted-foreground focus:border-foreground focus:outline-none focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-foreground";

function Label({ htmlFor, children, hint }: { htmlFor: string; children: React.ReactNode; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 flex items-baseline justify-between gap-3 micro-cap text-foreground">
      <span>{children}</span>
      {hint && <span className="text-ink-mute normal-case tracking-normal">{hint}</span>}
    </label>
  );
}

export default function Contact({ index = "06" }: { index?: string }) {
  const { formData, isSubmitting, submitStatus, errorMessage, handleChange, handleSubmit } =
    useContactForm();

  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (copyTimer.current) clearTimeout(copyTimer.current);
  }, []);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — mailto link still works */
    }
  };

  return (
    <Section id="contact">
      <SectionHeader
        index={index}
        label="Contact"
        title="Let's build"
        lead="I'm always open to discussing new opportunities, interesting projects, or just having a chat about technology."
      />

      <div className="grid gap-16 lg:grid-cols-12 lg:gap-12">
        {/* Details */}
        <AnimatedSection className="lg:col-span-5">
          <dl className="border-t border-border">
            {details.map((d) => (
              <div key={d.label} className="grid grid-cols-[6rem_minmax(0,1fr)_auto] items-center gap-4 border-b border-border py-4">
                <dt className="micro-cap text-ink-mute">{d.label}</dt>
                <dd className="min-w-0 truncate font-mono text-sm text-foreground">
                  {d.href ? (
                    <a href={d.href} className="underline-offset-4 hover:underline">
                      {d.value}
                    </a>
                  ) : (
                    d.value
                  )}
                </dd>
                <dd>
                  {d.copy && (
                    <button
                      type="button"
                      onClick={copyEmail}
                      aria-label={copied ? "Email copied" : "Copy email address"}
                      className="inline-flex size-11 items-center justify-center border border-border text-foreground transition-colors hover:border-foreground"
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                          key={copied ? "check" : "copy"}
                          initial={{ opacity: 0, scale: 0.6 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.6 }}
                          transition={{ duration: 0.15 }}
                          className="inline-flex"
                        >
                          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                        </motion.span>
                      </AnimatePresence>
                    </button>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <p className="sr-only" aria-live="polite">
            {copied ? "Email address copied to clipboard" : ""}
          </p>

          <h3 className="mt-12 mb-4 micro-cap text-ink-mute">Elsewhere</h3>
          <ul className="flex flex-wrap gap-x-6 gap-y-3">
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
          </ul>

          <div className="mt-12 border border-border p-5">
            <LiveDot label="Available for work" />
            <p className="mt-2 caption text-muted-foreground">
              Open to new opportunities and interesting projects.
            </p>
          </div>
        </AnimatedSection>

        {/* Form */}
        <AnimatedSection className="lg:col-span-7" delay={0.1}>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Honeypot: hidden from real users, off-screen (not display:none) so
                simple bots that auto-fill every input still populate it. */}
            <div style={{ position: "absolute", left: "-9999px", top: "-9999px" }} aria-hidden="true">
              <label htmlFor="website">Website</label>
              <input
                type="text"
                id="website"
                name="website"
                value={formData.website}
                onChange={handleChange}
                tabIndex={-1}
                autoComplete="off"
              />
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <Label htmlFor="name" hint="min 2 chars">
                  Name *
                </Label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                  placeholder="Your name"
                  className={fieldCls}
                />
              </div>
              <div>
                <Label htmlFor="email">Email *</Label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  autoComplete="email"
                  placeholder="your.email@example.com"
                  className={fieldCls}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="subject" hint="min 5 chars">
                Subject *
              </Label>
              <input
                type="text"
                id="subject"
                name="subject"
                value={formData.subject}
                onChange={handleChange}
                required
                minLength={5}
                maxLength={200}
                placeholder="What's this about?"
                aria-describedby="subject-count"
                className={fieldCls}
              />
              <p id="subject-count" className="mt-1.5 text-right micro-cap text-ink-mute">
                {formData.subject.length}/200
              </p>
            </div>

            <div>
              <Label htmlFor="message" hint="min 20 chars">
                Message *
              </Label>
              <textarea
                id="message"
                name="message"
                value={formData.message}
                onChange={handleChange}
                required
                minLength={20}
                maxLength={2000}
                rows={6}
                placeholder="Tell me about your project or just say hello!"
                aria-describedby="message-count"
                className={`${fieldCls} resize-none`}
              />
              <p id="message-count" className="mt-1.5 text-right micro-cap text-ink-mute">
                {formData.message.length}/2000
              </p>
            </div>

            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="submit"
                disabled={isSubmitting}
                aria-busy={isSubmitting}
                className={`${buttonVariants({ variant: "cta", size: "cta" })} w-full sm:w-auto`}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden />
                    Transmitting…
                  </>
                ) : (
                  <>
                    Send message
                    <ArrowRight aria-hidden />
                  </>
                )}
              </button>
              <p className="micro-cap text-ink-mute">* Required fields</p>
            </div>

            <AnimatePresence>
              {submitStatus !== "idle" && (
                <motion.div
                  key={submitStatus}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                >
                  {submitStatus === "success" ? (
                    <StatusMessage kind="success" title="Message sent">
                      Message sent successfully! I&apos;ll get back to you soon.
                    </StatusMessage>
                  ) : (
                    <StatusMessage kind="error" title="Not sent">
                      {errorMessage || "Something went wrong. Please try again or contact me directly."}
                    </StatusMessage>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </form>
        </AnimatedSection>
      </div>
    </Section>
  );
}
