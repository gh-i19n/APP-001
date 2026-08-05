"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";

export type OverlayKind = "risk" | "blocker";

export interface OverlayNodeData extends Record<string, unknown> {
  readonly kind: OverlayKind;
  readonly title: string;
  readonly subtitle: string | null;
  readonly dimmed: boolean;
}

export type OverlayNode = Node<OverlayNodeData, "overlay">;

/** Fixed width so the placement maths can centre satellites over their targets. */
export const OVERLAY_W = 188;

export function OverlayNodeComponent({ data }: NodeProps<OverlayNode>) {
  const isRisk = data.kind === "risk";
  // Risks sit above their services (connector leaves the bottom); blockers sit
  // below (connector leaves the top).
  const handlePosition = isRisk ? Position.Bottom : Position.Top;
  return (
    <div
      className={cn(
        "rounded-md border px-2.5 py-1.5 shadow-sm transition-opacity",
        isRisk
          ? "border-danger/40 bg-danger-subtle text-danger"
          : "border-warning/40 bg-warning-subtle text-warning",
        data.dimmed ? "opacity-30" : "opacity-100",
      )}
      style={{ width: OVERLAY_W }}
    >
      <div className="flex items-center gap-1.5 text-xs font-medium">
        <Icon name={isRisk ? "AlertTriangle" : "AlertCircle"} size={12} />
        <span className="truncate">{data.title}</span>
      </div>
      {data.subtitle ? (
        <p className="mt-0.5 line-clamp-2 text-xs opacity-80">
          {data.subtitle}
        </p>
      ) : null}
      <Handle
        className="!size-1.5 !border-0 !bg-current opacity-60"
        position={handlePosition}
        type="source"
      />
    </div>
  );
}
