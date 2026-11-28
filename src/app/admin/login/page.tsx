"use client";

import { useState, useEffect, Suspense } from "react";
import { signIn, getSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import StatusMessage from "@/components/ui/StatusMessage";
import { buttonVariants } from "@/components/ui/button";

const cubicEase: [number, number, number, number] = [0.16, 1, 0.3, 1];

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.12, delayChildren: 0.15 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: cubicEase } },
};

const roles = ["Full-Stack Developer", "Sr. Software Engineer", "Endurance Athlete"];

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [currentRole, setCurrentRole] = useState(0);
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const checkSession = async () => {
      const session = await getSession();
      if (session?.user?.role === "admin") {
        router.push("/admin");
      }
    };
    checkSession();
  }, [router]);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentRole((prev) => (prev + 1) % roles.length);
    }, 2600);
    return () => clearInterval(interval);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError("Invalid email or password");
        setIsLoading(false);
        return;
      }

      const session = await getSession();
      if (session?.user?.role !== "admin") {
        setError("Access denied. Admin privileges required.");
        setIsLoading(false);
        return;
      }

      const callbackUrl = searchParams.get("callbackUrl") || "/admin";
      router.push(callbackUrl);
    } catch {
      setError("An error occurred during login");
      setIsLoading(false);
    }
  };

  const inputClass =
    "min-h-11 w-full border border-border bg-transparent px-4 py-3 text-base text-foreground transition-colors duration-200 placeholder:text-ink-mute hover:border-muted-foreground focus-visible:border-foreground focus-visible:outline-none";

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-background px-4 py-16 text-foreground">
      <motion.div
        className="relative z-10 w-full max-w-sm"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* Identity */}
        <motion.div variants={itemVariants} className="flex flex-col items-center text-center">
          <div className="size-16 overflow-hidden border border-border">
            <Image
              src="/avatar.jpg"
              alt="Yashdeep Tandon"
              width={64}
              height={64}
              className="h-full w-full object-cover grayscale"
              priority
            />
          </div>

          <p className="mt-6 micro-cap text-muted-foreground">Yashdeep Tandon</p>

          <h1 className="mt-2 display-lg text-foreground">Access</h1>

          <div className="mt-2 h-6 overflow-hidden micro-cap text-muted-foreground" aria-live="off">
            <AnimatePresence mode="wait">
              <motion.span
                key={currentRole}
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -10, opacity: 0 }}
                transition={{ duration: 0.3, ease: cubicEase }}
                className="inline-block"
              >
                {roles[currentRole]}
              </motion.span>
            </AnimatePresence>
          </div>

          <p className="mt-4 flex items-center gap-3 micro-cap text-ink-mute">
            <span aria-hidden className="h-px w-6 bg-border-strong" />
            Private workshop · admin only
            <span aria-hidden className="h-px w-6 bg-border-strong" />
          </p>
        </motion.div>

        {/* Form */}
        <motion.form
          variants={itemVariants}
          onSubmit={handleSubmit}
          className="mt-12 space-y-6"
        >
          {error && <StatusMessage kind="error">{error}</StatusMessage>}

          <div className="space-y-2">
            <label htmlFor="email" className="block micro-cap text-muted-foreground">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={inputClass}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="block micro-cap text-muted-foreground">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className={`${inputClass} pr-12`}
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <EyeOff className="size-4" aria-hidden />
                ) : (
                  <Eye className="size-4" aria-hidden />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            aria-busy={isLoading}
            className={buttonVariants({ variant: "solid", size: "cta", className: "w-full" })}
          >
            {isLoading ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : null}
            {isLoading ? "Signing in…" : "Sign in"}
            {!isLoading && <ArrowRight aria-hidden />}
          </button>
        </motion.form>

        <motion.div variants={itemVariants} className="mt-10 text-center">
          <Link
            href="/"
            className="group inline-flex min-h-11 items-center gap-2 micro-cap text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft
              className="size-3.5 transition-transform duration-300 group-hover:-translate-x-1"
              aria-hidden
            />
            Back to the portfolio
          </Link>
        </motion.div>
      </motion.div>
    </div>
  );
}

export default function AdminLogin() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <span className="inline-flex items-center gap-3 micro-cap text-muted-foreground" role="status">
            <span aria-hidden className="block size-2.5 bg-foreground animate-blink" />
            Loading
          </span>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
