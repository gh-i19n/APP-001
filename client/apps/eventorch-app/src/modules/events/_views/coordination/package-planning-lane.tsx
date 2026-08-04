"use client";

import { cn } from "@eventorch/ui/lib/utils";
import type { Node, NodeProps } from "@xyflow/react";

export interface PackagePlanningLaneData extends Record<string, unknown> {
  readonly label: string;
  readonly packageCount: number;
  readonly width: number;
  readonly height: number;
  readonly orientation: "LR" | "TB";
}

export type PackagePlanningLane = Node<PackagePlanningLaneData, "lane">;

/** Draws the quiet grouping surface used by the old graph's row and column arrangements. */
export function PackagePlanningLaneComponent({
  data,
}: NodeProps<PackagePlanningLane>) {
  return (
    <section
      className="rounded-md border border-border/70 bg-surface/35"
      style={{ width: data.width, height: data.height }}
    >
      <div
        className={cn(
          "flex border-border/70 px-3 py-2",
          data.orientation === "LR"
            ? "h-full w-44 flex-col justify-between border-r"
            : "items-center justify-between border-b",
        )}
      >
        <p className="text-xs font-semibold text-foreground-muted">{data.label}</p>
        <p className="text-xs text-foreground-muted">
          {data.packageCount} package{data.packageCount === 1 ? "" : "s"}
        </p>
      </div>
    </section>
  );
}
