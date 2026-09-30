"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import type { DeliveryPackage } from "../../types/coordination-commercial";
import {
  PACKAGE_HEALTH_LABELS,
  PACKAGE_SCHEDULE_WINDOW_LABELS,
} from "./planner-language";

export interface PackagePlanningNodeData extends Record<string, unknown> {
  readonly deliveryPackage: DeliveryPackage;
  readonly critical: boolean;
  readonly planningIncomplete: boolean;
  readonly focus: "default" | "selected" | "related" | "dimmed";
  readonly blocked: boolean;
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
        <Badge
          className="h-5 shrink-0 px-1.5 py-0 text-xs font-normal"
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
            ? "Planning incomplete"
            : PACKAGE_HEALTH_LABELS[item.health]}
        </Badge>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-foreground-muted">
        <span className="inline-flex items-center gap-1">
          <Icon name="Briefcase" size={12} />
          {item.serviceEngagements.length} services
        </span>
        <span aria-hidden className="text-border-strong">
          ·
        </span>
        <span>{PACKAGE_SCHEDULE_WINDOW_LABELS[item.scheduleWindow]}</span>
      </div>
      <div className="mt-2.5 flex justify-end">
        <div className="flex flex-wrap justify-end gap-1">
          {data.blocked ? (
            <Badge
              className="h-4 rounded-sm px-1 py-0 text-xs font-normal leading-none"
              variant="dangerOutline"
            >
              Blocked
            </Badge>
          ) : data.critical ? (
            <span className="font-mono text-xs text-primary">
              blocking chain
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
