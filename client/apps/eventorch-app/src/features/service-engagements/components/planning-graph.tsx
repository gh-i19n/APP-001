"use client";

import "@xyflow/react/dist/style.css";

import { feedback } from "@/infrastructure/services/feedback";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { cn } from "@eventorch/ui/lib/utils";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  Panel,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
  type NodeTypes,
} from "@xyflow/react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  OVERLAY_W,
  OverlayNodeComponent,
  type OverlayKind,
  type OverlayNodeData,
} from "@/features/concept/components/planning-overlay-node";
import { usePlanningDashboardSnapshotByEvent } from "@/features/event-workspace/hooks/use-planning";
import { humanize } from "@/features/event-workspace/utilities/humanize";
import type {
  GraphArrangement,
  GraphOrientation,
  GraphOverlay,
} from "@/features/service-engagements/components/graph-arrangement";
import {
  PlanningGraphNodeComponent,
  type GraphNodeFocus,
  type PlanningGraphNodeData,
} from "@/features/service-engagements/components/planning-graph-node";
import {
  ServiceEditForm,
  toServiceUpdateFields,
  type CapabilityOption,
  type DependencyType,
  type Priority,
  type ServiceOption,
} from "@/features/service-engagements/components/service-edit-form";
import {
  useAddPlanningDependencyMutation,
  useRemovePlanningDependencyMutation,
  useUpdateServiceRequirementMutation,
} from "@/features/service-engagements/hooks/use-planning";
import { buildSchedule } from "@/features/service-engagements/utilities/scheduling-engine";
import type {
  PlanningCapabilityNode,
  PlanningDashboardSnapshot,
  PlanningDependencyEdge,
  PlanningServiceNode,
  ServiceRequirementStatus,
  ServiceTiming,
} from "@eventorch/api/contracts/corporate-planning";

const NODE_W = 256;
// Cards size to their content (2-line code/title + provider/owner + optional risk
// & blocked badges), so the layout grid must reserve the tallest realistic height
// to keep nodes from overlapping or spilling out of their lane.
const NODE_H = 172;
const COL_GAP = 80;
const ROW_GAP = 28;
const LANE_LABEL_W = 220;
const LANE_LABEL_H = 52;
const LANE_PAD_X = 24;
const LANE_PAD_Y = 24;

type RiskImpact = NonNullable<PlanningGraphNodeData["worstRiskImpact"]>;

interface ServiceLayout {
  readonly service: PlanningServiceNode;
  readonly x: number;
  readonly y: number;
}

interface LaneLayout {
  readonly id: string;
  readonly name: string;
  readonly ownerRole: string | null;
  readonly serviceCount: number;
  readonly left: number;
  readonly top: number;
  readonly height: number;
  readonly width: number;
}

interface ServiceEdge {
  readonly id: string;
  readonly source: string;
  readonly target: string;
  readonly criticality: string;
}

interface LaneGroup {
  readonly id: string;
  readonly name: string;
  readonly ownerRole: string | null;
  readonly services: readonly PlanningServiceNode[];
}

function computeDepths(
  services: readonly PlanningServiceNode[],
  edges: readonly { fromId: string | null; toId: string | null }[],
) {
  const depth = new Map<string, number>();
  services.forEach((s) => depth.set(s.id, 0));
  const incoming = new Map<string, string[]>();
  edges.forEach((edge) => {
    if (!edge.fromId || !edge.toId) return;
    const list = incoming.get(edge.toId) ?? [];
    list.push(edge.fromId);
    incoming.set(edge.toId, list);
  });
  let changed = true;
  let guard = 0;
  while (changed && guard < services.length + 1) {
    changed = false;
    services.forEach((s) => {
      const upstreams = incoming.get(s.id) ?? [];
      if (upstreams.length === 0) return;
      const next = Math.max(...upstreams.map((u) => (depth.get(u) ?? 0) + 1));
      if (next > (depth.get(s.id) ?? 0)) {
        depth.set(s.id, next);
        changed = true;
      }
    });
    guard += 1;
  }
  return depth;
}

const riskOrder: Record<RiskImpact, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
};

function pickWorstImpact(values: readonly string[]): RiskImpact | null {
  let worst: RiskImpact | null = null;
  for (const value of values) {
    if (
      value !== "LOW" &&
      value !== "MEDIUM" &&
      value !== "HIGH" &&
      value !== "CRITICAL"
    ) {
      continue;
    }
    if (!worst || riskOrder[value] > riskOrder[worst]) worst = value;
  }
  return worst;
}

/**
 * Maps every id form the backend might use for a service — DB uuid, serviceCode
 * (e.g. "SVC-001"), or label — to its canonical node id. Plan-generation links
 * (dependencies, risks, missing fields) reference services by code/label, not by
 * the uuid that is assigned at persist time, so they must be resolved through this.
 */
function buildServiceLookup(
  services: readonly PlanningServiceNode[],
): Map<string, string> {
  const lookup = new Map<string, string>();
  services.forEach((service) => {
    lookup.set(service.id, service.id);
    if (service.serviceCode) lookup.set(service.serviceCode, service.id);
    if (service.label) lookup.set(service.label, service.id);
  });
  return lookup;
}

function resolveServiceEdges(snapshot: PlanningDashboardSnapshot) {
  const serviceLookup = buildServiceLookup(snapshot.serviceGraph.nodes);

  const resolve = (
    idCandidate: string | null,
    nodeCandidate: string | null,
  ) => {
    if (idCandidate && serviceLookup.has(idCandidate))
      return serviceLookup.get(idCandidate)!;
    if (nodeCandidate && serviceLookup.has(nodeCandidate))
      return serviceLookup.get(nodeCandidate)!;
    return null;
  };

  return snapshot.dependencyGraph.edges
    .map((edge) => {
      const source = resolve(edge.fromId, edge.fromNode);
      const target = resolve(edge.toId, edge.toNode);
      if (!source || !target || source === target) return null;
      return {
        id: edge.id,
        source,
        target,
        criticality: edge.criticality,
      };
    })
    .filter((edge): edge is ServiceEdge => edge !== null);
}

/** Lanes for the "timeline" arrangement, ordered earliest-to-latest. */
const TIMING_LANES: readonly {
  readonly key: ServiceTiming;
  readonly name: string;
}[] = [
  { key: "PRE_EVENT", name: "Pre-event" },
  { key: "HYBRID", name: "Hybrid" },
  { key: "EVENT_DAY", name: "Event day" },
  { key: "POST_EVENT", name: "Post-event" },
];

/**
 * Groups service nodes into one swimlane per capability.
 *
 * Membership used to need an id-or-code match because a service stored its lane
 * as a slug with two spellings. Both sides now carry the same capability enum,
 * so this is a direct equality test.
 */
function capabilityGroups(snapshot: PlanningDashboardSnapshot): LaneGroup[] {
  const services = snapshot.serviceGraph.nodes;
  const knownCapabilities = new Set(
    snapshot.capabilities.map((node) => node.capability),
  );

  const groups: LaneGroup[] = snapshot.capabilities
    .map((node) => ({
      id: node.capability,
      name: node.name,
      ownerRole: null,
      services: services.filter(
        (service) => service.capabilityType === node.capability,
      ),
    }))
    .filter((group) => group.services.length > 0);

  const orphans = services.filter(
    (service) =>
      !service.capabilityType || !knownCapabilities.has(service.capabilityType),
  );
  if (orphans.length > 0) {
    groups.push({
      id: "__unassigned__",
      name: "Unassigned",
      ownerRole: null,
      services: orphans,
    });
  }
  return groups;
}

function timingGroups(services: readonly PlanningServiceNode[]): LaneGroup[] {
  const known = new Set<string>(TIMING_LANES.map((lane) => lane.key));
  const groups: LaneGroup[] = TIMING_LANES.map((lane) => ({
    id: `timing-${lane.key}`,
    name: lane.name,
    ownerRole: null,
    services: services.filter((service) => service.timing === lane.key),
  })).filter((group) => group.services.length > 0);

  const unscheduled = services.filter((service) => !known.has(service.timing));
  if (unscheduled.length > 0) {
    groups.push({
      id: "timing-unscheduled",
      name: "Unscheduled",
      ownerRole: null,
      services: unscheduled,
    });
  }
  return groups;
}

function layoutSwimlanes(
  groups: readonly LaneGroup[],
  depths: Map<string, number>,
  orientation: GraphOrientation,
) {
  const serviceLayouts: ServiceLayout[] = [];
  const laneLayouts: LaneLayout[] = [];

  const sortByDepth = (group: LaneGroup) =>
    [...group.services].sort(
      (a, b) => (depths.get(a.id) ?? 0) - (depths.get(b.id) ?? 0),
    );

  if (orientation === "TB") {
    // Lanes are vertical columns placed side by side; dependency depth flows
    // downward and same-depth siblings spread rightward within the lane.
    const depthStep = NODE_H + COL_GAP;
    const stackStep = NODE_W + ROW_GAP;
    const yOrigin = LANE_LABEL_H + LANE_PAD_Y;
    let laneLeft = LANE_PAD_X;

    for (const group of groups) {
      const sorted = sortByDepth(group);
      const columnStack = new Map<number, number>();
      let maxStack = 0;
      sorted.forEach((service) => {
        const depth = depths.get(service.id) ?? 0;
        const stackIndex = columnStack.get(depth) ?? 0;
        columnStack.set(depth, stackIndex + 1);
        maxStack = Math.max(maxStack, stackIndex + 1);
        serviceLayouts.push({
          service,
          x: laneLeft + LANE_PAD_X + stackIndex * stackStep,
          y: yOrigin + depth * depthStep,
        });
      });

      const maxDepth = Math.max(0, ...sorted.map((s) => depths.get(s.id) ?? 0));
      const laneWidth =
        LANE_PAD_X * 2 + maxStack * NODE_W + (maxStack - 1) * ROW_GAP;
      const laneHeight = LANE_LABEL_H + LANE_PAD_Y + (maxDepth + 1) * depthStep;

      laneLayouts.push({
        id: group.id,
        name: group.name,
        ownerRole: group.ownerRole,
        serviceCount: group.services.length,
        left: laneLeft,
        top: 0,
        height: laneHeight,
        width: laneWidth,
      });

      laneLeft += laneWidth + LANE_PAD_X;
    }

    return { laneLayouts, serviceLayouts };
  }

  // LR: lanes are horizontal rows stacked top-to-bottom; depth flows rightward.
  const depthStep = NODE_W + COL_GAP;
  const stackStep = NODE_H + ROW_GAP;
  const xOrigin = LANE_LABEL_W + LANE_PAD_X;
  let laneTop = LANE_PAD_Y;

  for (const group of groups) {
    const sorted = sortByDepth(group);
    const columnStack = new Map<number, number>();
    let maxStack = 0;
    sorted.forEach((service) => {
      const depth = depths.get(service.id) ?? 0;
      const stackIndex = columnStack.get(depth) ?? 0;
      columnStack.set(depth, stackIndex + 1);
      maxStack = Math.max(maxStack, stackIndex + 1);
      serviceLayouts.push({
        service,
        x: xOrigin + depth * depthStep,
        y: laneTop + LANE_PAD_Y + stackIndex * stackStep,
      });
    });

    const maxDepth = Math.max(0, ...sorted.map((s) => depths.get(s.id) ?? 0));
    const laneHeight =
      LANE_PAD_Y * 2 + maxStack * NODE_H + (maxStack - 1) * ROW_GAP;
    const laneWidth = LANE_LABEL_W + LANE_PAD_X + (maxDepth + 1) * depthStep;

    laneLayouts.push({
      id: group.id,
      name: group.name,
      ownerRole: group.ownerRole,
      serviceCount: group.services.length,
      left: 0,
      top: laneTop,
      height: laneHeight,
      width: laneWidth,
    });

    laneTop += laneHeight + LANE_PAD_Y;
  }

  return { laneLayouts, serviceLayouts };
}

/**
 * Lays services into topological columns (no lanes). The highlighted critical
 * chain itself is supplied by the CPM scheduling engine (see buildArranged), so
 * this function is purely about node placement.
 */
function layoutCriticalPath(
  services: readonly PlanningServiceNode[],
  depths: Map<string, number>,
  orientation: GraphOrientation,
) {
  const serviceLayouts: ServiceLayout[] = [];
  const columnStack = new Map<number, number>();
  const sorted = [...services].sort(
    (a, b) => (depths.get(a.id) ?? 0) - (depths.get(b.id) ?? 0),
  );
  const isVertical = orientation === "TB";
  sorted.forEach((service) => {
    const depth = depths.get(service.id) ?? 0;
    const stackIndex = columnStack.get(depth) ?? 0;
    columnStack.set(depth, stackIndex + 1);
    serviceLayouts.push({
      service,
      x: isVertical
        ? LANE_PAD_X + stackIndex * (NODE_W + ROW_GAP)
        : LANE_PAD_X + depth * (NODE_W + COL_GAP),
      y: isVertical
        ? LANE_PAD_Y + depth * (NODE_H + COL_GAP)
        : LANE_PAD_Y + stackIndex * (NODE_H + ROW_GAP),
    });
  });

  return { serviceLayouts };
}

function buildArranged(
  snapshot: PlanningDashboardSnapshot,
  arrangement: GraphArrangement,
  orientation: GraphOrientation,
  criticalServiceIds: ReadonlySet<string>,
  criticalEdgeIds: ReadonlySet<string>,
) {
  const services = snapshot.serviceGraph.nodes;
  const serviceEdges = resolveServiceEdges(snapshot);
  const depths = computeDepths(
    services,
    serviceEdges.map((edge) => ({ fromId: edge.source, toId: edge.target })),
  );

  if (arrangement === "critical-path") {
    const { serviceLayouts } = layoutCriticalPath(
      services,
      depths,
      orientation,
    );
    // The highlighted path is the CPM engine's zero-float chain, so the graph and
    // the timeline share one definition of "critical".
    return {
      laneLayouts: [] as LaneLayout[],
      serviceLayouts,
      serviceEdges,
      pathNodeIds: new Set<string>(criticalServiceIds),
      pathEdgeIds: new Set<string>(criticalEdgeIds),
    };
  }

  const groups =
    arrangement === "timeline"
      ? timingGroups(services)
      : capabilityGroups(snapshot);
  return {
    ...layoutSwimlanes(groups, depths, orientation),
    serviceEdges,
    pathNodeIds: new Set<string>(),
    pathEdgeIds: new Set<string>(),
  };
}

function focusForService(
  serviceId: string,
  selectedId: string | null,
  relatedIds: Set<string>,
  pathNodeIds: Set<string>,
  blockedIds: Set<string>,
  blockersActive: boolean,
): GraphNodeFocus {
  if (selectedId) {
    if (serviceId === selectedId) return "selected";
    if (relatedIds.has(serviceId)) return "related";
    return "dimmed";
  }
  if (pathNodeIds.size > 0) {
    return pathNodeIds.has(serviceId) ? "related" : "dimmed";
  }
  // Blockers lens: keep not-ready services lit, fade the rest. When everything is
  // blocked (a fresh plan) nothing fades — the per-card "Blocked" badge carries it.
  if (blockersActive && blockedIds.size > 0) {
    return blockedIds.has(serviceId) ? "default" : "dimmed";
  }
  return "default";
}

/** Statuses that mean a service has been scoped or further along. */
const SCOPED_STATUSES = new Set<ServiceRequirementStatus>([
  "SCOPED",
  "VALIDATED",
  "READY_FOR_COORDINATION",
  "CONFIRMED",
]);

/** Readiness gaps that hold a service back, derived from fields that always exist. */
function serviceBlockReasons(service: PlanningServiceNode): string[] {
  const reasons: string[] = [];
  if (!service.provider?.providerName) reasons.push("No provider");
  if (!service.owner?.ownerName) reasons.push("No owner");
  if (!SCOPED_STATUSES.has(service.status)) reasons.push("Not scoped");
  return reasons;
}

interface LaneNodeData extends Record<string, unknown> {
  readonly name: string;
  readonly serviceCount: number;
  readonly ownerRole: string | null;
  readonly width: number;
  readonly height: number;
  readonly orientation: GraphOrientation;
}

type LaneNode = Node<LaneNodeData, "lane">;

function LaneNodeComponent({ data }: NodeProps<LaneNode>) {
  const isVertical = data.orientation === "TB";
  return (
    <div
      className="pointer-events-none rounded-lg border border-dashed border-border bg-surface/70"
      style={{ width: data.width, height: data.height }}
    >
      <div
        className={cn(
          "flex flex-col gap-1 px-4 py-3",
          isVertical ? "" : "h-full",
        )}
        style={
          isVertical
            ? { height: LANE_LABEL_H }
            : { width: LANE_LABEL_W, height: "100%" }
        }
      >
        <p className="text-foreground-muted text-xs font-medium">{data.name}</p>
        {data.ownerRole ? (
          <p className="text-xs text-foreground-muted">{data.ownerRole}</p>
        ) : null}
        <p
          className={cn(
            "text-xs text-foreground-muted",
            isVertical ? "" : "mt-auto",
          )}
        >
          {data.serviceCount} service{data.serviceCount === 1 ? "" : "s"}
        </p>
      </div>
    </div>
  );
}

const nodeTypes: NodeTypes = {
  service: PlanningGraphNodeComponent,
  lane: LaneNodeComponent,
  overlay: OverlayNodeComponent,
};

const NO_OVERLAYS: readonly GraphOverlay[] = [];

interface OverlayGroup {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string | null;
  readonly linkedServiceIds: readonly string[];
}

/**
 * Places risk / blocker satellites near the centroid of the services they relate
 * to, with dashed connectors to each one. Satellites stack sideways when several
 * land on the same spot. Selection dims everything not tied to the active node.
 */
function buildOverlayLayer(
  groups: readonly OverlayGroup[],
  kind: OverlayKind,
  servicePos: Map<string, { x: number; y: number }>,
  selectedServiceId: string | null,
): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const slots = new Map<string, number>();
  const dy = kind === "risk" ? -170 : 170;
  const color = kind === "risk" ? "var(--danger)" : "var(--warning)";

  for (const group of groups) {
    const positions = group.linkedServiceIds
      .map((id) => servicePos.get(id))
      .filter((position): position is { x: number; y: number } =>
        Boolean(position),
      );
    if (positions.length === 0) continue;

    const cx =
      positions.reduce((sum, p) => sum + p.x + NODE_W / 2, 0) /
      positions.length;
    const cy =
      positions.reduce((sum, p) => sum + p.y + NODE_H / 2, 0) /
      positions.length;
    const slotKey = `${Math.round(cx / 48)}:${Math.round((cy + dy) / 48)}`;
    const slot = slots.get(slotKey) ?? 0;
    slots.set(slotKey, slot + 1);

    const nodeId = `${kind}-${group.id}`;
    const dimmed =
      selectedServiceId !== null &&
      !group.linkedServiceIds.includes(selectedServiceId);

    nodes.push({
      id: nodeId,
      type: "overlay",
      position: { x: cx - OVERLAY_W / 2 + slot * (OVERLAY_W + 16), y: cy + dy },
      draggable: false,
      selectable: false,
      zIndex: 5,
      data: {
        kind,
        title: group.title,
        subtitle: group.subtitle,
        dimmed,
      } satisfies OverlayNodeData,
    });

    for (const sid of group.linkedServiceIds) {
      if (!servicePos.has(sid)) continue;
      const edgeDimmed =
        selectedServiceId !== null && sid !== selectedServiceId;
      edges.push({
        id: `${nodeId}--${sid}`,
        source: nodeId,
        target: sid,
        type: "straight",
        zIndex: 4,
        style: {
          stroke: color,
          strokeWidth: 1.25,
          strokeDasharray: "5 4",
          opacity: edgeDimmed ? 0.12 : 0.5,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color,
          width: 12,
          height: 12,
        },
      });
    }
  }

  return { nodes, edges };
}

/**
 * Right-hand detail panel for the service selected on the dependency graph.
 * Shows read-only service facts (status, provider, owner, risks) plus its
 * inbound dependencies, and can switch into an inline edit mode backed by
 * `ServiceEditForm` when the plan is not yet approved.
 */
function ServiceInspector({
  approved,
  dependencyEdges,
  eventId,
  onClose,
  planId,
  riskNames,
  selectedServiceId,
  service,
  serviceOptions,
  capability,
  capabilityOptions,
}: {
  readonly approved: boolean;
  readonly dependencyEdges: readonly PlanningDependencyEdge[];
  readonly eventId: string;
  readonly onClose: () => void;
  readonly planId: string | undefined;
  readonly riskNames: readonly string[];
  readonly selectedServiceId: string | null;
  readonly service: PlanningServiceNode;
  readonly serviceOptions: readonly ServiceOption[];
  readonly capability: PlanningCapabilityNode | null;
  readonly capabilityOptions: readonly CapabilityOption[];
}) {
  const [editing, setEditing] = useState(false);
  const updateService = useUpdateServiceRequirementMutation(eventId, planId);
  const addDependency = useAddPlanningDependencyMutation(eventId, planId);
  const removeDependency = useRemovePlanningDependencyMutation(eventId, planId);
  const canEdit = !approved;
  const saving =
    updateService.isPending ||
    addDependency.isPending ||
    removeDependency.isPending;
  const inboundDependencies = dependencyEdges.filter(
    (edge) => edge.toId === service.id,
  );

  // Selecting a different service node must drop any in-flight edit so the form
  // never persists one service's draft against another's id.
  useEffect(() => setEditing(false), [selectedServiceId]);

  return (
    <aside className="flex h-full w-96 shrink-0 flex-col border-l border-border bg-surface">
      <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <p className="text-foreground-muted text-xs font-medium">
            Service insight
          </p>
          <p className="mt-1 truncate text-sm font-semibold text-foreground">
            {service.label}
          </p>
        </div>
        <ActionButton
          type="button"
          ariaLabel="Close inspector"
          onClick={onClose}
          size="icon"
          variant="ghost"
          isIconOnly
          icon={<Icon name="CloseCircle" size={16} />}
        />
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-3 text-xs">
        {editing ? (
          <ServiceEditForm
            values={{
              serviceName: service.label,
              category: service.category,
              description: service.description ?? "",
              riskIfMissing: service.riskIfMissing ?? "",
              status: service.status,
              priority: service.priority as Priority,
              timing: service.timing,
              capabilityType: service.capabilityType,
              owner: service.owner,
              provider: service.provider,
              scope: service.scope,
              requirements: service.requirements,
              deliverables: service.deliverables,
              acceptanceCriteria: service.acceptanceCriteria,
              constraints: service.constraints,
              timingDetails: service.timingDetails,
              serviceDependencies: service.serviceDependencies,
              newDependency: null,
            }}
            services={serviceOptions}
            capabilities={capabilityOptions}
            saving={saving}
            onCancel={() => setEditing(false)}
            onSave={(values) => {
              updateService.mutate(
                {
                  serviceRequirementId: service.id,
                  fields: {
                    ...toServiceUpdateFields(values),
                    expectedVersion: service.version,
                  },
                },
                {
                  onSuccess: () => {
                    if (!values.newDependency) {
                      setEditing(false);
                      feedback.success(`${service.label} updated`);
                      return;
                    }
                    addDependency.mutate(
                      {
                        eventId,
                        data: {
                          upstreamServiceId:
                            values.newDependency.upstreamServiceId,
                          downstreamServiceId: service.id,
                          dependencyType: values.newDependency
                            .dependencyType as DependencyType,
                          isBlocking:
                            values.newDependency.criticality !== "MEDIUM",
                          lagDays: 0,
                          critical:
                            values.newDependency.criticality === "CRITICAL",
                          reason: values.newDependency.reason,
                        },
                      },
                      {
                        onSuccess: () => {
                          setEditing(false);
                          feedback.success(`${service.label} updated`);
                        },
                        // The service saved but its new dependency did not.
                        onError: (dependencyError) =>
                          feedback.error(
                            dependencyError,
                            "The service saved but its dependency could not be added.",
                          ),
                      },
                    );
                  },
                  onError: (updateError) =>
                    feedback.error(updateError, "Unable to save the service."),
                },
              );
            }}
          />
        ) : (
          <>
            <dl className="space-y-3 text-foreground-muted">
              {service.serviceCode && (
                <InspectorRow label="Code" value={service.serviceCode} mono />
              )}
              <InspectorRow label="Status" value={humanize(service.status)} />
              <InspectorRow
                label="Priority"
                value={humanize(service.priority)}
              />
              <InspectorRow
                label="Progress"
                value={`${service.progressPercent ?? 0}%`}
                mono
              />
              <InspectorRow
                label="Capability"
                value={capability?.name ?? "Unassigned"}
              />
              <InspectorRow
                label="Provider"
                value={service.provider?.providerName ?? "No provider"}
              />
              <InspectorRow
                label="Owner"
                value={service.owner?.ownerName ?? "Unassigned"}
              />
              <InspectorRow label="Timing" value={humanize(service.timing)} />
              <InspectorRow
                label="Required phase"
                value={humanize(service.requiredPhase)}
              />
              <InspectorRow
                label="Missing requirements"
                value={String(service.missingFieldIds.length)}
              />
              {riskNames.length > 0 && (
                <div>
                  <dt className="text-foreground-muted text-xs font-medium">
                    Risks
                  </dt>
                  <dd className="mt-1 space-y-1 text-foreground">
                    {riskNames.map((name) => (
                      <p key={name}>{name}</p>
                    ))}
                  </dd>
                </div>
              )}
              {service.description && (
                <InspectorRow label="Description" value={service.description} />
              )}
            </dl>
            <div className="mt-5 border-t border-border pt-4">
              <p className="text-foreground-muted text-xs font-medium">
                Dependencies
              </p>
              {inboundDependencies.length > 0 ? (
                <div className="mt-2 space-y-2">
                  {inboundDependencies.map((edge) => (
                    <div
                      key={edge.id}
                      className="rounded-md border border-border bg-surface-subtle p-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-foreground">
                            Depends on {edge.fromNode}
                          </p>
                          <p className="mt-0.5 text-xs text-foreground-muted">
                            {edge.dependencyType} · {humanize(edge.criticality)}
                          </p>
                        </div>
                        {canEdit ? (
                          <ActionButton
                            ariaLabel={`Remove dependency on ${edge.fromNode}`}
                            isDisabled={saving}
                            onClick={() =>
                              removeDependency.mutate({
                                eventId,
                                dependencyId: edge.id,
                              })
                            }
                            size="sm"
                            type="button"
                            variant="ghost"
                          >
                            Remove
                          </ActionButton>
                        ) : null}
                      </div>
                      {edge.reason ? (
                        <p className="mt-1 text-xs leading-snug text-foreground-muted">
                          {edge.reason}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-xs text-foreground-muted">
                  No service dependencies are connected yet.
                </p>
              )}
            </div>
            {canEdit && (
              <div className="mt-4 flex justify-end">
                <ActionButton
                  type="button"
                  variant="primaryOutline"
                  size="sm"
                  onClick={() => setEditing(true)}
                >
                  Edit
                </ActionButton>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

function InspectorRow({
  label,
  value,
  mono,
}: {
  readonly label: string;
  readonly value: string;
  readonly mono?: boolean;
}) {
  return (
    <div>
      <dt className="text-foreground-muted text-xs font-medium">{label}</dt>
      <dd
        className={
          mono
            ? "mt-1 font-mono tabular-nums text-foreground"
            : "mt-1 text-foreground"
        }
      >
        {value}
      </dd>
    </div>
  );
}

interface PlanningGraphProperties {
  readonly eventId: string;
  /** How service nodes are grouped and emphasised. Defaults to "capability". */
  readonly arrangement?: GraphArrangement;
  /** Direction of dependency flow / lane stacking. Defaults to "LR". */
  readonly orientation?: GraphOrientation;
  /** Relationship layers (risks, blockers) drawn over the service layout. */
  readonly overlays?: readonly GraphOverlay[];
  /** Optional fallback link target when there are no services in the plan yet. */
  readonly emptyHref?: string;
}

export function PlanningGraph({
  arrangement = "capability",
  emptyHref,
  eventId,
  orientation = "LR",
  overlays = NO_OVERLAYS,
}: PlanningGraphProperties) {
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(
    null,
  );

  // A node selected in one arrangement may sit somewhere unrelated in the next;
  // reset selection so the inspector + emphasis stay coherent.
  useEffect(() => setSelectedServiceId(null), [arrangement]);

  // Auto-select a node when arriving via ?node=<serviceCode> deep-link.
  // Runs whenever the param changes so each rail risk link highlights the correct node.
  const searchParams = useSearchParams();
  const deepLinkCode = searchParams?.get("node") ?? null;
  useEffect(() => {
    if (!deepLinkCode || !snapshotQuery.data) return;
    const lookup = buildServiceLookup(snapshotQuery.data.serviceGraph.nodes);
    const id = lookup.get(deepLinkCode);
    if (id) setSelectedServiceId(id);
  }, [deepLinkCode, snapshotQuery.data]);

  const snapshot = snapshotQuery.data;

  const {
    hasCriticalPath,
    reactFlowEdges,
    reactFlowNodes,
    riskNamesByService,
    selectedService,
    capabilityByKey,
  } = useMemo(() => {
    if (!snapshot) {
      return {
        hasCriticalPath: false,
        reactFlowNodes: [] as Node[],
        reactFlowEdges: [] as Edge[],
        selectedService: null as PlanningServiceNode | null,
        capabilityByKey: new Map<string, PlanningCapabilityNode>(),
        riskNamesByService: new Map<string, readonly string[]>(),
      };
    }

    const schedule = buildSchedule(snapshot, new Date());
    const criticalServiceIds =
      schedule?.criticalServiceIds ?? new Set<string>();
    const criticalEdgeIds = schedule?.criticalEdgeIds ?? new Set<string>();

    const {
      laneLayouts,
      serviceLayouts,
      serviceEdges,
      pathNodeIds,
      pathEdgeIds,
    } = buildArranged(
      snapshot,
      arrangement,
      orientation,
      criticalServiceIds,
      criticalEdgeIds,
    );

    // Plan-generation links reference services by code/label; resolve to node ids.
    const serviceLookup = buildServiceLookup(snapshot.serviceGraph.nodes);
    const resolveServiceIds = (ids: readonly string[]): string[] =>
      ids
        .map((id) => serviceLookup.get(id))
        .filter((id): id is string => Boolean(id));

    const riskByService = new Map<
      string,
      { count: number; worst: RiskImpact | null; names: string[] }
    >();
    snapshot.riskGraph.nodes.forEach((risk) => {
      resolveServiceIds(risk.linkedServiceIds).forEach((sid) => {
        const cur = riskByService.get(sid) ?? {
          count: 0,
          worst: null,
          names: [],
        };
        cur.count += 1;
        const worst = pickWorstImpact([
          ...(cur.worst ? [cur.worst] : []),
          risk.impact,
        ]);
        cur.worst = worst;
        cur.names.push(risk.risk);
        riskByService.set(sid, cur);
      });
    });

    // A single key now. This used to be keyed by both id and code, because a
    // service referenced its lane by either its UUID or its slug and a
    // single-key lookup would read as "Unassigned" in the inspector. A
    // capability is one enum value on both sides, so that whole class of miss
    // is gone.
    const capabilities = new Map<string, PlanningCapabilityNode>();
    snapshot.capabilities.forEach((node) => {
      capabilities.set(node.capability, node);
    });

    const related = new Set<string>();
    if (selectedServiceId) {
      related.add(selectedServiceId);
      serviceEdges.forEach((edge) => {
        if (edge.source === selectedServiceId) related.add(edge.target);
        if (edge.target === selectedServiceId) related.add(edge.source);
      });
    }

    // Blockers overlay: derive not-ready services from fields that always exist
    // (provider, owner, scoping status) — no missing-field link data required.
    const blockersActive = overlays.includes("blockers");
    const blockedReasonById = new Map<string, string>();
    if (blockersActive) {
      snapshot.serviceGraph.nodes.forEach((service) => {
        const reasons = serviceBlockReasons(service);
        if (reasons.length > 0)
          blockedReasonById.set(service.id, reasons.join(" · "));
      });
    }
    const blockedIds = new Set(blockedReasonById.keys());

    const laneNodes: Node[] = laneLayouts.map((lane) => ({
      id: `lane-${lane.id}`,
      type: "lane",
      position: { x: lane.left, y: lane.top },
      draggable: false,
      selectable: false,
      focusable: false,
      zIndex: -1,
      data: {
        name: lane.name,
        serviceCount: lane.serviceCount,
        ownerRole: lane.ownerRole,
        width: lane.width,
        height: lane.height,
        orientation,
      } satisfies LaneNodeData,
    }));

    const serviceNodes: Node[] = serviceLayouts.map((layout) => {
      const riskSummary = riskByService.get(layout.service.id);
      return {
        id: layout.service.id,
        type: "service",
        position: { x: layout.x, y: layout.y },
        draggable: false,
        data: {
          serviceCode: layout.service.serviceCode,
          label: layout.service.label,
          status: layout.service.status,
          providerName: layout.service.provider?.providerName ?? null,
          ownerName: layout.service.owner?.ownerName ?? null,
          missingFieldCount: layout.service.missingFieldIds.length,
          riskCount: riskSummary?.count ?? 0,
          worstRiskImpact: riskSummary?.worst ?? null,
          progressPercent: layout.service.progressPercent,
          focus: focusForService(
            layout.service.id,
            selectedServiceId,
            related,
            pathNodeIds,
            blockedIds,
            blockersActive,
          ),
          orientation,
          blocked: blockedReasonById.has(layout.service.id),
          blockedReason: blockedReasonById.get(layout.service.id) ?? null,
        } satisfies PlanningGraphNodeData,
      };
    });

    const hasPathEmphasis = pathEdgeIds.size > 0;
    const edges: Edge[] = serviceEdges.map((edge) => {
      const criticality = edge.criticality?.toUpperCase() ?? "";
      const isCritical = criticality === "CRITICAL" || criticality === "HIGH";
      const selectionHit =
        !!selectedServiceId &&
        (edge.source === selectedServiceId ||
          edge.target === selectedServiceId);
      const onPath = !selectedServiceId && pathEdgeIds.has(edge.id);
      const isHighlighted = selectionHit || onPath;
      const isDimmed =
        (!!selectedServiceId && !selectionHit) ||
        (!selectedServiceId && hasPathEmphasis && !onPath);
      const stroke = isHighlighted
        ? "var(--primary)"
        : isCritical
          ? "var(--danger)"
          : "var(--foreground-muted)";
      return {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        type: "smoothstep",
        animated: isHighlighted && isCritical,
        style: {
          stroke,
          strokeWidth: isHighlighted ? 2.5 : isCritical ? 2 : 1.5,
          opacity: isDimmed ? 0.2 : 1,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: stroke,
        },
      };
    });

    const namesByService = new Map<string, readonly string[]>();
    riskByService.forEach((value, key) => namesByService.set(key, value.names));

    // Overlay layers reuse the resolved service positions to anchor satellites.
    const servicePos = new Map<string, { x: number; y: number }>();
    serviceLayouts.forEach((layout) =>
      servicePos.set(layout.service.id, { x: layout.x, y: layout.y }),
    );

    const overlayNodes: Node[] = [];
    const overlayEdges: Edge[] = [];

    if (overlays.includes("risks")) {
      const riskGroups: OverlayGroup[] = snapshot.riskGraph.nodes
        .map((risk) => ({
          id: risk.id,
          title: risk.risk,
          subtitle: `${humanize(risk.impact)} impact · ${humanize(risk.likelihood)} likelihood`,
          linkedServiceIds: resolveServiceIds(risk.linkedServiceIds),
        }))
        .filter((group) => group.linkedServiceIds.length > 0);
      const layer = buildOverlayLayer(
        riskGroups,
        "risk",
        servicePos,
        selectedServiceId,
      );
      overlayNodes.push(...layer.nodes);
      overlayEdges.push(...layer.edges);
    }
    // Blockers are rendered as a per-card "Blocked" badge + readiness lens above,
    // not as satellites, so there is nothing to add to the overlay node/edge sets.

    return {
      hasCriticalPath: pathNodeIds.size > 0,
      reactFlowNodes: [...laneNodes, ...serviceNodes, ...overlayNodes],
      reactFlowEdges: [...edges, ...overlayEdges],
      selectedService:
        snapshot.serviceGraph.nodes.find((s) => s.id === selectedServiceId) ??
        null,
      capabilityByKey: capabilities,
      riskNamesByService: namesByService,
    };
  }, [snapshot, selectedServiceId, arrangement, orientation, overlays]);

  // Keep the last inspector payload mounted while the panel collapses so its
  // content does not blank out mid-transition.
  const lastInspector = useRef<{
    service: PlanningServiceNode;
    riskNames: readonly string[];
    capability: PlanningCapabilityNode | null;
  } | null>(null);
  if (selectedService) {
    lastInspector.current = {
      service: selectedService,
      riskNames: riskNamesByService.get(selectedService.id) ?? [],
      capability: selectedService.capabilityType
        ? (capabilityByKey.get(selectedService.capabilityType) ?? null)
        : null,
    };
  }
  const inspector = lastInspector.current;

  // Editing is locked once the plan is approved. The options key on the
  // capability enum itself, which is the same value the server stores — there is
  // no id/slug space left to round-trip between.
  const approved = snapshot?.overview.status === "PLANNING_APPROVED";
  const planId = snapshot?.overview.planId;
  const capabilityOptions = useMemo<readonly CapabilityOption[]>(
    () =>
      (snapshot?.capabilities ?? []).map((node) => ({
        id: node.capability,
        label: node.name,
      })),
    [snapshot],
  );
  const serviceOptions = useMemo<readonly ServiceOption[]>(
    () =>
      (snapshot?.serviceGraph.nodes ?? [])
        .filter((service) => service.id !== selectedServiceId)
        .map((service) => ({
          id: service.id,
          label: service.label,
        })),
    [snapshot, selectedServiceId],
  );

  if (snapshotQuery.isLoading) return <LoadingPanel />;
  if (snapshotQuery.isError || !snapshot) {
    return (
      <ErrorPanel
        fallbackHref={
          emptyHref ??
          `/events/${eventId}/coordination/master-plan?view=dependencies`
        }
      />
    );
  }
  if (snapshot.serviceGraph.nodes.length === 0) {
    return (
      <EmptyPanel
        fallbackHref={
          emptyHref ??
          `/events/${eventId}/coordination/master-plan?view=dependencies`
        }
      />
    );
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1">
      <div className="relative min-h-0 flex-1 bg-surface">
        <ReactFlow
          edges={reactFlowEdges}
          fitView
          fitViewOptions={{ maxZoom: 0.9, minZoom: 0.55, padding: 0.2 }}
          key={`${arrangement}-${orientation}`}
          maxZoom={1.4}
          minZoom={0.3}
          nodes={reactFlowNodes}
          nodesConnectable={false}
          nodesDraggable={false}
          nodeTypes={nodeTypes}
          onNodeClick={(_event, node) => {
            if (node.type === "service") {
              setSelectedServiceId(
                node.id === selectedServiceId ? null : node.id,
              );
            }
          }}
          onPaneClick={() => setSelectedServiceId(null)}
          panOnScroll
          proOptions={{ hideAttribution: true }}
          zoomOnPinch
          zoomOnScroll={false}
        >
          <Background gap={20} size={1} variant={BackgroundVariant.Dots} />
          <Controls position="bottom-right" showInteractive={false} />
          {arrangement === "critical-path" && (
            <Panel position="top-left">
              <div className="flex items-center gap-2 rounded-md border border-border bg-surface/90 px-3 py-1.5 text-xs text-foreground-muted backdrop-blur">
                <span className="inline-block h-0.5 w-5 rounded-full bg-primary" />
                {hasCriticalPath
                  ? "Longest critical dependency chain"
                  : "No dependency chain to highlight"}
              </div>
            </Panel>
          )}
        </ReactFlow>
      </div>

      <div
        aria-hidden={!selectedService}
        className={cn(
          "h-full shrink-0 overflow-hidden transition-[width] duration-300 ease-out motion-reduce:transition-none",
          selectedService
            ? "absolute inset-0 z-20 w-full sm:static sm:w-96"
            : "w-0",
        )}
      >
        {inspector && (
          <ServiceInspector
            approved={approved}
            dependencyEdges={snapshot?.dependencyGraph.edges ?? []}
            eventId={eventId}
            onClose={() => setSelectedServiceId(null)}
            planId={planId}
            riskNames={inspector.riskNames}
            selectedServiceId={selectedServiceId}
            service={inspector.service}
            serviceOptions={serviceOptions}
            capability={inspector.capability}
            capabilityOptions={capabilityOptions}
          />
        )}
      </div>
    </div>
  );
}

function LoadingPanel() {
  return (
    <div className="flex flex-1 flex-col gap-3 bg-surface p-6">
      <div className="flex items-center gap-3 text-xs text-foreground-muted">
        <span className="inline-block size-3 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        Loading planning snapshot…
      </div>
      <LoadingSkeleton className="h-8 w-72" />
      <LoadingSkeleton className="min-h-0 flex-1 rounded-lg" />
    </div>
  );
}

function ErrorPanel({ fallbackHref }: { readonly fallbackHref: string }) {
  return (
    <div className="flex flex-1 items-center justify-center bg-surface p-8">
      <EmptyState
        className="max-w-md border border-dashed border-border bg-surface"
        title="Planning snapshot unavailable"
        description="The planning dashboard snapshot could not be loaded for this event. The plan may not be generated yet, or the request failed."
        actions={
          <ActionButton type="button" variant="outline" href={fallbackHref}>
            Back to planning
          </ActionButton>
        }
      />
    </div>
  );
}

function EmptyPanel({ fallbackHref }: { readonly fallbackHref: string }) {
  return (
    <div className="flex flex-1 items-center justify-center bg-surface p-8">
      <EmptyState
        className="max-w-lg border border-dashed border-border bg-surface"
        title="No services in this plan yet"
        description="Generate or add services to this plan before viewing the dependency graph."
        actions={
          <ActionButton type="button" variant="outline" href={fallbackHref}>
            Back to planning
          </ActionButton>
        }
      />
    </div>
  );
}
