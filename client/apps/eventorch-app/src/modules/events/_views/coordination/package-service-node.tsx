"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";

import type { ServiceEngagement } from "../../types/coordination-commercial";

export interface PackageServiceNodeData extends Record<string, unknown> {
  readonly service: ServiceEngagement;
  readonly dimmed: boolean;
}

export type PackageServiceNode = Node<PackageServiceNodeData, "service">;

/** Keeps one service visible as a lightweight satellite attached to its parent package. */
export function PackageServiceNodeComponent({
  data,
}: NodeProps<PackageServiceNode>) {
  return (
    <div
      className={`w-48 rounded-md border border-dashed border-info/30 bg-info-50/30 px-2.5 py-1.5 text-info transition-opacity ${
        data.dimmed ? "opacity-30" : "opacity-100"
      }`}
    >
      <Handle
        className="!size-1.5 !border-paper !bg-info"
        position={Position.Top}
        type="target"
      />
      <div className="flex min-w-0 items-center gap-1.5">
        <Icon className="shrink-0" name="Briefcase" size={11} />
        <p className="truncate text-xs font-medium">{data.service.name}</p>
      </div>
      <p className="mt-0.5 truncate text-xs opacity-70">
        {data.service.lifecycleStatus.replaceAll("_", " ").toLowerCase()}
      </p>
    </div>
  );
}
