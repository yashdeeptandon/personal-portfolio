"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface UrlDialogState {
  open: boolean;
  title: string;
  description?: string;
  label: string;
  placeholder?: string;
  initial?: string;
  submitLabel?: string;
  /** Optional validator — return an error message to block submit. */
  validate?: (value: string) => string | null;
  onSubmit: (value: string) => void;
  onRemove?: () => void;
}

export const closedUrlDialog: UrlDialogState = { open: false, title: "", label: "", onSubmit: () => {} };

export default function UrlDialog({ state, onClose }: { state: UrlDialogState; onClose: () => void }) {
  const [value, setValue] = useState(state.initial ?? "");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (state.open) {
      setValue(state.initial ?? "");
      setError(null);
    }
  }, [state.open, state.initial]);

  const submit = () => {
    const v = value.trim();
    const err = state.validate ? state.validate(v) : null;
    if (err) {
      setError(err);
      return;
    }
    state.onSubmit(v);
    onClose();
  };

  return (
    <Dialog open={state.open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="space-y-5"
        >
          <DialogHeader>
            <DialogTitle className="display-sm">{state.title}</DialogTitle>
            {state.description && <DialogDescription>{state.description}</DialogDescription>}
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="url-dialog-input" className="micro-cap text-muted-foreground">
              {state.label}
            </Label>
            <Input
              id="url-dialog-input"
              autoFocus
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError(null);
              }}
              placeholder={state.placeholder ?? "https://"}
              aria-invalid={Boolean(error)}
              className="min-h-11"
            />
            {error && (
              <p role="alert" className="micro-cap text-foreground">
                {error}
              </p>
            )}
          </div>
          <DialogFooter className="gap-2">
            {state.onRemove && (
              <Button
                type="button"
                variant="hairline"
                onClick={() => {
                  state.onRemove?.();
                  onClose();
                }}
                className="mr-auto"
              >
                Remove
              </Button>
            )}
            <Button type="button" variant="hairline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="solid">
              {state.submitLabel ?? "Apply"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function isHttpUrl(v: string): string | null {
  if (!v) return "Enter a URL";
  try {
    const u = new URL(v);
    if (!["http:", "https:", "mailto:"].includes(u.protocol)) return "Only http(s) and mailto links are allowed";
    return null;
  } catch {
    return "That doesn't look like a valid URL";
  }
}
