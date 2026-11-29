"use client";

import { packageEventCoverageLabel } from "@/features/delivery-packages/utilities/package-schedule-phase";
import { PACKAGE_HEALTH_LABELS } from "@/features/delivery-packages/utilities/planner-language";
import type { DeliveryPackage } from "@eventorch/api/contracts/coordination-commercial";
import { Icon } from "@eventorch/icons";
import { cn } from "@eventorch/ui/lib/utils";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";

export interface PackagePlanningNodeData extends Record<string, unknown> {
  readonly deliveryPackage: DeliveryPackage;
  readonly critical: boolean;
  readonly planningIncomplete: boolean;
  readonly focus: "default" | "selected" | "related" | "dimmed";
  readonly orientation: "LR" | "TB";
}

export type PackagePlanningNode = Node<PackagePlanningNodeData, "package">;

/** Renders one compact package in the same stable visual language as the original dependency graph. */
export function PackagePlanningNodeComponent({
  data,
}: NodeProps<PackagePlanningNode>) {
  const item = data.deliveryPackage;
  const isVertical = data.orientation === "TB";
  return (
    <article
      className={cn(
        "w-64 rounded-md border bg-surface px-3 py-2.5 text-foreground transition-[opacity,border-color,box-shadow]",
        data.critical ? "border-primary/60" : "border-border",
        data.focus === "selected" && "border-primary ring-1 ring-primary/40",
        data.focus === "related" && "border-primary/60",
        data.focus === "dimmed" && "opacity-40",
      )}
    >
      <Handle
        className="!size-2 !border-surface !bg-primary"
        position={isVertical ? Position.Top : Position.Left}
        type="target"
      />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-xs lowercase tracking-wider text-foreground-muted">
            {item.packageCode}
          </p>
          <h3 className="line-clamp-2 text-xs font-semibold leading-snug">
            {item.name}
          </h3>
        </div>
        <StatusPill
          className="h-5 shrink-0 px-1.5 py-0 text-xs"
          variant={
            data.planningIncomplete && item.health === "ON_TRACK"
              ? "warning"
              : item.health === "BLOCKED"
                ? "danger"
                : item.health === "AT_RISK"
                  ? "warning"
                  : "success"
          }
        >
          {data.planningIncomplete && item.health === "ON_TRACK"
            ? item.lifecycleStatus === "READY"
              ? "Review required"
              : "Planning incomplete"
            : PACKAGE_HEALTH_LABELS[item.health]}
        </StatusPill>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-foreground-muted">
        <span className="inline-flex items-center gap-1">
          <Icon name="Briefcase" size={12} />
          {item.serviceEngagements.length} services
        </span>
        <span aria-hidden className="text-border-strong">
          ·
        </span>
        <span>
          Supports:{" "}
          {packageEventCoverageLabel(
            item.scheduleWindow,
            item.serviceEngagements,
          )}
        </span>
      </div>
      <div className="mt-2.5 flex justify-end">
        <div className="flex flex-wrap justify-end gap-1">
          {data.critical ? (
            <span className="font-mono text-xs text-primary">
              dependency path
            </span>
          ) : null}
        </div>
      </div>
      <Handle
        className="!size-2 !border-surface !bg-primary"
        position={isVertical ? Position.Bottom : Position.Right}
        type="source"
      />
    </article>
  );
}
