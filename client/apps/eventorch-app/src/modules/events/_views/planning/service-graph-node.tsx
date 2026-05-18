"use client";

import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import type { ReactNode } from "react";

import type { ServiceStatus, ServiceTiming } from "../../types/orchestration";

export interface EventGraphNodeData extends Record<string, unknown> {
  readonly label: string;
  readonly status: string;
  readonly serviceCount: number;
  readonly readiness: number;
}

export interface ServiceGraphNodeData extends Record<string, unknown> {
  readonly label: string;
  readonly timing: ServiceTiming;
  readonly status: ServiceStatus;
  readonly blocked: boolean;
  readonly vendorReady: boolean;
  readonly vendorAssigned: boolean;
  readonly priority: number;
  readonly incomingDependencies: number;
  readonly outgoingDependencies: number;
}

export type EventGraphNode = Node<EventGraphNodeData, "eventNode">;
export type ServiceGraphNode = Node<ServiceGraphNodeData, "serviceNode">;

const statusLabels: Readonly<Record<ServiceStatus, string>> = {
  NOT_ASSIGNED: "Not assigned",
  ASSIGNED: "Assigned",
  CONFIRMED: "Confirmed",
  IN_PROGRESS: "In progress",
  BLOCKED: "Blocked",
  COMPLETED: "Completed",
};

const timingLabels: Readonly<Record<ServiceTiming, string>> = {
  PRE_EVENT: "Pre-event",
  EVENT_DAY: "Event day",
  HYBRID: "Hybrid",
  POST_EVENT: "Post-event",
};

function readinessText(data: ServiceGraphNodeData) {
  if (data.blocked) return "Blocked";
  if (data.vendorReady) return "Vendor-ready";
  if (data.vendorAssigned) return "Vendor assigned";
  return "Vendor needed";
}

function readinessTone(data: ServiceGraphNodeData) {
  if (data.blocked) return "border-danger bg-danger-50 text-danger";
  if (data.vendorReady) return "border-success bg-success-50 text-success";
  if (data.vendorAssigned) return "border-info bg-info-50 text-info";
  return "border-border bg-muted text-muted-foreground";
}

function NodePill({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <span
      className={[
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
        className ?? "border-border bg-background text-muted-foreground",
      ].join(" ")}
    >
      {children}
    </span>
  );
}

export function EventGraphNodeComponent({ data }: NodeProps<EventGraphNode>) {
  return (
    <div className="w-72 rounded-lg border border-primary bg-card p-4 text-sm shadow-md">
      <div className="mb-3 flex items-center justify-between gap-3">
        <NodePill className="border-primary bg-primary/10 text-primary">
          Event plan
        </NodePill>
        <NodePill>{data.status}</NodePill>
      </div>
      <p className="line-clamp-2 text-base font-semibold text-foreground">
        {data.label}
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
        <div>
          <p className="text-muted-foreground">Services</p>
          <p className="mt-1 text-lg font-semibold text-foreground">
            {data.serviceCount}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Vendor-ready</p>
          <p className="mt-1 text-lg font-semibold text-foreground">
            {data.readiness}%
          </p>
        </div>
      </div>
      <Handle
        className="size-3 border-background bg-primary"
        position={Position.Right}
        type="source"
      />
    </div>
  );
}

export function ServiceGraphNodeComponent({
  data,
  selected,
}: NodeProps<ServiceGraphNode>) {
  return (
    <div
      className={[
        "w-72 rounded-lg border bg-card p-4 text-sm shadow-sm transition-colors",
        selected ? "border-primary ring-2 ring-ring" : "border-border",
      ].join(" ")}
    >
      <Handle
        className="size-3 border-background bg-primary"
        position={Position.Left}
        type="target"
      />
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="line-clamp-2 font-semibold text-foreground">
              {data.label}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {timingLabels[data.timing]} · Priority {data.priority}
            </p>
          </div>
          <NodePill className={readinessTone(data)}>
            {readinessText(data)}
          </NodePill>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <NodePill>{statusLabels[data.status]}</NodePill>
          <NodePill>
            {data.incomingDependencies} in / {data.outgoingDependencies} out
          </NodePill>
        </div>
      </div>
      <Handle
        className="size-3 border-background bg-primary"
        position={Position.Right}
        type="source"
      />
    </div>
  );
}
