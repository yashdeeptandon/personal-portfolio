"use client";

import ChartCard from "@/components/ui/ChartCard";

export default function NarrativeSummary({ narrative }: { narrative: string }) {
  return (
    <ChartCard
      index="01"
      title="Engineering Impact"
      subtitle="Auto-generated from the metrics above — no AI usage claimed or implied"
      expandable={false}
    >
      <p className="body-lg max-w-3xl border-l border-foreground pl-5 text-foreground">{narrative}</p>
    </ChartCard>
  );
}
