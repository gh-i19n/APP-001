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
  type ServiceGraphNode,
} from "./service-graph-node";

interface PlanningReactFlowGraphProperties {
  readonly snapshot: PlanningSnapshot;
  readonly mode: PlanningGraphMode;
  readonly isMutating: boolean;
  readonly onConnect: (connection: Connection) => void;
  readonly onDeleteEdge: (dependencyId: string) => void;
  readonly onSelectDependency: (dependencyId: string) => void;
  readonly onSelectService: (serviceId: string) => void;
}

const eventNodeId = "event-plan-root";
const nodeTypes: NodeTypes = {
  eventNode: EventGraphNodeComponent,
  serviceNode: ServiceGraphNodeComponent,
};

const laneOrder = ["PRE_EVENT", "EVENT_DAY", "HYBRID", "POST_EVENT"] as const;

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
      x: 420 + (laneItemIndex >= 0 ? laneItemIndex : safeIndex) * 360,
      y: 80 + (laneIndex >= 0 ? laneIndex : 0) * 220,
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
      x: 420 + (laneItemIndex >= 0 ? laneItemIndex : safeIndex) * 360,
      y: 80 + readinessLane * 240,
    };
  }

  return {
    x: 420 + (safeIndex % 4) * 360,
    y: 80 + Math.floor(safeIndex / 4) * 220,
  };
}

function buildNodes(
  snapshot: PlanningSnapshot,
  mode: PlanningGraphMode,
): Node[] {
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
    },
  };

  const serviceNodes: ServiceGraphNode[] = snapshot.services.map((service) => ({
    id: service.id,
    type: "serviceNode",
    position: calculateServicePosition(snapshot, service.id, mode),
    data: {
      label: service.label,
      timing: service.timing,
      display: service.display,
      priority: service.priority,
      incomingDependencies: incomingCount(snapshot, service.id),
      outgoingDependencies: outgoingCount(snapshot, service.id),
      blockedReasonCount: service.blockedReasons.length,
    },
  }));

  return [eventNode, ...serviceNodes];
}

function buildEdges(snapshot: PlanningSnapshot): Edge[] {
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
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
      },
    }),
  );

  const dependencyEdges: Edge[] = snapshot.graph.edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    label: edge.label,
    animated: edge.critical,
    type: "smoothstep",
    markerEnd: {
      type: MarkerType.ArrowClosed,
    },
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
  isMutating,
  onConnect,
  onDeleteEdge,
  onSelectDependency,
  onSelectService,
}: PlanningReactFlowGraphProperties) {
  const nodes = useMemo(() => buildNodes(snapshot, mode), [mode, snapshot]);
  const edges = useMemo(() => buildEdges(snapshot), [snapshot]);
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
