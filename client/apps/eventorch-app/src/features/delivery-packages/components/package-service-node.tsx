"use client";

import { Icon } from "@eventorch/icons";
import { cn } from "@eventorch/ui/lib/utils";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";

import type { ServiceEngagement } from "@eventorch/api/contracts/coordination-commercial";

export interface PackageServiceNodeData extends Record<string, unknown> {
  readonly service: ServiceEngagement;
  readonly packageName: string;
  readonly showPackageContext: boolean;
  readonly dimmed: boolean;
}

export type PackageServiceNode = Node<PackageServiceNodeData, "service">;

/** Keeps one service visible as a lightweight satellite attached to its parent package. */
export function PackageServiceNodeComponent({
  data,
}: NodeProps<PackageServiceNode>) {
  return (
    <div
      className={cn(
        "w-48 rounded-md border border-dashed border-primary/30 bg-primary-subtle/30 px-2.5 py-1.5 text-primary transition-opacity",
        data.dimmed ? "opacity-30" : "opacity-100",
      )}
    >
      <Handle
        className="!size-1.5 !border-surface !bg-primary"
        position={Position.Top}
        type="target"
      />
      <Handle
        className="!size-1.5 !border-surface !bg-primary"
        position={Position.Bottom}
        type="source"
      />
      <div className="flex min-w-0 items-center gap-1.5">
        <Icon className="shrink-0" name="Briefcase" size={11} />
        <p className="truncate text-xs font-medium">{data.service.name}</p>
      </div>
      <p className="mt-0.5 truncate text-xs opacity-70">
        {data.showPackageContext
          ? data.packageName
          : data.service.lifecycleStatus.replaceAll("_", " ").toLowerCase()}
      </p>
    </div>
  );
}
