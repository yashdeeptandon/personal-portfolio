"use client";

import { useState } from "react";
import { Copy, Check } from "lucide-react";
import OtpInput from "@/components/ui/OtpInput";
import StatusMessage from "@/components/ui/StatusMessage";
import { buttonVariants } from "@/components/ui/button";

export interface TotpProvisioningView {
  qrDataUrl: string;
  manualKey: string;
  otpauthUri: string;
}

/**
 * Authenticator-app setup: QR code, manual key fallback, then a code from the
 * app to prove it works. The secret only lives in this component's props for
 * the duration of setup; the parent drops it afterwards.
 */
export default function TotpSetup({
  provisioning,
  busy,
  error,
  onSubmit,
}: {
  provisioning: TotpProvisioningView;
  busy: boolean;
  error: string;
  onSubmit: (code: string) => void;
}) {
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);

  const copyKey = async () => {
    try {
      await navigator.clipboard.writeText(provisioning.manualKey.replace(/\s/g, ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.length === 6) onSubmit(code);
      }}
    >
      <ol className="list-decimal space-y-2 pl-5 caption text-muted-foreground">
        <li>Open your authenticator app (Google Authenticator, Microsoft Authenticator, Authy, 1Password…).</li>
        <li>Scan the QR code, or enter the setup key manually.</li>
        <li>Enter the 6-digit code the app shows.</li>
      </ol>

      <div className="flex justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- data: URL generated server-side */}
        <img
          src={provisioning.qrDataUrl}
          alt="QR code for authenticator app setup"
          width={200}
          height={200}
          className="border border-border bg-white p-2"
        />
      </div>

      <div className="space-y-2">
        <p className="micro-cap text-muted-foreground">Setup key</p>
        <div className="flex items-stretch gap-2">
          <code className="flex-1 break-all border border-border px-3 py-2 font-mono text-sm text-foreground select-all">
            {provisioning.manualKey}
          </code>
          <button
            type="button"
            onClick={copyKey}
            aria-label={copied ? "Setup key copied" : "Copy setup key"}
            className={buttonVariants({ variant: "hairline", size: "icon-lg", className: "h-auto" })}
          >
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          </button>
        </div>
        <p className="caption text-ink-mute">Time-based, 6 digits, 30 seconds.</p>
      </div>

      {error && <StatusMessage kind="error">{error}</StatusMessage>}

      <OtpInput
        value={code}
        onChange={setCode}
        onComplete={(v) => onSubmit(v)}
        disabled={busy}
        invalid={!!error}
        autoFocus={false}
        label="6-digit code from your authenticator app"
      />

      <button
        type="submit"
        disabled={busy || code.length !== 6}
        aria-busy={busy}
        className={buttonVariants({ variant: "solid", size: "cta", className: "w-full" })}
      >
        {busy ? "Verifying…" : "Verify and turn on"}
      </button>
    </form>
  );
}
