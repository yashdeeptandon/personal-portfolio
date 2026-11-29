"use client";

import { useCallback, useEffect, useState } from "react";
import { signIn, signOut } from "next-auth/react";
import { ShieldCheck, Smartphone, Mail, KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { buttonVariants } from "@/components/ui/button";
import StatusMessage from "@/components/ui/StatusMessage";
import Badge from "@/components/ui/Badge";
import { errorMessage, mfaPost, type MfaApiResult } from "@/lib/auth/mfa/client";
import SecondFactorForm, { type FactorType } from "./SecondFactorForm";
import TotpSetup, { type TotpProvisioningView } from "./TotpSetup";
import RecoveryCodesPanel from "./RecoveryCodesPanel";

interface Status {
  enabled: boolean;
  method: "email" | "totp" | null;
  enabledAt: string | null;
  methodChangedAt: string | null;
  recoveryCodesRemaining: number;
  recoveryCodesGeneratedAt: string | null;
  disableAllowed: boolean;
}

type Action = "use-totp" | "use-email" | "regenerate" | "disable";
type Phase = "password" | "factor" | "totp-setup" | "email-verify" | "codes" | "working";

interface StepUpInfo {
  step: "verify" | "complete";
  method: "email" | "totp" | null;
  maskedEmail?: string;
  otpExpiresAt?: string | null;
  resendAvailableAt?: string | null;
}

const ACTION_COPY: Record<Action, { title: string; description: string }> = {
  "use-totp": {
    title: "Set up authenticator app",
    description:
      "Confirm it's you, then scan a new QR code. Your current method keeps working until the new app is verified. Other signed-in devices will be signed out.",
  },
  "use-email": {
    title: "Switch to email codes",
    description:
      "Confirm it's you, then enter a code sent to your email. Your authenticator app will stop working for this account. Other signed-in devices will be signed out.",
  },
  regenerate: {
    title: "Regenerate recovery codes",
    description: "All of your existing recovery codes will stop working immediately and a new set will be shown once.",
  },
  disable: {
    title: "Reset two-factor authentication",
    description:
      "Removes your second factor and recovery codes and signs you out everywhere. Two-factor is mandatory, so you'll set it up again at your next sign-in.",
  },
};

const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : "—");

export default function TwoFactorSettings() {
  const [status, setStatus] = useState<Status | null>(null);
  const [loadError, setLoadError] = useState("");
  const [action, setAction] = useState<Action | null>(null);
  const [phase, setPhase] = useState<Phase>("password");
  const [password, setPassword] = useState("");
  const [stepUp, setStepUp] = useState<StepUpInfo | null>(null);
  const [enrollEmail, setEnrollEmail] = useState<StepUpInfo | null>(null);
  const [provisioning, setProvisioning] = useState<TotpProvisioningView | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/security/2fa", { cache: "no-store", credentials: "same-origin" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message);
      setStatus(json.data);
      setLoadError("");
    } catch {
      setLoadError("Couldn't load two-factor status.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Close and wipe everything sensitive held in state (secret, codes, password). */
  const close = () => {
    setAction(null);
    setPhase("password");
    setPassword("");
    setStepUp(null);
    setEnrollEmail(null);
    setProvisioning(null);
    setCodes(null);
    setError("");
    setBusy(false);
  };

  const open = (a: Action) => {
    close();
    setAction(a);
  };

  const fail = (r: MfaApiResult<object>) => {
    const d = r.data as { restart?: boolean; stepUpRequired?: boolean };
    if (d.restart || d.stepUpRequired) {
      setPhase("password");
      setStepUp(null);
    }
    setError(errorMessage(r));
  };

  /** After a method change the server revoked every session; refresh this browser's. */
  const reissueSession = async () => {
    const result = await signIn("credentials", { redirect: false });
    if (!result || result.error) {
      toast.error("Security settings changed. Please sign in again.");
      await signOut({ callbackUrl: "/admin/login" });
      return false;
    }
    return true;
  };

  /** Runs the requested action once step-up is verified. */
  const perform = async () => {
    if (!action) return;
    setPhase("working");
    setError("");

    if (action === "regenerate") {
      const r = await mfaPost<{ recoveryCodes: string[] }>("/api/admin/security/2fa/recovery-codes");
      if (!r.ok) return fail(r);
      setCodes(r.data.recoveryCodes);
      setPhase("codes");
      void load();
      return;
    }

    if (action === "disable") {
      const r = await mfaPost("/api/admin/security/2fa/disable");
      if (!r.ok) return fail(r);
      await signOut({ callbackUrl: "/admin/login" });
      return;
    }

    const method = action === "use-totp" ? "totp" : "email";
    const r = await mfaPost<StepUpInfo & TotpProvisioningView>("/api/admin/security/2fa/enroll", { method });
    if (!r.ok) return fail(r);
    if (method === "totp") {
      setProvisioning({ qrDataUrl: r.data.qrDataUrl, manualKey: r.data.manualKey, otpauthUri: r.data.otpauthUri });
      setPhase("totp-setup");
    } else {
      setEnrollEmail(r.data);
      setPhase("email-verify");
    }
  };

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const r = await mfaPost<StepUpInfo>("/api/admin/security/2fa/step-up", { password });
    setBusy(false);
    setPassword("");
    if (!r.ok) return fail(r);
    if (r.data.step === "complete") return perform();
    setStepUp(r.data);
    setPhase("factor");
  };

  const submitStepUpFactor = async (type: FactorType, code: string) => {
    setBusy(true);
    setError("");
    const r = await mfaPost("/api/admin/security/2fa/step-up/verify", { type, code });
    setBusy(false);
    if (!r.ok) return fail(r);
    await perform();
  };

  const confirmEnroll = async (code: string) => {
    setBusy(true);
    setError("");
    const r = await mfaPost<{ recoveryCodes: string[] | null }>("/api/admin/security/2fa/enroll/verify", { code });
    setBusy(false);
    if (!r.ok) {
      const d = r.data as { restart?: boolean };
      if (d.restart) {
        setPhase("password");
        setProvisioning(null);
        setEnrollEmail(null);
      }
      return setError(errorMessage(r));
    }
    setProvisioning(null);
    if (!(await reissueSession())) return;
    toast.success(action === "use-totp" ? "Authenticator app is now your second factor." : "Email codes are now your second factor.");
    void load();
    if (r.data.recoveryCodes?.length) {
      setCodes(r.data.recoveryCodes);
      setPhase("codes");
    } else {
      close();
    }
  };

  const resend = async (url: string, set: (fn: (s: StepUpInfo | null) => StepUpInfo | null) => void) => {
    setError("");
    const r = await mfaPost<{ otpExpiresAt: string; resendAvailableAt: string }>(url);
    if (!r.ok) return fail(r);
    set((s) => (s ? { ...s, ...r.data } : s));
    toast.message("A new code is on its way.");
  };

  if (!status) {
    return (
      <div className="border border-border p-6">
        {loadError ? <StatusMessage kind="error">{loadError}</StatusMessage> : <StatusMessage kind="loading">Loading two-factor status…</StatusMessage>}
      </div>
    );
  }

  const MethodIcon = status.method === "totp" ? Smartphone : Mail;

  return (
    <section aria-labelledby="tfa-heading" className="space-y-6 border border-border p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 id="tfa-heading" className="flex items-center gap-2 text-lg text-foreground">
            <ShieldCheck className="size-5" aria-hidden />
            Two-factor authentication
          </h3>
          <p className="mt-1 caption text-muted-foreground">
            Required for the admin panel. Every sign-in needs your password and a second factor.
          </p>
        </div>
        <Badge>{status.enabled ? "On" : "Not set up"}</Badge>
      </header>

      {status.enabled && (
        <dl className="grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="micro-cap text-muted-foreground">Method</dt>
            <dd className="mt-1 flex items-center gap-2 text-foreground">
              <MethodIcon className="size-4" aria-hidden />
              {status.method === "totp" ? "Authenticator app" : "Email codes"}
            </dd>
          </div>
          <div>
            <dt className="micro-cap text-muted-foreground">Recovery codes left</dt>
            <dd className="mt-1 text-foreground">
              {status.recoveryCodesRemaining} / 10
              {status.recoveryCodesRemaining <= 3 && (
                <span className="ml-2 caption text-muted-foreground">— regenerate soon</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="micro-cap text-muted-foreground">Last changed</dt>
            <dd className="mt-1 caption text-foreground">{fmtDate(status.methodChangedAt ?? status.enabledAt)}</dd>
          </div>
        </dl>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => open("use-totp")} className={buttonVariants({ variant: "hairline" })}>
          <Smartphone aria-hidden />
          {status.method === "totp" ? "Reconfigure authenticator" : "Use authenticator app"}
        </button>
        {status.method !== "email" && (
          <button type="button" onClick={() => open("use-email")} className={buttonVariants({ variant: "hairline" })}>
            <Mail aria-hidden />
            Use email codes
          </button>
        )}
        <button type="button" onClick={() => open("regenerate")} className={buttonVariants({ variant: "hairline" })}>
          <KeyRound aria-hidden />
          Regenerate recovery codes
        </button>
        {status.disableAllowed && (
          <button type="button" onClick={() => open("disable")} className={buttonVariants({ variant: "destructive" })}>
            Reset two-factor
          </button>
        )}
      </div>

      <Dialog open={action !== null} onOpenChange={(o) => !o && phase !== "working" && close()}>
        <DialogContent className="sm:max-w-md">
          {action && (
            <>
              <DialogHeader>
                <DialogTitle>{phase === "codes" ? "Your new recovery codes" : ACTION_COPY[action].title}</DialogTitle>
                {phase === "password" && <DialogDescription>{ACTION_COPY[action].description}</DialogDescription>}
              </DialogHeader>

              {phase === "password" && (
                <form onSubmit={submitPassword} className="space-y-4">
                  {error && <StatusMessage kind="error">{error}</StatusMessage>}
                  <div className="space-y-2">
                    <label htmlFor="stepup-password" className="block micro-cap text-muted-foreground">
                      Current password
                    </label>
                    <input
                      id="stepup-password"
                      type="password"
                      autoComplete="current-password"
                      required
                      autoFocus
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="min-h-11 w-full border border-border bg-transparent px-4 py-3 text-base text-foreground focus-visible:border-foreground focus-visible:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy || !password}
                    className={buttonVariants({ variant: action === "disable" ? "destructive" : "solid", size: "cta", className: "w-full" })}
                  >
                    {busy && <Loader2 className="animate-spin" aria-hidden />}
                    Continue
                  </button>
                </form>
              )}

              {phase === "factor" && stepUp?.method && (
                <SecondFactorForm
                  method={stepUp.method}
                  maskedEmail={stepUp.maskedEmail}
                  otpExpiresAt={stepUp.otpExpiresAt}
                  resendAvailableAt={stepUp.resendAvailableAt}
                  busy={busy}
                  error={error}
                  onSubmit={submitStepUpFactor}
                  onResend={stepUp.method === "email" ? () => resend("/api/admin/security/2fa/step-up/resend", setStepUp) : undefined}
                  submitLabel="Confirm"
                />
              )}

              {phase === "totp-setup" && provisioning && (
                <TotpSetup provisioning={provisioning} busy={busy} error={error} onSubmit={confirmEnroll} />
              )}

              {phase === "email-verify" && enrollEmail && (
                <SecondFactorForm
                  method="email"
                  maskedEmail={enrollEmail.maskedEmail}
                  otpExpiresAt={enrollEmail.otpExpiresAt}
                  resendAvailableAt={enrollEmail.resendAvailableAt}
                  busy={busy}
                  error={error}
                  allowRecovery={false}
                  onSubmit={(_t, code) => confirmEnroll(code)}
                  onResend={() => resend("/api/admin/security/2fa/enroll/resend", setEnrollEmail)}
                  submitLabel="Verify and switch"
                />
              )}

              {phase === "codes" && codes && <RecoveryCodesPanel codes={codes} onDone={close} doneLabel="Done" />}

              {phase === "working" && (
                <div className="space-y-4">
                  {error ? (
                    <>
                      <StatusMessage kind="error">{error}</StatusMessage>
                      <button type="button" onClick={close} className={buttonVariants({ variant: "hairline", className: "w-full" })}>
                        Close
                      </button>
                    </>
                  ) : (
                    <StatusMessage kind="loading">Working…</StatusMessage>
                  )}
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
