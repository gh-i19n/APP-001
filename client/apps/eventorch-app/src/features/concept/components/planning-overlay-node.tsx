"use client";

import { Icon } from "@eventorch/icons";
import { cn } from "@eventorch/ui/lib/utils";
import {
  BaseEdge,
  Handle,
  Position,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "@xyflow/react";

export type OverlayKind = "risk" | "blocker";

export interface OverlayNodeData extends Record<string, unknown> {
  readonly kind: OverlayKind;
  readonly attachment?: "top" | "right" | "bottom" | "left";
  readonly canDrag?: boolean;
  readonly title: string;
  readonly subtitle: string | null;
  readonly dimmed: boolean;
}

export type OverlayNode = Node<OverlayNodeData, "overlay">;

/** Fixed width so the placement maths can centre satellites over their targets. */
export const OVERLAY_W = 188;

/** A loose, dotted connector makes risk callouts read like annotations. */
export function RiskSketchEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  style,
}: EdgeProps) {
  const dx = targetX - sourceX;
  const dy = targetY - sourceY;
  const length = Math.max(1, Math.hypot(dx, dy));
  const normalX = -dy / length;
  const normalY = dx / length;
  const seed = [...id].reduce(
    (value, character) => value + character.charCodeAt(0),
    0,
  );
  const bend = (seed % 2 ? 1 : -1) * (22 + (seed % 15));
  const sketchPath = (offset: number) => {
    const startX = sourceX + normalX * offset;
    const startY = sourceY + normalY * offset;
    const endX = targetX + normalX * offset;
    const endY = targetY + normalY * offset;
    const point = (ratio: number, distance: number) => ({
      x: startX + dx * ratio + normalX * distance,
      y: startY + dy * ratio + normalY * distance,
    });
    const firstControl = point(0.18, bend * 0.5);
    const firstTurn = point(0.34, bend);
    const secondTurn = point(0.64, -bend * 0.55);
    const finalControl = point(0.82, -bend * 0.35);
    return `M ${startX} ${startY} Q ${firstControl.x} ${firstControl.y} ${firstTurn.x} ${firstTurn.y} T ${secondTurn.x} ${secondTurn.y} Q ${finalControl.x} ${finalControl.y} ${endX} ${endY}`;
  };
  const path = sketchPath(0);
  const secondaryPath = sketchPath(2.5);

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        style={{
          ...style,
          stroke: "var(--danger)",
          strokeDasharray: "2 5",
          strokeLinecap: "round",
          strokeWidth: 1.7,
        }}
      />
      <path
        aria-hidden="true"
        d={secondaryPath}
        fill="none"
        stroke="var(--danger)"
        strokeDasharray="1 7"
        strokeLinecap="round"
        strokeWidth="1.2"
        opacity="0.32"
        pointerEvents="none"
      />
    </>
  );
}

export function OverlayNodeComponent({ data }: NodeProps<OverlayNode>) {
  const isRisk = data.kind === "risk";
  // Risk callouts can orbit above or below their package; blockers sit below.
  const handlePosition = isRisk
    ? data.attachment === "top"
      ? Position.Top
      : data.attachment === "right"
        ? Position.Right
        : data.attachment === "left"
          ? Position.Left
          : Position.Bottom
    : Position.Top;
  return (
    <div
      className={cn(
        "rounded-md border px-2.5 py-1.5 transition-opacity",
        isRisk
          ? "border-danger/40 bg-danger-subtle text-danger"
          : "border-warning/40 bg-warning-subtle text-warning",
        data.canDrag && "cursor-grab active:cursor-grabbing",
        data.dimmed ? "opacity-30" : "opacity-100",
      )}
      title={data.canDrag ? "Drag to reposition this risk marker" : undefined}
      style={{ width: OVERLAY_W }}
    >
      <div className="flex items-center gap-1.5 text-xs font-medium">
        <Icon name={isRisk ? "Danger" : "Warning2"} size={12} />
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
