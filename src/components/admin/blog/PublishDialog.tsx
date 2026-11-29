"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Check, Send, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { formatDateTime } from "@/lib/blog/format";

export type PublishMode = "now" | "schedule";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  blockers: string[];
  subscriberCount: number | null;
  alreadyNotified: boolean;
  isScheduled: boolean;
  initialScheduledFor?: string;
  busy: boolean;
  onConfirm: (opts: { mode: PublishMode; scheduledFor?: string; notify: boolean }) => Promise<void>;
}

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function PublishDialog({ open, onOpenChange, blockers, subscriberCount, alreadyNotified, isScheduled, initialScheduledFor, busy, onConfirm }: Props) {
  const [mode, setMode] = useState<PublishMode>(isScheduled ? "schedule" : "now");
  const [when, setWhen] = useState(() => toLocalInput(initialScheduledFor ? new Date(initialScheduledFor) : new Date(Date.now() + 3_600_000)));
  const [notify, setNotify] = useState(false);
  const [serverBlockers, setServerBlockers] = useState<string[]>([]);

  useEffect(() => {
    if (open) {
      setMode(isScheduled ? "schedule" : "now");
      setWhen(toLocalInput(initialScheduledFor ? new Date(initialScheduledFor) : new Date(Date.now() + 3_600_000)));
      setServerBlockers([]);
    }
  }, [open, isScheduled, initialScheduledFor]);

  const allBlockers = useMemo(() => [...new Set([...blockers, ...serverBlockers])], [blockers, serverBlockers]);
  const scheduleInvalid = mode === "schedule" && new Date(when).getTime() <= Date.now();
  const canNotify = !alreadyNotified && (subscriberCount ?? 0) > 0;

  const confirm = async () => {
    try {
      await onConfirm({ mode, scheduledFor: mode === "schedule" ? new Date(when).toISOString() : undefined, notify: canNotify && notify });
    } catch (e) {
      const data = (e as { data?: { blockers?: string[] } }).data;
      if (data?.blockers?.length) setServerBlockers(data.blockers);
      else throw e;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="display-sm">{isScheduled ? "Reschedule" : "Publish"}</DialogTitle>
          <DialogDescription>Make this article public on your journal.</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Readiness */}
          <div className="border border-border">
            <p className="border-b border-border px-4 py-2.5 micro-cap text-muted-foreground">Readiness</p>
            {allBlockers.length === 0 ? (
              <p className="flex items-center gap-2 px-4 py-3 text-sm text-foreground">
                <Check className="size-4" aria-hidden /> Everything needed to publish is in place.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {allBlockers.map((b) => (
                  <li key={b} className="flex items-center gap-2 px-4 py-2.5 text-sm text-foreground">
                    <X className="size-4 shrink-0" aria-hidden /> {b}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* When */}
          <div className="grid grid-cols-2 gap-px bg-border">
            {(["now", "schedule"] as PublishMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={`flex items-center justify-center gap-2 bg-background px-3 py-3 micro-cap transition-colors ${mode === m ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}
              >
                {m === "now" ? <Send className="size-3.5" aria-hidden /> : <CalendarClock className="size-3.5" aria-hidden />}
                {m === "now" ? "Publish now" : "Schedule"}
              </button>
            ))}
          </div>
          {mode === "schedule" && (
            <div className="space-y-2">
              <label htmlFor="schedule-when" className="micro-cap text-muted-foreground">
                Go live at (your local time)
              </label>
              <input
                id="schedule-when"
                type="datetime-local"
                value={when}
                min={toLocalInput(new Date())}
                onChange={(e) => setWhen(e.target.value)}
                className="h-11 w-full border border-input bg-transparent px-3 text-sm text-foreground focus:border-foreground focus:outline-none"
              />
              <p className="caption text-ink-mute">
                {scheduleInvalid ? "Pick a time in the future." : `Publishes ${formatDateTime(new Date(when))}. Checked every minute.`}
              </p>
            </div>
          )}

          {/* Notify */}
          <label className={`flex items-center justify-between gap-4 border border-border p-4 ${canNotify ? "" : "opacity-60"}`}>
            <span>
              <span className="block text-sm text-foreground">Email subscribers</span>
              <span className="block caption text-ink-mute">
                {alreadyNotified
                  ? "Subscribers were already notified about this post."
                  : subscriberCount === null
                    ? "Checking subscriber list…"
                    : subscriberCount === 0
                      ? "No active blog subscribers yet."
                      : `Sends the new-post email to ${subscriberCount} subscriber${subscriberCount === 1 ? "" : "s"} when it goes live.`}
              </span>
            </span>
            <Switch checked={canNotify && notify} onCheckedChange={(v) => setNotify(Boolean(v))} disabled={!canNotify} />
          </label>
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="hairline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button type="button" variant="solid" onClick={confirm} disabled={busy || allBlockers.length > 0 || scheduleInvalid}>
            {busy ? "Working…" : mode === "now" ? "Publish now" : isScheduled ? "Reschedule" : "Schedule"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
