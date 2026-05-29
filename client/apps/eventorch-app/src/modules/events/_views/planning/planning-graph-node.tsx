"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";

import type { ServiceRequirementStatus } from "../../types/corporate-planning";

export type GraphNodeFocus = "default" | "selected" | "related" | "dimmed";

export interface PlanningGraphNodeData extends Record<string, unknown> {
  readonly label: string;
  readonly status: ServiceRequirementStatus;
  readonly providerName: string | null;
  readonly ownerName: string | null;
  readonly missingFieldCount: number;
  readonly riskCount: number;
  readonly worstRiskImpact: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | null;
  readonly focus: GraphNodeFocus;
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

const statusLabel: Record<ServiceRequirementStatus, string> = {
  CONFIRMED: "Confirmed",
  READY_FOR_COORDINATION: "Ready",
  VALIDATED: "Validated",
  SCOPED: "Scoped",
  NEEDS_REVIEW: "Review",
  REQUIRED: "Required",
  OPTIONAL: "Optional",
  IDENTIFIED: "Identified",
  MISSING: "Missing",
  NOT_APPLICABLE: "N/A",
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
  if (focus === "selected") {
    return "border-primary ring-1 ring-primary/40 shadow-sm";
  }
  if (focus === "related") {
    return "border-primary/60";
  }
  if (focus === "dimmed") {
    return "border-border opacity-40";
  }
  return "border-border";
}

export function PlanningGraphNodeComponent({
  data,
}: NodeProps<PlanningGraphNode>) {
  return (
    <div
      className={cn(
        "w-64 rounded-md border bg-card px-3 py-2 text-card-foreground transition-[opacity,border-color,box-shadow]",
        focusClass(data.focus),
      )}
    >
      <Handle
        className="!size-2 !border-background !bg-primary"
        position={Position.Left}
        type="target"
      />

      <div className="flex items-start justify-between gap-2">
        <p className="line-clamp-2 text-sm font-semibold leading-snug">
          {data.label}
        </p>
        <Badge
          className="shrink-0 px-2 py-0.5 text-[0.65rem] uppercase tracking-wide"
          variant={statusVariant[data.status]}
        >
          {statusLabel[data.status]}
        </Badge>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[0.7rem] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Icon name="Briefcase" size={11} />
          {data.providerName ?? "No provider"}
        </span>
        <span aria-hidden className="text-border">·</span>
        <span className="inline-flex items-center gap-1">
          <Icon name="User" size={11} />
          {data.ownerName ?? "Unassigned"}
        </span>
      </div>

      {(data.missingFieldCount > 0 || data.riskCount > 0) && (
        <div className="mt-2 flex flex-wrap gap-1">
          {data.missingFieldCount > 0 && (
            <Badge
              className="px-2 py-0.5 text-[0.65rem]"
              variant="warningOutline"
            >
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

      <Handle
        className="!size-2 !border-background !bg-primary"
        position={Position.Right}
        type="source"
      />
    </div>
  );
}
