"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import OtpInput from "@/components/ui/OtpInput";
import StatusMessage from "@/components/ui/StatusMessage";
import { buttonVariants } from "@/components/ui/button";
import { formatCountdown } from "@/lib/auth/mfa/client";
import { useCountdown } from "./useCountdown";

export type FactorType = "otp" | "totp" | "recovery";

/**
 * Second-factor entry used by sign-in and step-up re-authentication:
 * 6-digit email/authenticator code with countdown + resend, or a recovery code.
 */
export default function SecondFactorForm({
  method,
  maskedEmail,
  otpExpiresAt,
  resendAvailableAt,
  busy,
  error,
  allowRecovery = true,
  onSubmit,
  onResend,
  submitLabel = "Verify",
}: {
  method: "email" | "totp";
  maskedEmail?: string;
  otpExpiresAt?: string | null;
  resendAvailableAt?: string | null;
  busy: boolean;
  error: string;
  allowRecovery?: boolean;
  onSubmit: (type: FactorType, code: string) => void;
  onResend?: () => void;
  submitLabel?: string;
}) {
  const [mode, setMode] = useState<"code" | "recovery">("code");
  const [code, setCode] = useState("");
  const [recovery, setRecovery] = useState("");
  const expiresIn = useCountdown(otpExpiresAt);
  const resendIn = useCountdown(resendAvailableAt);

  // Clear the field after a failed attempt so auto-submit can fire again.
  useEffect(() => {
    if (error) setCode("");
  }, [error]);

  const codeType: FactorType = method === "email" ? "otp" : "totp";
  const submitCode = (v: string) => {
    if (!busy && v.length === 6) onSubmit(codeType, v);
  };

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (mode === "code") submitCode(code);
        else if (recovery.trim()) onSubmit("recovery", recovery.trim());
      }}
      noValidate
    >
      <p id="mfa-instructions" className="caption text-muted-foreground">
        {mode === "recovery"
          ? "Enter one of your unused recovery codes. Each code works once."
          : method === "email"
            ? `Enter the 6-digit code we sent to ${maskedEmail ?? "your email"}.`
            : "Open your authenticator app and enter the 6-digit code for this site."}
      </p>

      {error && <StatusMessage kind="error">{error}</StatusMessage>}

      {mode === "code" ? (
        <>
          <OtpInput
            value={code}
            onChange={setCode}
            onComplete={submitCode}
            disabled={busy}
            invalid={!!error}
            label={method === "email" ? "Email verification code" : "Authenticator code"}
            describedBy="mfa-instructions"
          />
          {method === "email" && (
            <div className="flex items-center justify-between gap-4 caption text-muted-foreground">
              <span aria-live="polite">
                {otpExpiresAt ? (expiresIn > 0 ? `Code expires in ${formatCountdown(expiresIn)}` : "Code expired — request a new one.") : " "}
              </span>
              {onResend && (
                <button
                  type="button"
                  onClick={onResend}
                  disabled={busy || resendIn > 0}
                  className="min-h-11 underline-offset-4 hover:underline disabled:no-underline disabled:opacity-50"
                >
                  {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}
                </button>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-2">
          <label htmlFor="recovery-code" className="block micro-cap text-muted-foreground">
            Recovery code
          </label>
          <input
            id="recovery-code"
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            value={recovery}
            onChange={(e) => setRecovery(e.target.value.slice(0, 16))}
            placeholder="XXXXX-XXXXX"
            aria-invalid={!!error || undefined}
            aria-describedby="mfa-instructions"
            autoFocus
            className="min-h-11 w-full border border-border bg-transparent px-4 py-3 font-mono text-base tracking-wider text-foreground placeholder:text-ink-mute hover:border-muted-foreground focus-visible:border-foreground focus-visible:outline-none"
          />
        </div>
      )}

      <button
        type="submit"
        disabled={busy || (mode === "code" ? code.length !== 6 : !recovery.trim())}
        aria-busy={busy}
        className={buttonVariants({ variant: "solid", size: "cta", className: "w-full" })}
      >
        {busy && <Loader2 className="animate-spin" aria-hidden />}
        {busy ? "Verifying…" : submitLabel}
      </button>

      {allowRecovery && (
        <button
          type="button"
          onClick={() => setMode(mode === "code" ? "recovery" : "code")}
          className="block w-full min-h-11 text-center micro-cap text-muted-foreground transition-colors hover:text-foreground"
        >
          {mode === "code" ? "Use a recovery code instead" : `Use ${method === "email" ? "email code" : "authenticator code"} instead`}
        </button>
      )}
    </form>
  );
}
