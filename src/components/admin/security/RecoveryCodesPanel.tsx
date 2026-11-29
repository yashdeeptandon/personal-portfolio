"use client";

import { useState } from "react";
import { Copy, Download, Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import StatusMessage from "@/components/ui/StatusMessage";

/**
 * One-time display of freshly generated recovery codes. The codes exist only
 * in this component's props; they are never written to storage and the
 * server can't show them again.
 */
export default function RecoveryCodesPanel({
  codes,
  onDone,
  doneLabel = "I've saved my codes",
}: {
  codes: string[];
  onDone: () => void;
  doneLabel?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const text = codes.join("\n");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked; user can still download or write them down */
    }
  };

  const download = () => {
    const blob = new Blob(
      [`Admin recovery codes — each works once.\nGenerated ${new Date().toISOString()}\n\n${text}\n`],
      { type: "text/plain" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "admin-recovery-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <StatusMessage kind="info">
        Save these recovery codes somewhere safe (a password manager is ideal). Each code works once
        and lets you sign in if you lose access to your second factor. They won&apos;t be shown again.
      </StatusMessage>

      <ol className="grid grid-cols-2 gap-2 border border-border p-4 font-mono text-sm text-foreground" aria-label="Recovery codes">
        {codes.map((c) => (
          <li key={c} className="select-all tracking-wider">
            {c}
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={copy} className={buttonVariants({ variant: "hairline" })}>
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied ? "Copied" : "Copy"}
        </button>
        <button type="button" onClick={download} className={buttonVariants({ variant: "hairline" })}>
          <Download aria-hidden />
          Download .txt
        </button>
      </div>

      <label className="flex items-start gap-3 caption text-muted-foreground">
        <input
          type="checkbox"
          checked={acknowledged}
          onChange={(e) => setAcknowledged(e.target.checked)}
          className="mt-1 size-4 accent-foreground"
        />
        I have stored these codes securely.
      </label>

      <button
        type="button"
        disabled={!acknowledged}
        onClick={onDone}
        className={buttonVariants({ variant: "solid", size: "cta", className: "w-full" })}
      >
        {doneLabel}
      </button>
    </div>
  );
}
