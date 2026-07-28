"use client";

import "@xyflow/react/dist/style.css";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import { ScrollArea } from "@eventorch/ui/components/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Textarea } from "@eventorch/ui/components/textarea";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@eventorch/ui/components/toggle-group";
import { Gantt } from "@eventorch/ui/lib/gantt";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  Panel,
  ReactFlow,
  type Connection,
  type Edge,
  type NodeTypes,
} from "@xyflow/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  useCoordinationCommercialWorkspace,
  useCreatePackageDependencyMutation,
  useScheduleDeliveryPackageMutation,
  useSetPackageDependencyStatusMutation,
} from "../../hooks/use-corporate-plan";
import type {
  DeliveryPackage,
  PackageDependencyType,
  PackageScheduleWindow,
} from "../../types/coordination-commercial";
import { DesignShell } from "../dashboards/shared/design-shell";
import { PACKAGE_SCHEDULE_WINDOW_LABELS } from "./planner-language";
import {
  buildPackagePlanningModel,
  type PackageDependencySuggestion,
  wouldCreatePackageDependencyCycle,
} from "./package-planning-model";
import {
  PackagePlanningNodeComponent,
  type PackagePlanningNode,
} from "./package-planning-node";
import {
  PackagePlanningLaneComponent,
  type PackagePlanningLane,
} from "./package-planning-lane";
import {
  ArrangementToggle,
  OrientationToggle,
  OverlayToggle,
  type GraphArrangement,
  type GraphOrientation,
  type GraphOverlay,
} from "../planning/graph-arrangement";
import {
  OVERLAY_W,
  OverlayNodeComponent,
  type OverlayNode,
} from "../planning/planning-overlay-node";
import {
  PackageServiceNodeComponent,
  type PackageServiceNode,
} from "./package-service-node";

type WorkspaceMode = "graph" | "timeline";

interface PackagePlanningWorkspaceProps {
  readonly fullscreen?: boolean;
}

const nodeTypes: NodeTypes = {
  package: PackagePlanningNodeComponent,
  lane: PackagePlanningLaneComponent,
  overlay: OverlayNodeComponent,
  service: PackageServiceNodeComponent,
};
const NODE_WIDTH = 256;
const NODE_HEIGHT = 132;
const DEPTH_GAP = 80;
const SIBLING_GAP = 28;
const CANVAS_PADDING = 24;
const LANE_LABEL_WIDTH = 176;
const LANE_LABEL_HEIGHT = 44;
const SERVICE_NODE_HEIGHT = 58;
const SERVICE_NODE_GAP = 8;

/** Maps package status into a compact progress estimate for the inspector. */
function packageProgress(item: DeliveryPackage): number {
  if (item.lifecycleStatus === "CLOSED" || item.lifecycleStatus === "ACCEPTED")
    return 100;
  if (item.lifecycleStatus === "DELIVERED") return 85;
  if (item.lifecycleStatus === "ACTIVE") return 55;
  if (item.lifecycleStatus === "READY") return 35;
  return 15;
}

/** Formats a dependency type in language used by production planners. */
function dependencyTypeLabel(type: PackageDependencyType): string {
  const labels: Record<PackageDependencyType, string> = {
    FS: "The next package can start only after this package finishes",
    SS: "The next package starts when this package starts",
    FF: "The next package can finish only when this package finishes",
    SF: "The next package can finish only after this package starts",
  };
  return labels[type];
}

/**
 * Hosts the focused planning canvas. The standard route keeps Eventorch
 * navigation; fullscreen removes the shell while preserving identical tools.
 */
export function PackagePlanningWorkspace({
  fullscreen = false,
}: PackagePlanningWorkspaceProps) {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const query = useCoordinationCommercialWorkspace(eventId);
  const workspace = query.data;
  const content = (
    <PackagePlanningCanvas
      eventId={eventId}
      fullscreen={fullscreen}
      isLoading={query.isLoading}
      packages={workspace?.packages ?? []}
      dependencies={workspace?.dependencies ?? []}
    />
  );

  return fullscreen ? (
    content
  ) : (
    <DesignShell active="coordination">{content}</DesignShell>
  );
}

interface PackagePlanningCanvasProps {
  readonly eventId?: string;
  readonly fullscreen: boolean;
  readonly isLoading: boolean;
  readonly packages: readonly DeliveryPackage[];
  readonly dependencies: readonly import("../../types/coordination-commercial").PackageDependency[];
}

/** Renders graph, timeline, critical-path signals, and the selected package inspector. */
function PackagePlanningCanvas({
  eventId,
  fullscreen,
  isLoading,
  packages,
  dependencies,
}: PackagePlanningCanvasProps) {
  const createDependency = useCreatePackageDependencyMutation(eventId);
  const [mode, setMode] = useState<WorkspaceMode>("graph");
  const [arrangement, setArrangement] =
    useState<GraphArrangement>("capability");
  const [orientation, setOrientation] = useState<GraphOrientation>("TB");
  const [overlays, setOverlays] = useState<GraphOverlay[]>([
    "risks",
    "blockers",
  ]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(
    null,
  );
  const [selectedDependencyId, setSelectedDependencyId] = useState<
    string | null
  >(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [expandedPackageIds, setExpandedPackageIds] = useState<
    ReadonlySet<string>
  >(new Set());
  const [acceptedSuggestionIds, setAcceptedSuggestionIds] = useState<
    ReadonlySet<string>
  >(new Set());
  const model = useMemo(
    () => buildPackagePlanningModel(packages, dependencies, new Date()),
    [packages, dependencies],
  );
  const visibleSuggestions = useMemo(
    () =>
      model.suggestedDependencies.filter(
        (suggestion) => !acceptedSuggestionIds.has(suggestion.id),
      ),
    [acceptedSuggestionIds, model.suggestedDependencies],
  );
  const selectedPackage =
    packages.find((item) => item.id === selectedPackageId) ?? null;
  const relatedPackageIds = useMemo(() => {
    if (!selectedPackageId) return new Set<string>();
    const related = new Set<string>([selectedPackageId]);
    dependencies.forEach((dependency) => {
      if (dependency.predecessorPackageId === selectedPackageId)
        related.add(dependency.successorPackageId);
      if (dependency.successorPackageId === selectedPackageId)
        related.add(dependency.predecessorPackageId);
    });
    if (showSuggestions) {
      visibleSuggestions.forEach((suggestion) => {
        if (suggestion.predecessorPackageId === selectedPackageId)
          related.add(suggestion.successorPackageId);
        if (suggestion.successorPackageId === selectedPackageId)
          related.add(suggestion.predecessorPackageId);
      });
    }
    return related;
  }, [
    dependencies,
    selectedPackageId,
    showSuggestions,
    visibleSuggestions,
  ]);
  const blockedPackageIds = useMemo(
    () =>
      new Set(
        dependencies
          .filter(
            (dependency) =>
              dependency.blocking && dependency.status === "ACTIVE",
          )
          .map((dependency) => dependency.successorPackageId),
      ),
    [dependencies],
  );
  const nodes = useMemo<
    (
      | PackagePlanningNode
      | PackagePlanningLane
      | PackageServiceNode
      | OverlayNode
    )[]
  >(() => {
    const sorted = [...packages].sort((a, b) => {
      const depth =
        (model.depthByPackageId.get(a.id) ?? 0) -
        (model.depthByPackageId.get(b.id) ?? 0);
      return depth || a.name.localeCompare(b.name);
    });
    const groups =
      arrangement === "critical-path"
        ? [{ key: "critical-path", label: "Critical path", packages: sorted }]
        : Object.entries(
            Object.groupBy(sorted, (item) =>
              arrangement === "timeline"
                ? PACKAGE_SCHEDULE_WINDOW_LABELS[item.scheduleWindow]
                : item.reportingCategory ?? item.deliveryStrategy.replaceAll("_", " ").toLowerCase(),
            ),
          ).map(([key, items]) => ({
            key,
            label: key,
            packages: items ?? [],
          }));
    const packageNodes: PackagePlanningNode[] = [];
    const serviceNodes: PackageServiceNode[] = [];
    const laneNodes: PackagePlanningLane[] = [];
    let laneOffset = CANVAS_PADDING;

    groups.forEach((group) => {
      const siblingsByDepth = new Map<number, number>();
      const maxDepth = Math.max(
        0,
        ...group.packages.map((item) => model.depthByPackageId.get(item.id) ?? 0),
      );
      const widestDepth = Math.max(
        1,
        ...Array.from({ length: maxDepth + 1 }, (_, depth) =>
          group.packages.filter(
            (item) => (model.depthByPackageId.get(item.id) ?? 0) === depth,
          ).length,
        ),
      );
      // Only packages expanded from the inspector reserve service space, so
      // collapsed packages keep the dependency canvas compact.
      const serviceStackHeight = group.packages.some((item) =>
        expandedPackageIds.has(item.id),
      )
        ? Math.max(
            0,
            ...group.packages.map((item) =>
              expandedPackageIds.has(item.id)
                ? item.serviceEngagements.length
                : 0,
            ),
          ) *
          (SERVICE_NODE_HEIGHT + SERVICE_NODE_GAP)
        : 0;
      const laneWidth =
        orientation === "TB"
          ? CANVAS_PADDING * 2 +
            widestDepth * NODE_WIDTH +
            (widestDepth - 1) * SIBLING_GAP
          : LANE_LABEL_WIDTH +
            CANVAS_PADDING +
            (maxDepth + 1) * (NODE_WIDTH + DEPTH_GAP);
      const laneHeight =
        orientation === "TB"
          ? LANE_LABEL_HEIGHT +
            CANVAS_PADDING +
            (maxDepth + 1) *
              (NODE_HEIGHT + DEPTH_GAP + serviceStackHeight)
          : CANVAS_PADDING * 2 +
            widestDepth * (NODE_HEIGHT + serviceStackHeight) +
            (widestDepth - 1) * SIBLING_GAP;

      if (arrangement !== "critical-path") {
        laneNodes.push({
          id: `lane-${group.key}`,
          type: "lane",
          position:
            orientation === "TB"
              ? { x: laneOffset, y: 0 }
              : { x: 0, y: laneOffset },
          draggable: false,
          selectable: false,
          focusable: false,
          zIndex: -1,
          data: {
            label: group.label,
            packageCount: group.packages.length,
            width: laneWidth,
            height: laneHeight,
            orientation,
          },
        });
      }

      group.packages.forEach((item) => {
        const depth = model.depthByPackageId.get(item.id) ?? 0;
        const sibling = siblingsByDepth.get(depth) ?? 0;
        siblingsByDepth.set(depth, sibling + 1);
        const groupStart =
          arrangement === "critical-path" ? CANVAS_PADDING : laneOffset;
        const packagePosition =
          orientation === "TB"
            ? {
                x:
                  groupStart +
                  CANVAS_PADDING +
                  sibling * (NODE_WIDTH + SIBLING_GAP),
                y:
                  (arrangement === "critical-path"
                    ? CANVAS_PADDING
                    : LANE_LABEL_HEIGHT + CANVAS_PADDING) +
                  depth *
                    (NODE_HEIGHT + DEPTH_GAP + serviceStackHeight),
              }
            : {
                x:
                  (arrangement === "critical-path"
                    ? CANVAS_PADDING
                    : LANE_LABEL_WIDTH + CANVAS_PADDING) +
                  depth * (NODE_WIDTH + DEPTH_GAP),
                y:
                  groupStart +
                  CANVAS_PADDING +
                  sibling *
                    (NODE_HEIGHT + SIBLING_GAP + serviceStackHeight),
              };
        packageNodes.push({
          id: item.id,
          type: "package",
          position: packagePosition,
          data: {
            deliveryPackage: item,
            critical: model.criticalPackageIds.has(item.id),
            focus: !selectedPackageId
              ? "default"
              : selectedPackageId === item.id
                ? "selected"
                : relatedPackageIds.has(item.id)
                  ? "related"
                  : "dimmed",
            blocked:
              overlays.includes("blockers") && blockedPackageIds.has(item.id),
            orientation,
          },
        });
        if (expandedPackageIds.has(item.id)) {
          item.serviceEngagements.forEach((service, serviceIndex) => {
            serviceNodes.push({
              id: `service-${service.id}`,
              type: "service",
              position: {
                x: packagePosition.x + (NODE_WIDTH - 192) / 2,
                y:
                  packagePosition.y +
                  NODE_HEIGHT +
                  SERVICE_NODE_GAP +
                  serviceIndex * (SERVICE_NODE_HEIGHT + SERVICE_NODE_GAP),
              },
              draggable: false,
              selectable: false,
              data: {
                service,
                dimmed:
                  !!selectedPackageId && !relatedPackageIds.has(item.id),
              },
            });
          });
        }
      });
      laneOffset +=
        (orientation === "TB" ? laneWidth : laneHeight) + CANVAS_PADDING;
    });

    const riskNodes: OverlayNode[] = overlays.includes("risks")
      ? packageNodes
          .filter((node) => node.data.deliveryPackage.health === "AT_RISK")
          .map((node) => ({
            id: `risk-${node.id}`,
            type: "overlay",
            position: {
              x: node.position.x + (NODE_WIDTH - OVERLAY_W) / 2,
              y: node.position.y - 68,
            },
            draggable: false,
            selectable: false,
            data: {
              kind: "risk",
              title: `${node.data.deliveryPackage.name} at risk`,
              subtitle: "Package health requires planner attention",
              dimmed: node.data.focus === "dimmed",
            },
          }))
      : [];
    return [...laneNodes, ...packageNodes, ...serviceNodes, ...riskNodes];
  }, [
    arrangement,
    blockedPackageIds,
    expandedPackageIds,
    model,
    orientation,
    overlays,
    packages,
    relatedPackageIds,
    selectedPackageId,
  ]);

  const edges = useMemo<Edge[]>(
    () => {
      const persistedEdges = dependencies
        .filter((item) => item.status !== "WAIVED")
        .map((item) => {
          const critical = model.criticalDependencyIds.has(item.id);
          const blocker = item.blocking && item.status === "ACTIVE";
          const selectionHit =
            !!selectedPackageId &&
            (item.predecessorPackageId === selectedPackageId ||
              item.successorPackageId === selectedPackageId);
          const dimmed = !!selectedPackageId && !selectionHit;
          const showAsBlocker = overlays.includes("blockers") && blocker;
          const color = showAsBlocker
            ? "var(--error)"
            : item.status === "SATISFIED"
              ? "var(--ink-5)"
              : "var(--accent)";
          const lagDescription = item.lagDays
            ? `, with a ${item.lagDays}-day delay`
            : "";
          return {
            id: item.id,
            source: item.predecessorPackageId,
            target: item.successorPackageId,
            type: "smoothstep",
            animated: item.status === "ACTIVE",
            interactionWidth: 20,
            data: {
              description: `${dependencyTypeLabel(item.dependencyType)}${lagDescription}.`,
            },
            markerEnd: {
              type: MarkerType.ArrowClosed,
              color,
            },
            style: {
              stroke: color,
              strokeDasharray: "none",
              strokeWidth: critical ? 1.25 : 1,
              opacity: dimmed ? 0.2 : item.status === "SATISFIED" ? 0.45 : 1,
            },
          };
        });
      const suggestedEdges = showSuggestions
        ? visibleSuggestions.map((suggestion) => {
        const selectionHit =
          !!selectedPackageId &&
          (suggestion.predecessorPackageId === selectedPackageId ||
            suggestion.successorPackageId === selectedPackageId);
        const dimmed = !!selectedPackageId && !selectionHit;
        return {
          id: suggestion.id,
          source: suggestion.predecessorPackageId,
          target: suggestion.successorPackageId,
          type: "smoothstep",
          animated: false,
          interactionWidth: 20,
          data: {
            description: `Suggested dependency: ${suggestion.reason}`,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: "var(--info)",
          },
          style: {
            stroke: "var(--info)",
            strokeDasharray: "6 6",
            strokeWidth: 1.25,
            opacity: dimmed
              ? 0.35
              : suggestion.confidence === "HIGH"
                ? 0.9
                : 0.8,
          },
        };
      })
        : [];
      const riskEdges = overlays.includes("risks")
        ? packages
            .filter((item) => item.health === "AT_RISK")
            .map((item) => ({
              id: `risk-edge-${item.id}`,
              source: `risk-${item.id}`,
              target: item.id,
              type: "smoothstep",
              style: {
                stroke: "var(--error)",
                strokeWidth: 1.25,
                opacity:
                  selectedPackageId && !relatedPackageIds.has(item.id)
                    ? 0.2
                    : 0.65,
              },
              markerEnd: {
                type: MarkerType.ArrowClosed,
                color: "var(--error)",
              },
            }))
        : [];
      // Services are contextual satellites: this thin attachment line shows
      // package membership without presenting the service as a dependency.
      const serviceEdges = packages.flatMap((item) =>
        expandedPackageIds.has(item.id)
          ? item.serviceEngagements.map((service) => ({
              id: `package-service-${item.id}-${service.id}`,
              source: item.id,
              target: `service-${service.id}`,
              type: "smoothstep",
              style: {
                stroke: "var(--info-100)",
                strokeWidth: 0.75,
                opacity:
                  selectedPackageId && !relatedPackageIds.has(item.id)
                    ? 0.15
                    : 0.6,
              },
            }))
          : [],
      );
      return [
        ...persistedEdges,
        ...suggestedEdges,
        ...riskEdges,
        ...serviceEdges,
      ];
    },
    [
      dependencies,
      expandedPackageIds,
      model.criticalDependencyIds,
      overlays,
      packages,
      relatedPackageIds,
      selectedPackageId,
      showSuggestions,
      visibleSuggestions,
    ],
  );

  /** Creates the common finish-to-start blocker when handles are connected. */
  function connectPackages(connection: Connection) {
    if (
      !connection.source ||
      !connection.target ||
      connection.source === connection.target
    )
      return;
    if (
      wouldCreatePackageDependencyCycle(
        dependencies,
        connection.source,
        connection.target,
      )
    ) {
      setConnectionError(
        "That connection would create a circular dependency. Reverse or remove an existing dependency first.",
      );
      return;
    }
    setConnectionError(null);
    createDependency.mutate({
      predecessorPackageId: connection.source,
      successorPackageId: connection.target,
      dependencyType: "FS",
      blocking: true,
      criticality: "HIGH",
    });
  }

  if (isLoading) {
    return (
      <div className="flex min-h-96 flex-1 items-center justify-center text-sm text-ink-4">
        Loading timeline…
      </div>
    );
  }

  return (
    <main
      className={cn(
        "flex min-h-0 w-full flex-col overflow-hidden bg-paper text-ink",
        // The application shell uses 25 spacing units for its header and
        // breadcrumb bar. Subtracting that token-backed height keeps the
        // canvas controls inside the visible viewport.
        fullscreen
          ? "h-svh"
          : "h-[calc(100svh-var(--spacing)*25)]",
      )}
    >
      <header className="flex shrink-0 flex-col gap-3 border-b border-rule bg-eo-card px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Button asChild size="sm" variant="outline">
            <Link href={`/events/${eventId}/coordination/master-plan`}>
              <Icon name="ArrowLeft" size={14} />
              Packages
            </Link>
          </Button>
          <div className="min-w-0">
            <h1 className="truncate font-serif text-xl font-semibold">
              Timeline & dependencies
            </h1>
            <p className="text-xs text-ink-4">
              Sequence outcomes, expose blockers, and protect the event date.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto">
          <ToggleGroup
            className="[&_[data-slot=toggle-group-item]]:h-7 [&_[data-slot=toggle-group-item]]:gap-1 [&_[data-slot=toggle-group-item]]:px-2 [&_[data-slot=toggle-group-item]]:text-xs"
            size="sm"
            type="single"
            value={mode}
            variant="outline"
            onValueChange={(value) => value && setMode(value as WorkspaceMode)}
          >
            <ToggleGroupItem value="graph">
              <Icon name="Diagram" size={14} />
              Graph
            </ToggleGroupItem>
            <ToggleGroupItem value="timeline">
              <Icon name="Calendar" size={14} />
              Timeline
            </ToggleGroupItem>
          </ToggleGroup>
          {mode === "graph" ? (
            <>
              <ArrangementToggle
                className="[&_[data-slot=toggle-group-item]]:h-7 [&_[data-slot=toggle-group-item]]:gap-1 [&_[data-slot=toggle-group-item]]:px-2"
                onChange={setArrangement}
                value={arrangement}
              />
              <OrientationToggle
                className="[&_[data-slot=toggle-group-item]]:h-7 [&_[data-slot=toggle-group-item]]:px-2"
                onChange={setOrientation}
                value={orientation}
              />
              <OverlayToggle
                className="[&_[data-slot=toggle-group-item]]:h-7 [&_[data-slot=toggle-group-item]]:gap-1 [&_[data-slot=toggle-group-item]]:px-2"
                onChange={setOverlays}
                value={overlays}
              />
              <Button
                aria-pressed={showSuggestions}
                className="h-7 gap-1 px-2 text-xs"
                onClick={() => setShowSuggestions((current) => !current)}
                size="sm"
                variant={showSuggestions ? "secondary" : "outline"}
              >
                <Icon name="LucideSparkles" size={13} />
                Suggestions
              </Button>
            </>
          ) : null}
          <Badge variant={model.criticalPackageIds.size ? "danger" : "outline"}>
            {model.criticalPackageIds.size} critical
          </Badge>
          {!fullscreen && eventId ? (
            <Button
              asChild
              size="icon"
              title="Open full screen"
              variant="outline"
            >
              <Link
                href={`/events/${eventId}/coordination/master-plan/fullscreen`}
              >
                <Icon name="ExternalLink" size={14} />
                <span className="sr-only">Open full screen</span>
              </Link>
            </Button>
          ) : null}
        </div>
      </header>

      {packages.length === 0 ? (
        <div className="flex flex-1 items-center justify-center p-6 text-center">
          <div>
            <Icon className="mx-auto text-ink-5" name="Diagram" size={32} />
            <h2 className="mt-3 text-sm font-semibold">
              No packages to schedule
            </h2>
            <p className="mt-1 text-sm text-ink-4">
              Create delivery packages before building their dependency plan.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <section className="relative h-full min-h-0 min-w-0 flex-1 overflow-hidden">
            {mode === "timeline" ? (
              <Gantt
                className="absolute inset-0 !h-auto !min-h-0 rounded-none border-0"
                granularity="day"
                items={model.items}
                laneColumnLabel="Event phase"
                lanes={model.lanes}
                nowMarker={new Date()}
                range={model.range}
                selectedItemId={selectedPackageId}
                onItemClick={(item) => setSelectedPackageId(item.id)}
              />
            ) : (
              <ReactFlow
                edges={edges}
                fitView
                fitViewOptions={{ maxZoom: 0.9, minZoom: 0.45, padding: 0.18 }}
                key={`${arrangement}-${orientation}-${Array.from(expandedPackageIds).sort().join(",")}`}
                maxZoom={1.4}
                minZoom={0.3}
                nodes={nodes}
                nodesDraggable={false}
                nodeTypes={nodeTypes}
                onConnect={connectPackages}
                onEdgeClick={(_event, edge) => {
                  setSelectedPackageId(null);
                  setSelectedDependencyId((current) =>
                    current === edge.id ? null : edge.id,
                  );
                }}
                onNodeClick={(_event, node) => {
                  setSelectedDependencyId(null);
                  setSelectedPackageId((current) =>
                    current === node.id ? null : node.id,
                  );
                }}
                onPaneClick={() => {
                  setSelectedPackageId(null);
                  setSelectedDependencyId(null);
                }}
                panOnScroll
                proOptions={{ hideAttribution: true }}
                zoomOnPinch
                zoomOnScroll={false}
              >
                <Background
                  gap={20}
                  size={1}
                  variant={BackgroundVariant.Dots}
                />
                <Controls position="bottom-right" showInteractive={false} />
                <Panel position="top-left">
                  <div className="space-y-1.5 rounded-md border border-rule bg-eo-card/90 px-3 py-2 text-xs text-ink-3 backdrop-blur">
                    <div className="flex items-center gap-2">
                      <span className="inline-block h-0.5 w-5 rounded-full bg-danger" />
                      Active blocker
                    </div>
                    {showSuggestions ? (
                      <div className="flex items-center gap-2">
                        <span className="inline-block h-0.5 w-5 border-t border-dashed border-info-100" />
                        Suggested dependency
                      </div>
                    ) : null}
                  </div>
                </Panel>
                {connectionError ? (
                  <Panel position="bottom-left">
                    <div
                      aria-live="polite"
                      className="max-w-sm rounded-md border border-danger/40 bg-eo-card px-3 py-2 text-xs leading-relaxed text-danger shadow-sm"
                      role="alert"
                    >
                      {connectionError}
                    </div>
                  </Panel>
                ) : null}
              </ReactFlow>
            )}
          </section>
          <PackageInspector
            eventId={eventId}
            selectedPackage={selectedPackage}
            selectedDependencyId={selectedDependencyId}
            dependencies={dependencies}
            suggestions={visibleSuggestions}
            onAcceptSuggestion={(suggestionId) =>
              setAcceptedSuggestionIds((current) => {
                const next = new Set(current);
                next.add(suggestionId);
                return next;
              })
            }
            onRestoreSuggestion={(suggestionId) =>
              setAcceptedSuggestionIds((current) => {
                const next = new Set(current);
                next.delete(suggestionId);
                return next;
              })
            }
            packages={packages}
            expanded={
              selectedPackage
                ? expandedPackageIds.has(selectedPackage.id)
                : false
            }
            onToggleExpanded={() => {
              if (!selectedPackage) return;
              setExpandedPackageIds((current) => {
                const next = new Set(current);
                if (next.has(selectedPackage.id))
                  next.delete(selectedPackage.id);
                else next.add(selectedPackage.id);
                return next;
              });
            }}
          />
        </div>
      )}
    </main>
  );
}

interface PackageInspectorProps {
  readonly eventId?: string;
  readonly selectedPackage: DeliveryPackage | null;
  readonly selectedDependencyId: string | null;
  readonly dependencies: PackagePlanningCanvasProps["dependencies"];
  readonly suggestions: readonly PackageDependencySuggestion[];
  readonly onAcceptSuggestion: (suggestionId: string) => void;
  readonly onRestoreSuggestion: (suggestionId: string) => void;
  readonly packages: readonly DeliveryPackage[];
  readonly expanded: boolean;
  readonly onToggleExpanded: () => void;
}

/** Provides focused schedule and blocker editing without obscuring the canvas. */
function PackageInspector({
  eventId,
  selectedPackage,
  selectedDependencyId,
  dependencies,
  suggestions,
  onAcceptSuggestion,
  onRestoreSuggestion,
  packages,
  expanded,
  onToggleExpanded,
}: PackageInspectorProps) {
  const schedule = useScheduleDeliveryPackageMutation(eventId);
  const createDependency = useCreatePackageDependencyMutation(eventId);
  const setStatus = useSetPackageDependencyStatusMutation(eventId);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [window, setWindow] = useState<PackageScheduleWindow>("PRE_EVENT");
  const [successorId, setSuccessorId] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    setStart(selectedPackage?.targetStartDate ?? "");
    setEnd(selectedPackage?.targetEndDate ?? "");
    setWindow(selectedPackage?.scheduleWindow ?? "PRE_EVENT");
    setSuccessorId("");
    setReason("");
  }, [selectedPackage]);

  const selectedDependency = dependencies.find(
    (item) => item.id === selectedDependencyId,
  );
  const selectedSuggestion = suggestions.find(
    (item) => item.id === selectedDependencyId,
  );
  const packageName = (id: string) =>
    packages.find((item) => item.id === id)?.name ?? "Unknown package";

  if (!selectedPackage) {
    return (
      <aside
        className="relative z-20 hidden h-full min-h-0 w-80 shrink-0 overflow-hidden border-l border-rule bg-eo-card xl:block"
      >
        <ScrollArea className="h-full">
          <div className="p-4">
            {selectedDependency ? (
              <DependencyInspectorSummary
                description={`${dependencyTypeLabel(selectedDependency.dependencyType)}${
                  selectedDependency.lagDays
                    ? `, with a ${selectedDependency.lagDays}-day delay`
                    : ""
                }.`}
                from={packageName(selectedDependency.predecessorPackageId)}
                status={selectedDependency.status.toLowerCase()}
                to={packageName(selectedDependency.successorPackageId)}
              />
            ) : selectedSuggestion ? (
              <DependencyInspectorSummary
                description={selectedSuggestion.reason}
                from={packageName(selectedSuggestion.predecessorPackageId)}
                status={`${selectedSuggestion.confidence.toLowerCase()} confidence suggestion`}
                to={packageName(selectedSuggestion.successorPackageId)}
              />
            ) : (
              <>
                <h2 className="text-xs font-semibold">Package inspector</h2>
                <p className="mt-2 text-xs leading-relaxed text-ink-4">
                  Select a package to edit it, or select a connector to inspect
                  the dependency relationship.
                </p>
              </>
            )}
          </div>
        </ScrollArea>
      </aside>
    );
  }

  const relatedDependencies = dependencies.filter(
    (item) =>
      item.predecessorPackageId === selectedPackage.id ||
      item.successorPackageId === selectedPackage.id,
  );
  const relatedSuggestions = suggestions.filter(
    (item) =>
      item.predecessorPackageId === selectedPackage.id ||
      item.successorPackageId === selectedPackage.id,
  );
  return (
    <aside
      className="absolute inset-0 z-20 h-full min-h-0 overflow-hidden border-l border-rule bg-eo-card sm:relative sm:w-80 sm:shrink-0"
    >
      <ScrollArea className="h-full">
        <div className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-mono text-xs text-ink-5">
                {selectedPackage.packageCode}
              </p>
              <h2 className="mt-1 line-clamp-3 text-sm font-semibold">
                {selectedPackage.name}
              </h2>
            </div>
            <Badge
              className="h-5 shrink-0 px-1.5 py-0 text-xs font-normal"
              variant="outline"
            >
              {packageProgress(selectedPackage)}%
            </Badge>
          </div>

          <Button
            className="mt-4 h-8 w-full px-3 text-xs"
            variant="outline"
            onClick={onToggleExpanded}
          >
            <Icon name="Briefcase" size={14} />
            {expanded
              ? "Hide services"
              : `Show ${selectedPackage.serviceEngagements.length} services`}
          </Button>
          {expanded ? (
            <div className="mt-2 space-y-1">
              {selectedPackage.serviceEngagements.length ? (
                selectedPackage.serviceEngagements.map((service) => (
                  <div
                    className="flex items-center justify-between gap-2 rounded-sm bg-surface px-2 py-1.5 text-xs"
                    key={service.id}
                  >
                    <span className="truncate">{service.name}</span>
                    <span className="shrink-0 text-ink-5">
                      {service.lifecycleStatus
                        .replaceAll("_", " ")
                        .toLowerCase()}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-ink-5">No services added.</p>
              )}
            </div>
          ) : null}

          <InspectorSection title="Schedule">
            <div className="grid gap-2 sm:grid-cols-2">
              <DateInput label="Start" value={start} onChange={setStart} />
              <DateInput label="End" value={end} onChange={setEnd} />
            </div>
            <Select
              value={window}
              onValueChange={(value) =>
                setWindow(value as PackageScheduleWindow)
              }
            >
              <SelectTrigger className="h-8 text-xs" aria-label="Event phase">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(["PRE_EVENT", "EVENT_DAY", "POST_EVENT"] as const).map(
                  (value) => (
                    <SelectItem key={value} value={value}>
                      {PACKAGE_SCHEDULE_WINDOW_LABELS[value]}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
            <Button
              className="h-8 w-full px-3 text-xs"
              disabled={schedule.isPending}
              onClick={() =>
                schedule.mutate({
                  packageId: selectedPackage.id,
                  targetStartDate: start || undefined,
                  targetEndDate: end || undefined,
                  scheduleWindow: window,
                })
              }
            >
              <Icon name="Calendar" size={14} />
              Save schedule
            </Button>
          </InspectorSection>

          <InspectorSection title="Add blocker">
            <p className="text-xs leading-relaxed text-ink-4">
              This package must finish before the selected package can begin.
            </p>
            <Select value={successorId} onValueChange={setSuccessorId}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder="Package waiting on this" />
              </SelectTrigger>
              <SelectContent>
                {packages
                  .filter((item) => item.id !== selectedPackage.id)
                  .map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <Textarea
              className="min-h-16 text-xs"
              placeholder="Why is this dependency needed?"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
            <Button
              className="h-8 w-full px-3 text-xs"
              disabled={!successorId || createDependency.isPending}
              onClick={() =>
                createDependency.mutate(
                  {
                    predecessorPackageId: selectedPackage.id,
                    successorPackageId: successorId,
                    dependencyType: "FS",
                    blocking: true,
                    criticality: "HIGH",
                    reason: reason || undefined,
                  },
                  {
                    onSuccess: () => {
                      setSuccessorId("");
                      setReason("");
                    },
                  },
                )
              }
            >
              <Icon name="Plus" size={14} />
              Add dependency
            </Button>
          </InspectorSection>

          <InspectorSection
            title={`Dependencies (${relatedDependencies.length})`}
          >
            {relatedDependencies.map((dependency) => {
              const outgoing =
                dependency.predecessorPackageId === selectedPackage.id;
              const otherId = outgoing
                ? dependency.successorPackageId
                : dependency.predecessorPackageId;
              return (
                <div
                  className="rounded-md border border-rule bg-surface p-2.5"
                  key={dependency.id}
                >
                  <p className="text-xs font-medium">
                    {outgoing ? "Blocks" : "Blocked by"} {packageName(otherId)}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <Badge
                      className="h-5 px-1.5 py-0 text-xs font-normal"
                      variant={
                        dependency.status === "ACTIVE" ? "warning" : "success"
                      }
                    >
                      {dependency.status.toLowerCase()}
                    </Badge>
                    {dependency.status === "ACTIVE" ? (
                      <Button
                        className="h-7 px-2 text-xs"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setStatus.mutate({
                            dependencyId: dependency.id,
                            status: "SATISFIED",
                          })
                        }
                      >
                        <Icon name="Check" size={13} />
                        Satisfy
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </InspectorSection>

          <InspectorSection title={`Suggestions (${relatedSuggestions.length})`}>
            {relatedSuggestions.length ? (
              relatedSuggestions.map((suggestion) => {
                const outgoing =
                  suggestion.predecessorPackageId === selectedPackage.id;
                const otherId = outgoing
                  ? suggestion.successorPackageId
                  : suggestion.predecessorPackageId;
                return (
                  <div
                    className="rounded-md border border-warning/30 bg-warning/8 p-2.5"
                    key={suggestion.id}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-medium">
                          {outgoing ? "May block" : "May be blocked by"}{" "}
                          {packageName(otherId)}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-ink-4">
                          {suggestion.reason}
                        </p>
                      </div>
                      <Badge
                        className="h-5 shrink-0 px-1.5 py-0 text-xs font-normal"
                        variant="warning"
                      >
                        {suggestion.confidence.toLowerCase()}
                      </Badge>
                    </div>
                    {/*
                      Both directions are actionable. The suggestion already
                      carries the correct predecessor/successor orientation, so
                      accepting an incoming ("may be blocked by") card creates
                      the upstream edge exactly as the inferred rule described
                      it — the selected package stays the successor.
                    */}
                    <Button
                      className="mt-3 h-8 w-full px-2 text-xs"
                      disabled={createDependency.isPending}
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        onAcceptSuggestion(suggestion.id);
                        createDependency.mutate(
                          {
                            predecessorPackageId:
                              suggestion.predecessorPackageId,
                            successorPackageId: suggestion.successorPackageId,
                            dependencyType: "FS",
                            blocking: true,
                            criticality:
                              suggestion.confidence === "HIGH"
                                ? "HIGH"
                                : "MEDIUM",
                            reason: suggestion.reason,
                          },
                          {
                            onError: () => onRestoreSuggestion(suggestion.id),
                          },
                        );
                      }}
                    >
                      <Icon name="Plus" size={13} />
                      {outgoing
                        ? "Add suggested dependency"
                        : "Add suggested blocker"}
                    </Button>
                  </div>
                );
              })
            ) : (
              <p className="text-xs leading-relaxed text-ink-4">
                No automatic suggestions for this package yet.
              </p>
            )}
          </InspectorSection>
        </div>
      </ScrollArea>
    </aside>
  );
}

/**
 * Explains a selected connector in the stable inspector instead of rendering
 * a tooltip over the graph, where pointer movement can make content flicker.
 */
function DependencyInspectorSummary({
  description,
  from,
  status,
  to,
}: {
  readonly description: string;
  readonly from: string;
  readonly status: string;
  readonly to: string;
}) {
  return (
    <div>
      <p className="font-mono text-xs text-ink-5">Dependency</p>
      <h2 className="mt-1 text-sm font-semibold">
        {from} → {to}
      </h2>
      <p className="mt-3 text-xs leading-relaxed text-ink-3">{description}</p>
      <p className="mt-3 text-xs capitalize text-ink-5">{status}</p>
    </div>
  );
}

/** Groups inspector controls under a quiet divider instead of nested cards. */
function InspectorSection({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="mt-6 space-y-2.5 border-t border-rule pt-3">
      <h3 className="text-xs font-semibold uppercase tracking-widest text-ink-4">
        {title}
      </h3>
      {children}
    </section>
  );
}

/** Renders a labelled date input using the shared input primitive. */
function DateInput({
  label,
  value,
  onChange,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <Input
        className="h-8 px-2 text-xs"
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
