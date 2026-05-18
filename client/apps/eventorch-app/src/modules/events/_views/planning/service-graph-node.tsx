"use client";

import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import type { ReactNode } from "react";

import type { ServiceTiming } from "../../types/orchestration";
import type { PlanningSnapshotDisplay } from "../../types/planning-snapshot";

export interface EventGraphNodeData extends Record<string, unknown> {
  readonly label: string;
  readonly status: string;
  readonly serviceCount: number;
  readonly serviceReadiness: number;
}

export interface ServiceGraphNodeData extends Record<string, unknown> {
  readonly label: string;
  readonly timing: ServiceTiming;
  readonly display: PlanningSnapshotDisplay;
  readonly priority: number;
  readonly incomingDependencies: number;
  readonly outgoingDependencies: number;
  readonly blockedReasonCount: number;
}

export type EventGraphNode = Node<EventGraphNodeData, "eventNode">;
export type ServiceGraphNode = Node<ServiceGraphNodeData, "serviceNode">;

const timingLabels: Readonly<Record<ServiceTiming, string>> = {
  PRE_EVENT: "Pre-event",
  EVENT_DAY: "Event day",
  HYBRID: "Hybrid",
  POST_EVENT: "Post-event",
};

function displayTone(tone: PlanningSnapshotDisplay["tone"]) {
  if (tone === "danger") return "border-danger bg-danger-50 text-danger";
  if (tone === "warning") return "border-warning bg-warning-50 text-warning";
  if (tone === "info") return "border-info bg-info-50 text-info";
  return "border-success bg-success-50 text-success";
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
          <p className="text-muted-foreground">Service-ready</p>
          <p className="mt-1 text-lg font-semibold text-foreground">
            {data.serviceReadiness}%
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
          <NodePill className={displayTone(data.display.tone)}>
            {data.display.label}
          </NodePill>
        </div>

        <p className="line-clamp-2 text-xs text-muted-foreground">
          {data.display.action ?? data.display.summary}
        </p>

        <div className="flex flex-wrap gap-1.5">
          {data.incomingDependencies > 0 ? (
            <NodePill>Waiting for {data.incomingDependencies}</NodePill>
          ) : null}
          {data.outgoingDependencies > 0 ? (
            <NodePill>Needed by {data.outgoingDependencies}</NodePill>
          ) : null}
          {data.blockedReasonCount > 0 ? (
            <NodePill className="border-danger bg-danger-50 text-danger">
              {data.blockedReasonCount} blocker
            </NodePill>
          ) : null}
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
