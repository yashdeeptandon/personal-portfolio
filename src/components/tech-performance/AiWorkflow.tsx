"use client";

import { Sparkles, MessageSquare, Repeat, FileDiff } from "lucide-react";
import ChartCard from "@/components/ui/ChartCard";
import StatCard from "@/components/ui/StatCard";
import ProgressBar from "@/components/ui/ProgressBar";
import DataSourceBadge from "./DataSourceBadge";
import { compactParts, formatCompact } from "./format";
import type { DataSourceInfo, WakaTimeAiData } from "@/types/techPerformance";

/**
 * AI-assisted engineering, framed as part of the workflow (how AI tooling is
 * used), not as a human-vs-AI authorship split. Cost is never shown.
 */
export default function AiWorkflow({
  ai,
  dataSource,
  index,
}: {
  ai: WakaTimeAiData | null | undefined;
  dataSource?: DataSourceInfo | null;
  index?: string;
}) {
  if (!ai || !ai.sessions) return null;

  const lines = compactParts(ai.aiLineChanges);
  const avgPrompts = Math.round((ai.promptEvents / ai.sessions) * 10) / 10;

  const cards = [
    { label: "AI sessions", value: ai.sessions, icon: <Sparkles aria-hidden />, sub: "assisted coding sessions" },
    { label: "Prompt events", value: ai.promptEvents, icon: <MessageSquare aria-hidden />, sub: "prompts sent to agents" },
    {
      label: "Prompts / session",
      value: avgPrompts,
      decimals: 1,
      icon: <Repeat aria-hidden />,
      sub: "average iteration depth",
    },
    {
      label: "AI-assisted changes",
      value: lines.value,
      suffix: lines.suffix,
      decimals: lines.decimals,
      icon: <FileDiff aria-hidden />,
      sub: "lines added or removed",
    },
  ];

  const models = [...ai.models].filter((m) => m.lines > 0).sort((a, b) => b.lines - a.lines);
  const modelTotal = models.reduce((s, m) => s + m.lines, 0);

  return (
    <ChartCard
      index={index}
      title="AI-assisted engineering"
      subtitle="Last 30 days · via WakaTime"
      action={dataSource ? <DataSourceBadge info={dataSource} /> : undefined}
      expandable={false}
      fullWidth
    >
      <div className="hairline-grid grid-cols-2 lg:grid-cols-4 *:border-0 *:transition-colors *:hover:bg-surface">
        {cards.map((c) => (
          <StatCard key={c.label} {...c} />
        ))}
      </div>

      {models.length > 0 && modelTotal > 0 && (
        <div className="mt-6">
          <div className="mb-1 flex items-baseline justify-between gap-3 border-b border-border pb-3">
            <h4 className="micro-cap text-muted-foreground">Models</h4>
            <span className="micro-cap text-ink-mute">Share of AI-assisted lines</span>
          </div>
          <ul aria-label="AI-assisted lines by model">
            {models.map((m) => {
              const share = (m.lines / modelTotal) * 100;
              return (
                <li
                  key={m.name}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-border py-3 transition-colors hover:bg-surface sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_7rem]"
                >
                  <span className="truncate font-mono text-sm text-foreground">{m.name}</span>
                  <span className="col-span-2 row-start-2 sm:col-span-1 sm:col-start-2 sm:row-start-1">
                    <ProgressBar value={share} height={3} ticks />
                  </span>
                  <span className="micro-cap text-right tabular-nums text-muted-foreground sm:col-start-3">
                    {share.toFixed(0)}% · {formatCompact(m.lines)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </ChartCard>
  );
}
