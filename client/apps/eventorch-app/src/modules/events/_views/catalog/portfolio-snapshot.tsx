"use client";

import { DonutChart } from "@eventorch/ui/lib/donut-chart";
import type { EventApiListItem, EventStatus } from "../../types/orchestration";

interface PortfolioSnapshotProps {
  readonly items: readonly EventApiListItem[];
}

const STAGE_ORDER: readonly EventStatus[] = [
  "PLANNING",
  "COORDINATION",
  "EXECUTION",
  "COMPLETED",
];

const stageLabel: Record<EventStatus, string> = {
  PLANNING: "Planning",
  COORDINATION: "Coordination",
  EXECUTION: "Execution",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const stageColor: Record<EventStatus, string> = {
  PLANNING: "var(--primary)",
  COORDINATION: "var(--info)",
  EXECUTION: "var(--ok)",
  COMPLETED: "var(--ink-5)",
  CANCELLED: "var(--ink-6)",
};

const legendDotColor: Record<EventStatus, string> = {
  PLANNING: "bg-primary",
  COORDINATION: "bg-info",
  EXECUTION: "bg-ok",
  COMPLETED: "bg-ink-5",
  CANCELLED: "bg-ink-6",
};

export function PortfolioSnapshot({ items }: PortfolioSnapshotProps) {
  const counts = STAGE_ORDER.map((status) => ({
    status,
    label: stageLabel[status],
    value: items.filter((item) => item.status === status).length,
  }));
  const total = items.length;

  if (total === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-10 rounded-lg border border-rule bg-eo-card p-7">
      <DonutChart
        center={
          <div>
            <div className="text-2xl font-semibold leading-none text-ink">
              {total}
            </div>
            <div className="mt-1 text-xs uppercase tracking-wide text-ink-4">
              events
            </div>
          </div>
        }
        segments={counts.map((entry) => ({
          key: entry.status,
          value: entry.value,
          color: stageColor[entry.status],
        }))}
        size={128}
      />
      <div className="grid grid-cols-2 gap-x-7 gap-y-2">
        {counts.map((entry) => (
          <div
            className="flex items-center gap-2 text-sm text-ink"
            key={entry.status}
          >
            <span
              className={`size-2.5 shrink-0 rounded-full ${legendDotColor[entry.status]}`}
            />
            {entry.label} ({entry.value})
          </div>
        ))}
      </div>
    </div>
  );
}
