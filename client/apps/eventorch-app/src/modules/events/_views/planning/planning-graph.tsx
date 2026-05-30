"use client";

import { Button } from "@eventorch/ui/components/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
  type NodeTypes,
} from "@xyflow/react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";

import { usePlanningDashboardSnapshotByEvent } from "../../hooks/use-corporate-plan";
import { humanize } from "../../lib/humanize";
import type {
  PlanningDashboardSnapshot,
  PlanningServiceNode,
  PlanningWorkstreamNode,
} from "../../types/corporate-planning";
import {
  PlanningGraphNodeComponent,
  type GraphNodeFocus,
  type PlanningGraphNodeData,
} from "./planning-graph-node";

const NODE_W = 256;
const NODE_H = 116;
const COL_GAP = 80;
const ROW_GAP = 28;
const LANE_LABEL_W = 220;
const LANE_PAD_X = 24;
const LANE_PAD_Y = 24;

type RiskImpact = NonNullable<PlanningGraphNodeData["worstRiskImpact"]>;

interface ServiceLayout {
  readonly service: PlanningServiceNode;
  readonly x: number;
  readonly y: number;
}

interface LaneLayout {
  readonly workstream: PlanningWorkstreamNode;
  readonly serviceCount: number;
  readonly top: number;
  readonly height: number;
  readonly width: number;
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
    if (value !== "LOW" && value !== "MEDIUM" && value !== "HIGH" && value !== "CRITICAL") {
      continue;
    }
    if (!worst || riskOrder[value] > riskOrder[worst]) worst = value;
  }
  return worst;
}

function resolveServiceEdges(snapshot: PlanningDashboardSnapshot) {
  const services = snapshot.serviceGraph.nodes;
  const serviceLookup = new Map<string, string>();
  services.forEach((service) => {
    serviceLookup.set(service.id, service.id);
    if (service.serviceCode) serviceLookup.set(service.serviceCode, service.id);
    if (service.label) serviceLookup.set(service.label, service.id);
  });

  const resolve = (idCandidate: string | null, nodeCandidate: string | null) => {
    if (idCandidate && serviceLookup.has(idCandidate)) return serviceLookup.get(idCandidate)!;
    if (nodeCandidate && serviceLookup.has(nodeCandidate)) return serviceLookup.get(nodeCandidate)!;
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
    .filter((edge): edge is { id: string; source: string; target: string; criticality: string } => edge !== null);
}

function buildLayout(snapshot: PlanningDashboardSnapshot) {
  const services = snapshot.serviceGraph.nodes;
  const serviceEdges = resolveServiceEdges(snapshot);
  const depths = computeDepths(
    services,
    serviceEdges.map((edge) => ({ fromId: edge.source, toId: edge.target })),
  );

  const workstreamKeys = new Set<string>();
  snapshot.workstreams.forEach((ws) => {
    workstreamKeys.add(ws.id);
    if (ws.code) workstreamKeys.add(ws.code);
  });
  const matchesWorkstream = (
    service: PlanningServiceNode,
    workstream: PlanningWorkstreamNode,
  ) => {
    if (!service.workstreamId) return false;
    return (
      service.workstreamId === workstream.id ||
      (workstream.code !== null && service.workstreamId === workstream.code)
    );
  };
  const orphanServiceIds = services
    .filter((service) => !service.workstreamId || !workstreamKeys.has(service.workstreamId))
    .map((service) => service.id);
  const orphanWorkstream: PlanningWorkstreamNode = {
    id: "__unassigned__",
    code: null,
    name: "Unassigned",
    description: "Services without a workstream",
    ownerRole: null,
    priority: "MEDIUM",
    serviceIds: orphanServiceIds,
    progressPercent: null,
    linkedRiskIds: [],
    maxRiskImpact: null,
  };
  const orderedWorkstreams: PlanningWorkstreamNode[] = [
    ...snapshot.workstreams,
    ...(orphanServiceIds.length > 0 ? [orphanWorkstream] : []),
  ];

  const serviceLayouts: ServiceLayout[] = [];
  const laneLayouts: LaneLayout[] = [];

  let laneTop = LANE_PAD_Y;
  const xOrigin = LANE_LABEL_W + LANE_PAD_X;

  for (const workstream of orderedWorkstreams) {
    const laneServices = services.filter((service) =>
      workstream.id === "__unassigned__"
        ? !service.workstreamId || !workstreamKeys.has(service.workstreamId)
        : matchesWorkstream(service, workstream),
    );
    if (laneServices.length === 0) continue;

    const sorted = [...laneServices].sort(
      (a, b) => (depths.get(a.id) ?? 0) - (depths.get(b.id) ?? 0),
    );

    const columnStack = new Map<number, number>();
    let maxStack = 0;
    sorted.forEach((service) => {
      const depth = depths.get(service.id) ?? 0;
      const stackIndex = columnStack.get(depth) ?? 0;
      columnStack.set(depth, stackIndex + 1);
      maxStack = Math.max(maxStack, stackIndex + 1);
      serviceLayouts.push({
        service,
        x: xOrigin + depth * (NODE_W + COL_GAP),
        y: laneTop + LANE_PAD_Y + stackIndex * (NODE_H + ROW_GAP),
      });
    });

    const maxDepth = Math.max(0, ...sorted.map((s) => depths.get(s.id) ?? 0));
    const laneHeight = LANE_PAD_Y * 2 + maxStack * NODE_H + (maxStack - 1) * ROW_GAP;
    const laneWidth = LANE_LABEL_W + LANE_PAD_X + (maxDepth + 1) * (NODE_W + COL_GAP);

    laneLayouts.push({
      workstream,
      serviceCount: laneServices.length,
      top: laneTop,
      height: laneHeight,
      width: laneWidth,
    });

    laneTop += laneHeight + LANE_PAD_Y;
  }

  return { laneLayouts, serviceLayouts, serviceEdges };
}

function focusForService(
  serviceId: string,
  selectedId: string | null,
  relatedIds: Set<string>,
): GraphNodeFocus {
  if (!selectedId) return "default";
  if (serviceId === selectedId) return "selected";
  if (relatedIds.has(serviceId)) return "related";
  return "dimmed";
}

interface LaneNodeData extends Record<string, unknown> {
  readonly name: string;
  readonly serviceCount: number;
  readonly ownerRole: string | null;
  readonly width: number;
  readonly height: number;
}

type LaneNode = Node<LaneNodeData, "lane">;

function LaneNodeComponent({ data }: NodeProps<LaneNode>) {
  return (
    <div
      className="pointer-events-none rounded-lg border border-dashed border-rule bg-eo-card/40"
      style={{ width: data.width, height: data.height }}
    >
      <div
        className="flex h-full flex-col gap-1 px-4 py-3"
        style={{ width: LANE_LABEL_W }}
      >
        <p className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase">
          {data.name}
        </p>
        {data.ownerRole ? (
          <p className="text-[10.5px] text-ink-5">{data.ownerRole}</p>
        ) : null}
        <p className="mt-auto text-[10.5px] text-ink-5">
          {data.serviceCount} service{data.serviceCount === 1 ? "" : "s"}
        </p>
      </div>
    </div>
  );
}

const nodeTypes: NodeTypes = {
  service: PlanningGraphNodeComponent,
  lane: LaneNodeComponent,
};

function ServiceInspector({
  onClose,
  riskNames,
  service,
  workstream,
}: {
  readonly onClose: () => void;
  readonly riskNames: readonly string[];
  readonly service: PlanningServiceNode;
  readonly workstream: PlanningWorkstreamNode | null;
}) {
  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-rule bg-eo-card">
      <header className="flex items-start justify-between gap-3 border-b border-rule px-4 py-3">
        <div className="min-w-0">
          <p className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase">
            Service insight
          </p>
          <p className="mt-1 truncate text-[13.5px] font-semibold text-ink">
            {service.label}
          </p>
        </div>
        <Button aria-label="Close inspector" onClick={onClose} size="icon" variant="ghost">
          <Icon name="X" size={16} />
        </Button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-3 text-[12.5px]">
        <dl className="space-y-3 text-ink-3">
          {service.serviceCode && (
            <InspectorRow label="Code" value={service.serviceCode} mono />
          )}
          <InspectorRow label="Status" value={humanize(service.status)} />
          <InspectorRow label="Priority" value={humanize(service.priority)} />
          <InspectorRow label="Progress" value={`${service.progressPercent ?? 0}%`} mono />
          <InspectorRow label="Workstream" value={workstream?.name ?? "Unassigned"} />
          <InspectorRow label="Provider" value={service.provider?.providerName ?? "No provider"} />
          <InspectorRow label="Owner" value={service.owner?.ownerName ?? "Unassigned"} />
          <InspectorRow label="Timing" value={humanize(service.timing)} />
          <InspectorRow label="Required phase" value={humanize(service.requiredPhase)} />
          <InspectorRow
            label="Missing requirements"
            value={String(service.missingFieldIds.length)}
          />
          {riskNames.length > 0 && (
            <div>
              <dt className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase">
                Risks
              </dt>
              <dd className="mt-1 space-y-1 text-ink">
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
      <dt className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase">
        {label}
      </dt>
      <dd className={mono ? "mt-1 font-mono tabular-nums text-ink" : "mt-1 text-ink"}>
        {value}
      </dd>
    </div>
  );
}

interface PlanningGraphProperties {
  readonly eventId: string;
  /** Optional fallback link target when there are no services in the plan yet. */
  readonly emptyHref?: string;
}

export function PlanningGraph({ eventId, emptyHref }: PlanningGraphProperties) {
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);

  const snapshot = snapshotQuery.data;

  const { reactFlowNodes, reactFlowEdges, selectedService, workstreamById, riskNamesByService } =
    useMemo(() => {
      if (!snapshot) {
        return {
          reactFlowNodes: [] as Node[],
          reactFlowEdges: [] as Edge[],
          selectedService: null as PlanningServiceNode | null,
          workstreamById: new Map<string, PlanningWorkstreamNode>(),
          riskNamesByService: new Map<string, readonly string[]>(),
        };
      }

      const { laneLayouts, serviceLayouts, serviceEdges } = buildLayout(snapshot);

      const riskByService = new Map<
        string,
        { count: number; worst: RiskImpact | null; names: string[] }
      >();
      snapshot.riskGraph.nodes.forEach((risk) => {
        risk.linkedServiceIds.forEach((sid) => {
          const cur = riskByService.get(sid) ?? { count: 0, worst: null, names: [] };
          cur.count += 1;
          const worst = pickWorstImpact([...(cur.worst ? [cur.worst] : []), risk.impact]);
          cur.worst = worst;
          cur.names.push(risk.risk);
          riskByService.set(sid, cur);
        });
      });

      const workstreams = new Map<string, PlanningWorkstreamNode>();
      snapshot.workstreams.forEach((ws) => workstreams.set(ws.id, ws));

      const related = new Set<string>();
      if (selectedServiceId) {
        related.add(selectedServiceId);
        serviceEdges.forEach((edge) => {
          if (edge.source === selectedServiceId) related.add(edge.target);
          if (edge.target === selectedServiceId) related.add(edge.source);
        });
      }

      const laneNodes: Node[] = laneLayouts.map((lane) => ({
        id: `lane-${lane.workstream.id}`,
        type: "lane",
        position: { x: 0, y: lane.top },
        draggable: false,
        selectable: false,
        focusable: false,
        zIndex: -1,
        data: {
          name: lane.workstream.name,
          serviceCount: lane.serviceCount,
          ownerRole: lane.workstream.ownerRole,
          width: lane.width,
          height: lane.height,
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
            focus: focusForService(layout.service.id, selectedServiceId, related),
          } satisfies PlanningGraphNodeData,
        };
      });

      const edges: Edge[] = serviceEdges.map((edge) => {
        const criticality = edge.criticality?.toUpperCase() ?? "";
        const isCritical = criticality === "CRITICAL" || criticality === "HIGH";
        const isHighlighted =
          !!selectedServiceId &&
          (edge.source === selectedServiceId || edge.target === selectedServiceId);
        return {
          id: edge.id,
          source: edge.source,
          target: edge.target,
          type: "smoothstep",
          animated: isCritical && isHighlighted,
          style: {
            stroke: isHighlighted
              ? "var(--accent)"
              : isCritical
                ? "var(--danger, #d24a4a)"
                : "var(--ink-5, #8e929b)",
            strokeWidth: isHighlighted ? 2.5 : isCritical ? 2 : 1.5,
            opacity: selectedServiceId && !isHighlighted ? 0.25 : 1,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: isHighlighted
              ? "var(--accent)"
              : isCritical
                ? "var(--danger, #d24a4a)"
                : "var(--ink-5, #8e929b)",
          },
        };
      });

      const namesByService = new Map<string, readonly string[]>();
      riskByService.forEach((value, key) => namesByService.set(key, value.names));

      return {
        reactFlowNodes: [...laneNodes, ...serviceNodes],
        reactFlowEdges: edges,
        selectedService:
          snapshot.serviceGraph.nodes.find((s) => s.id === selectedServiceId) ?? null,
        workstreamById: workstreams,
        riskNamesByService: namesByService,
      };
    }, [snapshot, selectedServiceId]);

  // Keep the last inspector payload mounted while the panel collapses so its
  // content does not blank out mid-transition.
  const lastInspector = useRef<{
    service: PlanningServiceNode;
    riskNames: readonly string[];
    workstream: PlanningWorkstreamNode | null;
  } | null>(null);
  if (selectedService) {
    lastInspector.current = {
      service: selectedService,
      riskNames: riskNamesByService.get(selectedService.id) ?? [],
      workstream: selectedService.workstreamId
        ? workstreamById.get(selectedService.workstreamId) ?? null
        : null,
    };
  }
  const inspector = lastInspector.current;

  if (snapshotQuery.isLoading) return <LoadingPanel />;
  if (snapshotQuery.isError || !snapshot) {
    return <ErrorPanel fallbackHref={emptyHref ?? `/events/${eventId}/planning`} />;
  }
  if (snapshot.serviceGraph.nodes.length === 0) {
    return <EmptyPanel fallbackHref={emptyHref ?? `/events/${eventId}/planning`} />;
  }

  return (
    <div className="flex h-full min-h-0 flex-1">
      <div className="relative min-h-0 flex-1 bg-paper">
        <ReactFlow
          edges={reactFlowEdges}
          fitView
          fitViewOptions={{ padding: 0.15 }}
          maxZoom={1.4}
          minZoom={0.3}
          nodes={reactFlowNodes}
          nodesConnectable={false}
          nodesDraggable={false}
          nodeTypes={nodeTypes}
          onNodeClick={(_event, node) => {
            if (node.type === "service") {
              setSelectedServiceId(node.id === selectedServiceId ? null : node.id);
            }
          }}
          onPaneClick={() => setSelectedServiceId(null)}
          panOnScroll
          proOptions={{ hideAttribution: true }}
          zoomOnPinch={false}
          zoomOnScroll={false}
        >
          <Background gap={20} size={1} variant={BackgroundVariant.Dots} />
          <Controls position="bottom-right" showInteractive={false} />
        </ReactFlow>
      </div>

      <div
        aria-hidden={!selectedService}
        className={cn(
          "h-full shrink-0 overflow-hidden transition-[width] duration-300 ease-out motion-reduce:transition-none",
          selectedService ? "w-80" : "w-0",
        )}
      >
        {inspector && (
          <ServiceInspector
            onClose={() => setSelectedServiceId(null)}
            riskNames={inspector.riskNames}
            service={inspector.service}
            workstream={inspector.workstream}
          />
        )}
      </div>
    </div>
  );
}

function LoadingPanel() {
  return (
    <div className="flex flex-1 flex-col gap-3 bg-paper p-6">
      <div className="flex items-center gap-3 text-[13px] text-ink-3">
        <span className="inline-block size-3 animate-spin rounded-full border-2 border-accent border-t-transparent" />
        Loading planning snapshot…
      </div>
      <Skeleton className="h-8 w-72" />
      <Skeleton className="min-h-0 flex-1 rounded-lg" />
    </div>
  );
}

function ErrorPanel({ fallbackHref }: { readonly fallbackHref: string }) {
  return (
    <div className="flex flex-1 items-center justify-center bg-paper p-8">
      <Empty className="max-w-md border border-dashed border-rule bg-eo-card">
        <EmptyHeader>
          <EmptyTitle>Planning snapshot unavailable</EmptyTitle>
          <EmptyDescription>
            The planning dashboard snapshot could not be loaded for this event.
            The plan may not be generated yet, or the request failed.
          </EmptyDescription>
        </EmptyHeader>
        <Button asChild variant="outline">
          <Link href={fallbackHref}>Back to planning</Link>
        </Button>
      </Empty>
    </div>
  );
}

function EmptyPanel({ fallbackHref }: { readonly fallbackHref: string }) {
  return (
    <div className="flex flex-1 items-center justify-center bg-paper p-8">
      <Empty className="max-w-lg border border-dashed border-rule bg-eo-card">
        <EmptyHeader>
          <EmptyTitle>No services in this plan yet</EmptyTitle>
          <EmptyDescription>
            Generate or add services to this plan before viewing the dependency graph.
          </EmptyDescription>
        </EmptyHeader>
        <Button asChild variant="outline">
          <Link href={fallbackHref}>Back to planning</Link>
        </Button>
      </Empty>
    </div>
  );
}
