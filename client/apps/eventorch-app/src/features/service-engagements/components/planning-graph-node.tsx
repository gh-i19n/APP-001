"use client";

import { Icon } from "@eventorch/icons";
import { cn } from "@eventorch/ui/lib/utils";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";

import { humanize } from "@/features/event-workspace/utilities/humanize";
import type { ServiceRequirementStatus } from "@eventorch/api/contracts/corporate-planning";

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
  React.ComponentProps<typeof StatusPill>["variant"]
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
  React.ComponentProps<typeof StatusPill>["variant"]
> = {
  CRITICAL: "danger",
  HIGH: "danger",
  MEDIUM: "warning",
  LOW: "info",
};

function focusClass(focus: GraphNodeFocus) {
  if (focus === "selected") return "border-primary ring-1 ring-primary/40";
  if (focus === "related") return "border-primary/60";
  if (focus === "dimmed") return "border-border opacity-40";
  return "border-border";
}

export function PlanningGraphNodeComponent({
  data,
}: NodeProps<PlanningGraphNode>) {
  const percent = Math.max(0, Math.min(100, data.progressPercent ?? 0));
  const isVertical = data.orientation === "TB";
  return (
    <div
      className={cn(
        "w-64 rounded-md border bg-surface px-3 py-2.5 text-foreground transition-[opacity,border-color,box-shadow]",
        focusClass(data.focus),
      )}
    >
      <Handle
        className="!size-2 !border-surface !bg-primary"
        position={isVertical ? Position.Top : Position.Left}
        type="target"
      />

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {data.serviceCode ? (
            <div className="font-mono text-xs tracking-wider text-foreground-muted lowercase">
              {data.serviceCode}
            </div>
          ) : null}
          <p className="line-clamp-2 text-xs font-semibold leading-snug text-foreground">
            {data.label}
          </p>
        </div>
        <StatusPill
          className="shrink-0 px-1.5 py-0 text-xs lowercase tracking-wide"
          variant={statusVariant[data.status]}
        >
          {humanize(data.status)}
        </StatusPill>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-foreground-muted">
        <span className="inline-flex items-center gap-1">
          <Icon name="Briefcase" size={11} />
          {data.providerName ?? "No provider"}
        </span>
        <span aria-hidden className="text-border-strong">
          ·
        </span>
        <span className="inline-flex items-center gap-1">
          <Icon name="User" size={11} />
          {data.ownerName ?? "Unassigned"}
        </span>
      </div>

      {(data.missingFieldCount > 0 || data.riskCount > 0 || data.blocked) && (
        <div className="mt-2 flex flex-wrap gap-1">
          {data.blocked && (
            <StatusPill
              className="px-2 py-0.5 text-xs"
              title={data.blockedReason ?? undefined}
              variant="warningOutline"
            >
              <Icon name="Warning2" size={10} />
              Blocked
            </StatusPill>
          )}
          {data.missingFieldCount > 0 && (
            <StatusPill className="px-2 py-0.5 text-xs" variant="warningOutline">
              <Icon name="Warning2" size={10} />
              {data.missingFieldCount} missing
            </StatusPill>
          )}
          {data.riskCount > 0 && data.worstRiskImpact && (
            <StatusPill
              className="px-2 py-0.5 text-xs"
              variant={riskVariant[data.worstRiskImpact]}
            >
              <Icon name="Danger" size={10} />
              {data.riskCount} risk{data.riskCount === 1 ? "" : "s"}
            </StatusPill>
          )}
        </div>
      )}

      <div className="mt-2.5 flex justify-end">
        <span className="font-mono text-xs tabular-nums text-foreground-muted">
          {percent}%
        </span>
      </div>

      <Handle
        className="!size-2 !border-surface !bg-primary"
        position={isVertical ? Position.Bottom : Position.Right}
        type="source"
      />
    </div>
  );
}
