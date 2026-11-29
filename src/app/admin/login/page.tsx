"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { signIn, getSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import StatusMessage from "@/components/ui/StatusMessage";
import { buttonVariants } from "@/components/ui/button";
import SecondFactorForm, { type FactorType } from "@/components/admin/security/SecondFactorForm";
import TotpSetup, { type TotpProvisioningView } from "@/components/admin/security/TotpSetup";
import RecoveryCodesPanel from "@/components/admin/security/RecoveryCodesPanel";
import { errorMessage, mfaPost, type MfaApiResult } from "@/lib/auth/mfa/client";

type Step = "credentials" | "verify" | "enroll-email" | "choose" | "totp-setup" | "recovery-codes" | "finishing";

interface ChallengeInfo {
  method: "email" | "totp";
  maskedEmail?: string;
  otpExpiresAt?: string | null;
  resendAvailableAt?: string | null;
  delivery?: "sent" | "failed" | "none";
}

const STEP_TITLES: Record<Step, string> = {
  credentials: "Access",
  verify: "Verify",
  "enroll-email": "Verify email",
  choose: "Secure account",
  "totp-setup": "Authenticator",
  "recovery-codes": "Recovery codes",
  finishing: "Signing in",
};

/** Only same-site admin paths are honoured as post-login destinations. */
function safeCallback(raw: string | null): string {
  if (!raw) return "/admin";
  try {
    const u = new URL(raw, window.location.origin);
    if (u.origin === window.location.origin && u.pathname.startsWith("/admin") && !u.pathname.startsWith("/admin/login")) {
      return u.pathname + u.search;
    }
  } catch {
    /* fallthrough */
  }
  return "/admin";
}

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
  const [notice, setNotice] = useState("");
  const [currentRole, setCurrentRole] = useState(0);
  const [step, setStep] = useState<Step>("credentials");
  const [challenge, setChallenge] = useState<ChallengeInfo | null>(null);
  const [provisioning, setProvisioning] = useState<TotpProvisioningView | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const checkSession = async () => {
      const session = await getSession();
      if (session?.user?.role === "admin" && session.user.mfa) {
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

  /** Any "start again" response: drop every piece of flow state. */
  const restart = useCallback((message: string) => {
    setStep("credentials");
    setChallenge(null);
    setProvisioning(null);
    setRecoveryCodes(null);
    setPassword("");
    setNotice("");
    setError(message);
  }, []);

  const failed = (r: MfaApiResult<object>) => {
    if (r.data?.restart) restart(errorMessage(r));
    else setError(errorMessage(r));
  };

  /** Redeems the verified challenge for a session (the only way one is issued). */
  const finish = useCallback(async () => {
    setStep("finishing");
    setError("");
    const result = await signIn("credentials", { redirect: false });
    if (!result || result.error) {
      restart("We couldn't complete sign-in. Please start again.");
      return;
    }
    setPassword("");
    router.push(safeCallback(searchParams.get("callbackUrl")));
  }, [restart, router, searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    setNotice("");

    const r = await mfaPost<ChallengeInfo & { step: "verify" | "enroll" }>("/api/auth/mfa/login", { email, password });
    setIsLoading(false);
    if (!r.ok) {
      setError(r.status === 401 ? "Invalid email or password." : errorMessage(r));
      return;
    }
    // Password is no longer needed client-side.
    setPassword("");
    setChallenge(r.data);
    if (r.data.delivery === "failed") setError("We couldn't send the code. Use “Resend code” in a moment.");
    setStep(r.data.step === "enroll" ? "enroll-email" : "verify");
  };

  const handleVerify = async (type: FactorType, code: string) => {
    setIsLoading(true);
    setError("");
    const r = await mfaPost<{ step: string }>("/api/auth/mfa/verify", { type, code });
    setIsLoading(false);
    if (!r.ok) return failed(r);
    if (r.data.step === "choose-method") {
      setNotice("Email verified.");
      setStep("choose");
      return;
    }
    await finish();
  };

  const handleResend = async () => {
    setError("");
    const r = await mfaPost<{ otpExpiresAt: string; resendAvailableAt: string }>("/api/auth/mfa/resend");
    if (!r.ok) return failed(r);
    setChallenge((c) => (c ? { ...c, ...r.data } : c));
    setNotice("A new code is on its way. Earlier codes no longer work.");
  };

  const handleChoose = async (method: "email" | "totp") => {
    setIsLoading(true);
    setError("");
    setNotice("");
    const r = await mfaPost<{ step: string; recoveryCodes?: string[] } & TotpProvisioningView>("/api/auth/mfa/enroll", { method });
    setIsLoading(false);
    if (!r.ok) return failed(r);
    if (r.data.step === "totp-setup") {
      setProvisioning({ qrDataUrl: r.data.qrDataUrl, manualKey: r.data.manualKey, otpauthUri: r.data.otpauthUri });
      setStep("totp-setup");
      return;
    }
    setRecoveryCodes(r.data.recoveryCodes ?? []);
    setStep("recovery-codes");
  };

  const handleTotpConfirm = async (code: string) => {
    setIsLoading(true);
    setError("");
    const r = await mfaPost<{ recoveryCodes?: string[] }>("/api/auth/mfa/enroll/confirm", { code });
    setIsLoading(false);
    if (!r.ok) return failed(r);
    setProvisioning(null); // drop the secret from memory
    setRecoveryCodes(r.data.recoveryCodes ?? []);
    setStep("recovery-codes");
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

          <h1 className="mt-2 display-lg text-foreground">{STEP_TITLES[step]}</h1>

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
        {step === "credentials" && (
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
        )}

        {step !== "credentials" && (
          <div className="mt-12 space-y-6" aria-live="polite">
            {notice && <StatusMessage kind="success">{notice}</StatusMessage>}

            {(step === "verify" || step === "enroll-email") && challenge && (
              <>
                {step === "enroll-email" && (
                  <p className="caption text-muted-foreground">
                    Two-factor authentication is required for the admin panel. First, confirm your email address.
                  </p>
                )}
                <SecondFactorForm
                  method={step === "enroll-email" ? "email" : challenge.method}
                  maskedEmail={challenge.maskedEmail}
                  otpExpiresAt={challenge.otpExpiresAt}
                  resendAvailableAt={challenge.resendAvailableAt}
                  busy={isLoading}
                  error={error}
                  allowRecovery={step === "verify"}
                  onSubmit={handleVerify}
                  onResend={challenge.method === "email" || step === "enroll-email" ? handleResend : undefined}
                />
              </>
            )}

            {step === "choose" && (
              <div className="space-y-4">
                {error && <StatusMessage kind="error">{error}</StatusMessage>}
                <p className="caption text-muted-foreground">Choose how you&apos;ll confirm future sign-ins.</p>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleChoose("totp")}
                  className="block w-full border border-border p-4 text-left transition-colors hover:border-foreground disabled:opacity-50"
                >
                  <span className="block text-foreground">Authenticator app</span>
                  <span className="mt-1 block caption text-muted-foreground">
                    Recommended. Codes from Google/Microsoft Authenticator, Authy, 1Password…
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleChoose("email")}
                  className="block w-full border border-border p-4 text-left transition-colors hover:border-foreground disabled:opacity-50"
                >
                  <span className="block text-foreground">Email codes</span>
                  <span className="mt-1 block caption text-muted-foreground">
                    A one-time code is emailed to {challenge?.maskedEmail ?? "you"} at each sign-in.
                  </span>
                </button>
              </div>
            )}

            {step === "totp-setup" && provisioning && (
              <TotpSetup provisioning={provisioning} busy={isLoading} error={error} onSubmit={handleTotpConfirm} />
            )}

            {step === "recovery-codes" && recoveryCodes && (
              <RecoveryCodesPanel
                codes={recoveryCodes}
                doneLabel="Continue to dashboard"
                onDone={() => {
                  setRecoveryCodes(null);
                  void finish();
                }}
              />
            )}

            {step === "finishing" && (
              <StatusMessage kind="loading">Signing you in…</StatusMessage>
            )}

            {step !== "finishing" && step !== "recovery-codes" && (
              <button
                type="button"
                onClick={() => restart("")}
                className="block w-full min-h-11 text-center micro-cap text-muted-foreground transition-colors hover:text-foreground"
              >
                Start over
              </button>
            )}
          </div>
        )}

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
