"use client";

import { Tooltip } from "@eventorch/ui/components/tooltip";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import type { ReactNode } from "react";

import type { ServiceTiming } from "../../types/orchestration";
import type { PlanningSnapshotDisplay } from "../../types/planning-snapshot";

export type GraphNodeFocusState =
  | "default"
  | "selected"
  | "related"
  | "ready"
  | "blocked"
  | "blocking"
  | "dimmed";

export interface EventGraphNodeData extends Record<string, unknown> {
  readonly label: string;
  readonly status: string;
  readonly serviceCount: number;
  readonly serviceReadiness: number;
  readonly focusState?: GraphNodeFocusState;
}

export interface ServiceGraphNodeData extends Record<string, unknown> {
  readonly label: string;
  readonly timing: ServiceTiming;
  readonly display: PlanningSnapshotDisplay;
  readonly priority: number;
  readonly incomingDependencies: number;
  readonly outgoingDependencies: number;
  readonly blockedReasonCount: number;
  readonly focusState: GraphNodeFocusState;
  readonly focusLabel: string | null;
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

function nodeFocusClass(focusState: GraphNodeFocusState | undefined) {
  if (focusState === "selected") {
    return "border-primary ring-1 ring-ring shadow-md";
  }
  if (focusState === "blocking") {
    return "border-warning ring-1 ring-warning/30 shadow-md";
  }
  if (focusState === "blocked") {
    return "border-danger ring-1 ring-danger/30 shadow-md";
  }
  if (focusState === "ready") {
    return "border-success ring-1 ring-success/30 shadow-md";
  }
  if (focusState === "related") {
    return "border-warning ring-1 ring-warning/25 shadow-md";
  }
  if (focusState === "dimmed") {
    return "border-border opacity-35";
  }
  return "border-border";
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
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-sm font-medium",
        className ?? "border-border bg-background text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}

function plural(count: number, singular: string, pluralValue = `${singular}s`) {
  return count === 1 ? singular : pluralValue;
}

export function EventGraphNodeComponent({ data }: NodeProps<EventGraphNode>) {
  return (
    <div
      className={cn(
        "w-80 rounded-lg border bg-card p-4 text-sm shadow-md transition-all",
        data.focusState === "dimmed"
          ? "border-border opacity-35"
          : "border-primary",
      )}
    >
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
    <section
      className={cn(
        "w-80 rounded-lg border bg-card p-4 text-sm shadow-sm transition-all",
        selected ? nodeFocusClass("selected") : nodeFocusClass(data.focusState),
      )}
    >
      <Handle
        className="size-3 border-background bg-primary"
        position={Position.Left}
        type="target"
      />
      <section className="space-y-3">
        <div className={`flex justify-between items-center`}>
          <NodePill className={cn(displayTone(data.display.tone))}>
            {data.display.label}
          </NodePill>
          <div>
            {data.blockedReasonCount > 0 ? (
              <Tooltip
                content={`${data.blockedReasonCount} ${plural(data.blockedReasonCount, "blocker")}`}
                side="top"
              >
                <span
                  aria-label={`${data.blockedReasonCount} ${plural(data.blockedReasonCount, "blocker")}`}
                  className="inline-flex size-6 items-center justify-center rounded-full border border-danger bg-danger-50 text-danger"
                >
                  <Icon name="AlertTriangle" size={13} />
                </span>
              </Tooltip>
            ) : null}
          </div>
        </div>

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="line-clamp-2 font-semibold text-foreground">
              {data.label}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {timingLabels[data.timing]} · Priority {data.priority}
            </p>
          </div>
        </div>

        <p className="line-clamp-2 text-xs text-muted-foreground">
          {data.display.action ?? data.display.summary}
        </p>

        <div className="flex justify-between items-end">
          <div className={`flex flex-wrap gap-1.5`}>
            {data.focusLabel ? (
              <NodePill
                className={
                  data.focusState === "selected"
                    ? "border-primary bg-primary/10 text-primary"
                    : displayTone(data.display.tone)
                }
              >
                {data.focusLabel}
              </NodePill>
            ) : null}
            {data.incomingDependencies > 0 ? (
              <NodePill>
                Waiting for {data.incomingDependencies}{" "}
                {plural(data.incomingDependencies, "service")}
              </NodePill>
            ) : null}
            {data.outgoingDependencies > 0 ? (
              <NodePill>
                Needed by {data.outgoingDependencies}{" "}
                {plural(data.outgoingDependencies, "service")}
              </NodePill>
            ) : null}
          </div>
        </div>
      </section>
      <Handle
        className="size-3 border-background bg-primary"
        position={Position.Right}
        type="source"
      />
    </section>
  );
}
