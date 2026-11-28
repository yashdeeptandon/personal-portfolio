"use client";

import { Segmented } from "@/components/ui/chart-kit";

interface Option<T extends string | number> {
  label: string;
  value: T;
}

/** Hairline segmented toggle; accepts string or numeric option values. */
export default function SourceToggle<T extends string | number>({
  value,
  options,
  onChange,
  ariaLabel = "Source",
}: {
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div className="max-w-full overflow-x-auto">
      <Segmented
        ariaLabel={ariaLabel}
        options={options.map((o) => ({ label: o.label, value: String(o.value) }))}
        value={String(value)}
        onChange={(v) => {
          const match = options.find((o) => String(o.value) === v);
          if (match) onChange(match.value);
        }}
      />
    </div>
  );
}
