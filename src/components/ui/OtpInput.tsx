"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * 6-digit one-time code input.
 *
 * One real <input> (not six): native paste, `autocomplete="one-time-code"`
 * autofill, undo, and screen readers all work as for a normal field. The
 * visible slots are a presentation layer over it. Caret position is
 * mirrored so arrow keys / Backspace behave as expected.
 *
 * `onComplete` fires once per distinct full value (not again after an error
 * until the user edits the code).
 */

export interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  length?: number;
  disabled?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
  label: string;
  describedBy?: string;
}

export default function OtpInput({
  value,
  onChange,
  onComplete,
  length = 6,
  disabled,
  invalid,
  autoFocus = true,
  label,
  describedBy,
}: OtpInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const lastCompleted = useRef<string | null>(null);
  const [focused, setFocused] = useState(false);
  const id = useId();

  useEffect(() => {
    if (autoFocus && !disabled) inputRef.current?.focus();
  }, [autoFocus, disabled]);

  useEffect(() => {
    if (value.length < length) lastCompleted.current = null;
    if (value.length === length && lastCompleted.current !== value && !disabled) {
      lastCompleted.current = value;
      onComplete?.(value);
    }
  }, [value, length, onComplete, disabled]);

  const handleChange = (raw: string) => {
    onChange(raw.replace(/\D/g, "").slice(0, length));
  };

  const caret = Math.min(value.length, length - 1);

  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d*"
        maxLength={length}
        value={value}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(e) => handleChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="absolute inset-0 z-10 h-full w-full cursor-text bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent disabled:cursor-not-allowed"
        spellCheck={false}
      />
      <div aria-hidden className="grid gap-2" style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}>
        {Array.from({ length }, (_, i) => {
          const char = value[i] ?? "";
          const active = focused && !disabled && i === caret;
          return (
            <div
              key={i}
              className={cn(
                "flex h-14 items-center justify-center border bg-transparent font-mono text-2xl text-foreground transition-colors",
                invalid ? "border-destructive" : active ? "border-foreground" : "border-border",
                disabled && "opacity-50"
              )}
            >
              {char}
              {active && !char && <span className="h-6 w-px animate-blink bg-foreground" />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
