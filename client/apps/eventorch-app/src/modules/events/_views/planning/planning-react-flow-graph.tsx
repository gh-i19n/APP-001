"use client";

import {
  Background,
  BackgroundVariant,
  ConnectionLineType,
  Controls,
  MarkerType,
  ReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeTypes,
} from "@xyflow/react";
import { useTheme } from "next-themes";
import { useMemo } from "react";

import type { PlanningGraphMode } from "../../types/orchestration";
import type { PlanningSnapshot } from "../../types/planning-snapshot";
import {
  EventGraphNodeComponent,
  ServiceGraphNodeComponent,
  type EventGraphNode,
  type GraphNodeFocusState,
  type ServiceGraphNode,
} from "./service-graph-node";

export type GraphFocusMode =
  | "all"
  | "blocked"
  | "critical"
  | "independent"
  | "ready";

export type GraphSelection =
  | { readonly type: "review" }
  | { readonly type: "service"; readonly id: string }
  | { readonly type: "dependency"; readonly id: string };

interface PlanningReactFlowGraphProperties {
  readonly snapshot: PlanningSnapshot;
  readonly mode: PlanningGraphMode;
  readonly focusMode: GraphFocusMode;
  readonly isMutating: boolean;
  readonly onConnect: (connection: Connection) => void;
  readonly onDeleteEdge: (dependencyId: string) => void;
  readonly onSelectDependency: (dependencyId: string) => void;
  readonly onSelectService: (serviceId: string) => void;
  readonly selection: GraphSelection;
}

const eventNodeId = "event-plan-root";
const nodeTypes: NodeTypes = {
  eventNode: EventGraphNodeComponent,
  serviceNode: ServiceGraphNodeComponent,
};

const laneOrder = ["PRE_EVENT", "EVENT_DAY", "HYBRID", "POST_EVENT"] as const;
const graphStartX = 560;
const graphStartY = 90;
const graphColumnGap = 520;
const graphRowGap = 300;
const criticalEdgeColor = "var(--error)";
const dependencyEdgeColor = "var(--warning)";
const selectedEdgeColor = "var(--primary)";

function resolveColorMode(theme: string | undefined) {
  if (theme === "light" || theme === "dark") return theme;
  return "system";
}

function incomingCount(snapshot: PlanningSnapshot, serviceId: string) {
  return snapshot.dependencies.filter(
    (edge) => edge.targetServiceId === serviceId,
  ).length;
}

function outgoingCount(snapshot: PlanningSnapshot, serviceId: string) {
  return snapshot.dependencies.filter(
    (edge) => edge.sourceServiceId === serviceId,
  ).length;
}

function dependencyById(snapshot: PlanningSnapshot, dependencyId: string) {
  return snapshot.dependencies.find((dependency) => dependency.id === dependencyId);
}

function directDependencyIds(snapshot: PlanningSnapshot, serviceId: string) {
  return snapshot.dependencies
    .filter(
      (dependency) =>
        dependency.sourceServiceId === serviceId ||
        dependency.targetServiceId === serviceId,
    )
    .map((dependency) => dependency.id);
}

function focusServiceIds(snapshot: PlanningSnapshot, focusMode: GraphFocusMode) {
  const ids = new Set<string>();

  if (focusMode === "all") {
    snapshot.services.forEach((service) => ids.add(service.id));
    return ids;
  }

  if (focusMode === "blocked") {
    snapshot.services
      .filter((service) => service.blocked)
      .forEach((service) => {
        ids.add(service.id);
        service.blockedReasons.forEach((reason) => {
          if (reason.sourceServiceId) ids.add(reason.sourceServiceId);
        });
      });
    return ids;
  }

  if (focusMode === "critical") {
    snapshot.dependencies
      .filter((dependency) => dependency.critical)
      .forEach((dependency) => {
        ids.add(dependency.sourceServiceId);
        ids.add(dependency.targetServiceId);
      });
    return ids;
  }

  if (focusMode === "independent") {
    snapshot.services
      .filter(
        (service) =>
          incomingCount(snapshot, service.id) === 0 &&
          outgoingCount(snapshot, service.id) === 0,
      )
      .forEach((service) => ids.add(service.id));
    return ids;
  }

  snapshot.services
    .filter((service) => service.serviceReady)
    .forEach((service) => ids.add(service.id));
  return ids;
}

function selectedServiceIds(
  snapshot: PlanningSnapshot,
  selection: GraphSelection,
) {
  const ids = new Set<string>();

  if (selection.type === "service") {
    ids.add(selection.id);
    snapshot.dependencies
      .filter(
        (dependency) =>
          dependency.sourceServiceId === selection.id ||
          dependency.targetServiceId === selection.id,
      )
      .forEach((dependency) => {
        ids.add(dependency.sourceServiceId);
        ids.add(dependency.targetServiceId);
      });
  }

  if (selection.type === "dependency") {
    const dependency = dependencyById(snapshot, selection.id);
    if (dependency) {
      ids.add(dependency.sourceServiceId);
      ids.add(dependency.targetServiceId);
    }
  }

  return ids;
}

function selectedDependencyIds(
  snapshot: PlanningSnapshot,
  selection: GraphSelection,
) {
  if (selection.type === "dependency") return new Set([selection.id]);
  if (selection.type === "service") {
    return new Set(directDependencyIds(snapshot, selection.id));
  }
  return new Set<string>();
}

function connectedServicePairIds(
  snapshot: PlanningSnapshot,
  selection: GraphSelection,
) {
  if (selection.type !== "service") return new Set<string>();
  return new Set(
    snapshot.dependencies
      .filter(
        (dependency) =>
          dependency.sourceServiceId === selection.id ||
          dependency.targetServiceId === selection.id,
      )
      .flatMap((dependency) => [
        dependency.sourceServiceId,
        dependency.targetServiceId,
      ]),
  );
}

function blockedSourceIds(snapshot: PlanningSnapshot) {
  const ids = new Set<string>();
  snapshot.services.forEach((service) => {
    service.blockedReasons.forEach((reason) => {
      if (reason.sourceServiceId) ids.add(reason.sourceServiceId);
    });
  });
  return ids;
}

function focusStateForService({
  focusIds,
  focusMode,
  selectedIds,
  selection,
  service,
  snapshot,
}: {
  readonly focusIds: Set<string>;
  readonly focusMode: GraphFocusMode;
  readonly selectedIds: Set<string>;
  readonly selection: GraphSelection;
  readonly service: PlanningSnapshot["services"][number];
  readonly snapshot: PlanningSnapshot;
}): GraphNodeFocusState {
  if (selection.type === "service" && service.id === selection.id) {
    return "selected";
  }
  if (selection.type === "dependency") {
    const dependency = dependencyById(snapshot, selection.id);
    if (dependency?.targetServiceId === service.id) return "blocked";
    if (dependency?.sourceServiceId === service.id) return "blocking";
  }
  if (selectedIds.has(service.id)) {
    return service.blocked ? "blocked" : "related";
  }
  if (focusMode !== "all") {
    if (focusIds.has(service.id)) {
      if (service.blocked) return "blocked";
      if (focusMode === "ready") return "ready";
      if (blockedSourceIds(snapshot).has(service.id)) return "blocking";
      return "related";
    }
    return "dimmed";
  }
  if (selection.type !== "review") return "dimmed";
  return "default";
}

function focusLabelForService(
  service: PlanningSnapshot["services"][number],
  focusState: GraphNodeFocusState,
) {
  if (focusState === "selected") return "Selected";
  if (focusState === "blocking") return "Needed first";
  if (focusState === "blocked") return "Blocked";
  if (focusState === "ready") return "Ready";
  if (focusState === "related") return service.blocked ? "Blocked" : "Connected";
  return null;
}

function rootServiceIds(snapshot: PlanningSnapshot) {
  const targets = new Set(
    snapshot.dependencies.map((edge) => edge.targetServiceId),
  );
  const roots = snapshot.services
    .filter((service) => !targets.has(service.id))
    .map((service) => service.id);

  return roots.length > 0
    ? roots
    : snapshot.services.map((service) => service.id);
}

function calculateServicePosition(
  snapshot: PlanningSnapshot,
  nodeId: string,
  mode: PlanningGraphMode,
) {
  const service = snapshot.services.find((item) => item.id === nodeId);
  const sortedServices = [...snapshot.services].sort(
    (left, right) => left.priority - right.priority,
  );
  const index = sortedServices.findIndex((item) => item.id === nodeId);
  const safeIndex = index >= 0 ? index : 0;

  if (mode === "timing") {
    const laneIndex = service ? laneOrder.indexOf(service.timing) : 0;
    const laneServices = sortedServices.filter(
      (item) => item.timing === service?.timing,
    );
    const laneItemIndex = laneServices.findIndex((item) => item.id === nodeId);
    return {
      x: graphStartX + (laneItemIndex >= 0 ? laneItemIndex : safeIndex) * graphColumnGap,
      y: graphStartY + (laneIndex >= 0 ? laneIndex : 0) * graphRowGap,
    };
  }

  if (mode === "provider") {
    const readinessLane = service?.serviceReady
      ? 0
      : service?.vendorAssigned
        ? 1
        : 2;
    const laneServices = sortedServices.filter((item) => {
      if (readinessLane === 0) return item.serviceReady;
      if (readinessLane === 1) return item.vendorAssigned && !item.serviceReady;
      return !item.vendorAssigned;
    });
    const laneItemIndex = laneServices.findIndex((item) => item.id === nodeId);
    return {
      x: graphStartX + (laneItemIndex >= 0 ? laneItemIndex : safeIndex) * graphColumnGap,
      y: graphStartY + readinessLane * graphRowGap,
    };
  }

  return {
    x: graphStartX + (safeIndex % 4) * graphColumnGap,
    y: graphStartY + Math.floor(safeIndex / 4) * graphRowGap,
  };
}

function buildNodes(
  snapshot: PlanningSnapshot,
  mode: PlanningGraphMode,
  focusMode: GraphFocusMode,
  selection: GraphSelection,
): Node[] {
  const focusIds = focusServiceIds(snapshot, focusMode);
  const selectionIds = selectedServiceIds(snapshot, selection);
  const eventFocusState: GraphNodeFocusState =
    focusMode === "all" && selection.type === "review" ? "default" : "dimmed";
  const eventNode: EventGraphNode = {
    id: eventNodeId,
    type: "eventNode",
    position: { x: 40, y: 80 },
    draggable: false,
    data: {
      label: snapshot.eventPlan.name,
      status: snapshot.eventPlan.status,
      serviceCount: snapshot.readiness.totalServices,
      serviceReadiness: snapshot.readiness.serviceReadyPercentage,
      focusState: eventFocusState,
    },
  };

  const serviceNodes: ServiceGraphNode[] = snapshot.services.map((service) => {
    const focusState = focusStateForService({
      focusIds,
      focusMode,
      selectedIds: selectionIds,
      selection,
      service,
      snapshot,
    });
    return {
      id: service.id,
      type: "serviceNode",
      position: calculateServicePosition(snapshot, service.id, mode),
      draggable: false,
      data: {
        label: service.label,
        timing: service.timing,
        display: service.display,
        priority: service.priority,
        incomingDependencies: incomingCount(snapshot, service.id),
        outgoingDependencies: outgoingCount(snapshot, service.id),
        blockedReasonCount: service.blockedReasons.length,
        focusState,
        focusLabel: focusLabelForService(service, focusState),
      },
    };
  });

  return [eventNode, ...serviceNodes];
}

function dependencyEdgeStyle({
  activeDependencyIds,
  connectedIds,
  edge,
  focusMode,
  focusServiceIds,
  selection,
}: {
  readonly activeDependencyIds: Set<string>;
  readonly connectedIds: Set<string>;
  readonly edge: PlanningSnapshot["graph"]["edges"][number];
  readonly focusMode: GraphFocusMode;
  readonly focusServiceIds: Set<string>;
  readonly selection: GraphSelection;
}) {
  const isActive = activeDependencyIds.has(edge.id);
  const isConnectedPath =
    connectedIds.has(edge.source) && connectedIds.has(edge.target);
  const isBlocking = edge.critical;
  const dependencyInFocus =
    focusServiceIds.has(edge.source) && focusServiceIds.has(edge.target);
  const shouldDim =
    (selection.type !== "review" && !isActive) ||
    (focusMode !== "all" && !dependencyInFocus);

  if (isActive || isConnectedPath) {
    return {
      stroke: selectedEdgeColor,
      strokeWidth: isActive ? 3.5 : 3,
      opacity: 1,
    };
  }
  if (shouldDim) {
    return {
      opacity: 0.24,
      strokeWidth: 1.5,
    };
  }
  if (isBlocking) {
    return {
      stroke: criticalEdgeColor,
      strokeWidth: 3,
      opacity: 1,
    };
  }
  return {
    stroke: dependencyEdgeColor,
    strokeWidth: 2,
    opacity: 0.9,
  };
}

function dependencyMarkerColor({
  activeDependencyIds,
  connectedIds,
  edge,
}: {
  readonly activeDependencyIds: Set<string>;
  readonly connectedIds: Set<string>;
  readonly edge: PlanningSnapshot["graph"]["edges"][number];
}) {
  const isActive = activeDependencyIds.has(edge.id);
  const isConnectedPath =
    connectedIds.has(edge.source) && connectedIds.has(edge.target);

  if (isActive || isConnectedPath) return selectedEdgeColor;
  return edge.critical ? criticalEdgeColor : dependencyEdgeColor;
}

function buildEdges(
  snapshot: PlanningSnapshot,
  focusMode: GraphFocusMode,
  selection: GraphSelection,
): Edge[] {
  const focusIds = focusServiceIds(snapshot, focusMode);
  const activeDependencyIds = selectedDependencyIds(snapshot, selection);
  const connectedIds = connectedServicePairIds(snapshot, selection);
  const dimRequirementEdges =
    focusMode !== "all" || selection.type !== "review";
  const requirementEdges: Edge[] = rootServiceIds(snapshot).map(
    (serviceId) => ({
      id: `${eventNodeId}-${serviceId}`,
      source: eventNodeId,
      target: serviceId,
      label: "requires",
      selectable: false,
      type: "smoothstep",
      style: {
        strokeDasharray: "6 6",
        stroke: "var(--muted-foreground)",
        strokeWidth: 1.5,
        opacity: dimRequirementEdges && !focusIds.has(serviceId) ? 0.2 : 0.7,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: "var(--muted-foreground)",
      },
    }),
  );

  const dependencyEdges: Edge[] = snapshot.graph.edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    label: edge.label,
    animated: edge.critical,
    labelBgBorderRadius: 6,
    labelBgPadding: [8, 4],
    labelBgStyle: {
      fill: edge.critical ? "var(--error-50)" : "var(--background)",
      fillOpacity: 0.95,
    },
    labelStyle: {
      fill: edge.critical ? criticalEdgeColor : "var(--foreground)",
      fontSize: 12,
      fontWeight: edge.critical ? 700 : 600,
    },
    type: "smoothstep",
    markerEnd: {
      type: MarkerType.ArrowClosed,
      color: dependencyMarkerColor({
        activeDependencyIds,
        connectedIds,
        edge,
      }),
    },
    style: dependencyEdgeStyle({
      activeDependencyIds,
      connectedIds,
      edge,
      focusMode,
      focusServiceIds: focusIds,
      selection,
    }),
    data: {
      reason: edge.reason,
      critical: edge.critical,
    },
  }));

  return [...requirementEdges, ...dependencyEdges];
}

export function PlanningReactFlowGraph({
  snapshot,
  mode,
  focusMode,
  isMutating,
  onConnect,
  onDeleteEdge,
  onSelectDependency,
  onSelectService,
  selection,
}: PlanningReactFlowGraphProperties) {
  const nodes = useMemo(
    () => buildNodes(snapshot, mode, focusMode, selection),
    [focusMode, mode, selection, snapshot],
  );
  const edges = useMemo(
    () => buildEdges(snapshot, focusMode, selection),
    [focusMode, selection, snapshot],
  );
  const { theme } = useTheme();

  return (
    <ReactFlow
      colorMode={resolveColorMode(theme)}
      connectionLineType={ConnectionLineType.SmoothStep}
      deleteKeyCode={isMutating ? null : ["Backspace", "Delete"]}
      edges={edges}
      fitView
      fitViewOptions={{ padding: 0.2 }}
      maxZoom={1.35}
      minZoom={0.25}
      nodes={nodes}
      nodesDraggable={false}
      nodeTypes={nodeTypes}
      onConnect={onConnect}
      onEdgeClick={(_event, edge) => {
        if (!edge.id.startsWith(eventNodeId)) {
          onSelectDependency(edge.id);
        }
      }}
      onEdgesDelete={(deletedEdges) => {
        deletedEdges
          .filter((edge) => !edge.id.startsWith(eventNodeId))
          .forEach((edge) => onDeleteEdge(edge.id));
      }}
      onNodeClick={(_event, node) => {
        if (node.type === "serviceNode") {
          onSelectService(node.id);
        }
      }}
      panOnScroll
      selectionOnDrag
    >
      <Background gap={20} size={1} variant={BackgroundVariant.Dots} />
      <Controls position="bottom-right" showInteractive={false} />
      {/*<MiniMap pannable position="bottom-right" zoomable />*/}
    </ReactFlow>
  );
}
