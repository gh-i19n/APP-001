"use client";


import { cn } from "@eventorch/ui/lib/utils";
import { DonutChart } from "@eventorch/ui/lib/donut-chart";
import type { EventApiListItem } from "../../types/orchestration";
import {
  getEventLifecycleStatus,
  type LifecycleStatus,
} from "./event-list-columns";

interface PortfolioSnapshotProps {
  readonly items: readonly EventApiListItem[];
}

const STAGE_ORDER: readonly LifecycleStatus[] = [
  "CONCEPT",
  "COORDINATION",
  "CONTROL",
  "CULMINATION",
  "CLOSEOUT",
  "CANCELLED",
];

const stageLabel: Record<LifecycleStatus, string> = {
  CONCEPT: "Concept",
  COORDINATION: "Coordination",
  CONTROL: "Control",
  CULMINATION: "Culmination",
  CLOSEOUT: "Closeout",
  CANCELLED: "Cancelled",
};

const stageColor: Record<LifecycleStatus, string> = {
  CONCEPT: "var(--primary)",
  COORDINATION: "var(--primary)",
  CONTROL: "var(--danger)",
  CULMINATION: "var(--primary)",
  CLOSEOUT: "var(--success)",
  CANCELLED: "var(--foreground-muted)",
};

const legendDotColor: Record<LifecycleStatus, string> = {
  CONCEPT: "bg-primary",
  COORDINATION: "bg-primary",
  CONTROL: "bg-danger",
  CULMINATION: "bg-primary",
  CLOSEOUT: "bg-success",
  CANCELLED: "bg-foreground-muted",
};

export function PortfolioSnapshot({ items }: PortfolioSnapshotProps) {
  const counts = STAGE_ORDER.map((status) => ({
    status,
    label: stageLabel[status],
    value: items.filter((item) => getEventLifecycleStatus(item) === status)
      .length,
  }));
  const total = items.length;

  if (total === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-10 rounded-lg border border-border bg-surface p-7">
      <DonutChart
        center={
          <div>
            <div className="text-2xl font-semibold leading-none text-foreground">
              {total}
            </div>
            <div className="mt-1 text-xs text-foreground-muted">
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
            className="flex items-center gap-2 text-sm text-foreground"
            key={entry.status}
          >
            <span
              className={cn("size-2.5 shrink-0 rounded-full", legendDotColor[entry.status])}
            />
            {entry.label} ({entry.value})
          </div>
        ))}
      </div>
    </div>
  );
}
