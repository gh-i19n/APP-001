"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";

import type { ServiceRequirementStatus } from "../../types/corporate-planning";
import { humanize } from "../../lib/humanize";

export type GraphNodeFocus = "default" | "selected" | "related" | "dimmed";

export interface PlanningGraphNodeData extends Record<string, unknown> {
  readonly serviceCode: string | null;
  readonly label: string;
  readonly status: ServiceRequirementStatus;
  readonly providerName: string | null;
  readonly ownerName: string | null;
  readonly missingFieldCount: number;
  readonly riskCount: number;
  readonly worstRiskImpact: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | null;
  readonly progressPercent: number | null;
  readonly focus: GraphNodeFocus;
  readonly orientation: "LR" | "TB";
  /** Set when the Blockers overlay is active and this service is not yet ready. */
  readonly blocked: boolean;
  /** Human-readable list of why the service is blocked (for the badge tooltip). */
  readonly blockedReason: string | null;
}

export type PlanningGraphNode = Node<PlanningGraphNodeData, "service">;

const statusVariant: Record<
  ServiceRequirementStatus,
  React.ComponentProps<typeof Badge>["variant"]
> = {
  CONFIRMED: "success",
  READY_FOR_COORDINATION: "success",
  VALIDATED: "info",
  SCOPED: "info",
  NEEDS_REVIEW: "warning",
  REQUIRED: "outline",
  OPTIONAL: "outline",
  IDENTIFIED: "outline",
  MISSING: "danger",
  NOT_APPLICABLE: "secondary",
};

const riskVariant: Record<
  NonNullable<PlanningGraphNodeData["worstRiskImpact"]>,
  React.ComponentProps<typeof Badge>["variant"]
> = {
  CRITICAL: "danger",
  HIGH: "danger",
  MEDIUM: "warning",
  LOW: "info",
};

function focusClass(focus: GraphNodeFocus) {
  if (focus === "selected") return "border-accent ring-1 ring-accent/40 shadow-sm";
  if (focus === "related") return "border-accent/60";
  if (focus === "dimmed") return "border-rule opacity-40";
  return "border-rule";
}

function progressBarClass(percent: number) {
  if (percent >= 75) return "bg-ok";
  if (percent >= 40) return "bg-accent";
  return "bg-warn";
}

export function PlanningGraphNodeComponent({ data }: NodeProps<PlanningGraphNode>) {
  const percent = Math.max(0, Math.min(100, data.progressPercent ?? 0));
  const isVertical = data.orientation === "TB";
  return (
    <div
      className={cn(
        "w-64 rounded-md border bg-eo-card px-3 py-2.5 text-ink transition-[opacity,border-color,box-shadow]",
        focusClass(data.focus),
      )}
    >
      <Handle
        className="!size-2 !border-paper !bg-accent"
        position={isVertical ? Position.Top : Position.Left}
        type="target"
      />

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {data.serviceCode ? (
            <div className="font-mono text-[10.5px] tracking-[0.08em] text-ink-5 lowercase">
              {data.serviceCode}
            </div>
          ) : null}
          <p className="line-clamp-2 text-[13px] font-semibold leading-snug text-ink">
            {data.label}
          </p>
        </div>
        <Badge
          className="shrink-0 px-2 py-0.5 text-[0.65rem] uppercase tracking-wide"
          variant={statusVariant[data.status]}
        >
          {humanize(data.status)}
        </Badge>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px] text-ink-4">
        <span className="inline-flex items-center gap-1">
          <Icon name="Briefcase" size={11} />
          {data.providerName ?? "No provider"}
        </span>
        <span aria-hidden className="text-rule-2">·</span>
        <span className="inline-flex items-center gap-1">
          <Icon name="User" size={11} />
          {data.ownerName ?? "Unassigned"}
        </span>
      </div>

      {(data.missingFieldCount > 0 || data.riskCount > 0 || data.blocked) && (
        <div className="mt-2 flex flex-wrap gap-1">
          {data.blocked && (
            <Badge
              className="px-2 py-0.5 text-[0.65rem]"
              title={data.blockedReason ?? undefined}
              variant="warningOutline"
            >
              <Icon name="AlertCircle" size={10} />
              Blocked
            </Badge>
          )}
          {data.missingFieldCount > 0 && (
            <Badge className="px-2 py-0.5 text-[0.65rem]" variant="warningOutline">
              <Icon name="AlertCircle" size={10} />
              {data.missingFieldCount} missing
            </Badge>
          )}
          {data.riskCount > 0 && data.worstRiskImpact && (
            <Badge
              className="px-2 py-0.5 text-[0.65rem]"
              variant={riskVariant[data.worstRiskImpact]}
            >
              <Icon name="AlertTriangle" size={10} />
              {data.riskCount} risk{data.riskCount === 1 ? "" : "s"}
            </Badge>
          )}
        </div>
      )}

      <div className="mt-2.5 flex items-center gap-2">
        <div className="h-1 flex-1 rounded-full bg-rule overflow-hidden">
          <span
            className={cn("block h-full rounded-full", progressBarClass(percent))}
            style={{ width: `${percent}%` }}
          />
        </div>
        <span className="font-mono text-[10.5px] tabular-nums text-ink-4">
          {percent}%
        </span>
      </div>

      <Handle
        className="!size-2 !border-paper !bg-accent"
        position={isVertical ? Position.Bottom : Position.Right}
        type="source"
      />
    </div>
  );
}
