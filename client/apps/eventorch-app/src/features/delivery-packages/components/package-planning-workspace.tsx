"use client";

import "@xyflow/react/dist/style.css";

import {
  OVERLAY_W,
  OverlayNodeComponent,
  RiskSketchEdge,
  type OverlayNode,
} from "@/features/concept/components/planning-overlay-node";
import { DependencySetupFlow } from "@/features/delivery-packages/components/dependency-setup-flow";
import { PackageDependencyHandoffCard } from "@/features/delivery-packages/components/package-dependency-handoff-card";
import {
  PackagePlanningLaneComponent,
  type PackagePlanningLane,
} from "@/features/delivery-packages/components/package-planning-lane";
import {
  PackagePlanningNodeComponent,
  type PackagePlanningNode,
} from "@/features/delivery-packages/components/package-planning-node";
import {
  PackageServiceNodeComponent,
  type PackageServiceNode,
} from "@/features/delivery-packages/components/package-service-node";
import { PlanningStatusBar } from "@/features/delivery-packages/components/planning-status-bar";
import {
  useAssignPackageDependencyOwnerMutation,
  useCoordinationCommercialWorkspace,
  useGenerateCoordinationDependencySuggestionsMutation,
  useGetCoordinationDependencySuggestionsMutation,
  useSetPackageDependencyStatusMutation,
  useSetServiceDependencyStatusMutation,
} from "@/features/delivery-packages/hooks/use-planning";
import {
  buildPackagePlanningModel,
  PACKAGE_SCHEDULE_WINDOW_ORDER,
  UNSCHEDULED_PACKAGE_LANE_ID,
  type PackageDependencySuggestion,
} from "@/features/delivery-packages/utilities/package-planning-model";
import { packageEventCoverageLabel } from "@/features/delivery-packages/utilities/package-schedule-phase";
import { packageServiceCoordinators } from "@/features/delivery-packages/utilities/package-team-options";
import {
  BUDGET_TREATMENT_LABELS,
  DELIVERY_STRATEGY_LABELS,
  PACKAGE_DEPENDENCY_STATUS_LABELS,
  PACKAGE_HEALTH_LABELS,
  PACKAGE_SCHEDULE_WINDOW_LABELS,
  PACKAGE_STATUS_LABELS,
} from "@/features/delivery-packages/utilities/planner-language";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import { EventGlobalSearch } from "@/features/event-workspace/components/event-global-search";
import {
  useEventAuthorization,
  useEventRiskActions,
  useEventRisks,
  useEventTeamMembers,
  useStageReadiness,
} from "@/features/event-workspace/hooks/use-planner-event";
import {
  ArrangementToggle,
  OrientationToggle,
  OverlayToggle,
  type GraphArrangement,
  type GraphOrientation,
  type GraphOverlay,
} from "@/features/service-engagements/components/graph-arrangement";
import { feedback } from "@/infrastructure/services/feedback";
import { useSession } from "@/infrastructure/session/index";
import {
  canEventAction,
  canPackage,
  type EventAuthorizationSnapshot,
} from "@eventorch/api/access/event-authorization";
import type {
  CoordinationDependencySuggestion,
  CoordinationDependencySuggestionSet,
  DeliveryPackage,
  PackageDependencyType,
} from "@eventorch/api/contracts/coordination-commercial";
import type { EventTeamMemberResponse } from "@eventorch/api/contracts/corporate-planning";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { Gantt } from "@eventorch/ui/components/gantt/index";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { cn } from "@eventorch/ui/lib/utils";
import {
  calendarDateToLocalDate,
  formatViewerCalendarDate,
} from "@eventorch/ui/lib/utils/date-time";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import { ScrollableRegion } from "@eventorch/ui/components/workflow-controls";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import {
  SegmentedControl,
  SegmentedControlOption,
} from "@eventorch/ui/components/workflow-controls";
import {
  applyNodeChanges,
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  Panel,
  ReactFlow,
  type Edge,
  type EdgeTypes,
  type NodeTypes,
  type OnNodesChange,
  type XYPosition,
} from "@xyflow/react";
import { useParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

type WorkspaceMode = "graph" | "timeline";
type GraphConnectionLayer = "packages" | "services" | "package-services";
type PlanningFlowNode =
  | PackagePlanningNode
  | PackagePlanningLane
  | PackageServiceNode
  | OverlayNode;

interface PackagePlanningWorkspaceProps {
  readonly fullscreen?: boolean;
}

interface GraphDependencySuggestion extends PackageDependencySuggestion {
  readonly kind: "PACKAGE" | "SERVICE";
  readonly blocking: boolean;
  readonly source?: CoordinationDependencySuggestion["source"];
  readonly sourceNodeId: string;
  readonly targetNodeId: string;
  readonly fromLabel: string;
  readonly toLabel: string;
  readonly sourceServiceId?: string;
  readonly targetServiceId?: string;
}

const nodeTypes: NodeTypes = {
  package: PackagePlanningNodeComponent,
  lane: PackagePlanningLaneComponent,
  overlay: OverlayNodeComponent,
  service: PackageServiceNodeComponent,
};
const edgeTypes: EdgeTypes = { riskSketch: RiskSketchEdge };
const NODE_WIDTH = 256;
const NODE_HEIGHT = 132;
const SERVICE_NODE_WIDTH = 192;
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

function packageDate(value: string | null): string {
  if (!value) return "Not set";
  return (
    formatViewerCalendarDate(value, {
      day: "numeric",
      month: "short",
      year: "numeric",
    }) ?? value
  );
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
  const authorization = useEventAuthorization(eventId);
  const team = useEventTeamMembers(eventId);
  const { data: session } = useSession();
  const readiness = useStageReadiness(eventId, "COORDINATION");
  const workspace = query.data;
  const actor = authorization.data
    ? {
        role: authorization.data.myEventRole,
        permissions: authorization.data.myPermissions,
        actions: authorization.data.myEventActions,
        packageActions: authorization.data.myPackageActions,
        serviceActions: authorization.data.myServiceActions,
      }
    : null;
  const currentTeamMemberId =
    team.data?.find((member) => member.userId === session?.user.id)?.id ?? null;
  const canManageDependencies = canEventAction(actor, "MANAGE_DEPENDENCIES");
  const activePackages = (workspace?.packages ?? []).filter(
    (item) => item.lifecycleStatus !== "CANCELLED",
  );
  const canSetupDependencies =
    canManageDependencies &&
    activePackages.length > 0 &&
    activePackages.every(
      (item) => !["DRAFT", "PLANNED"].includes(item.lifecycleStatus),
    );
  const activePackageIds = new Set(activePackages.map((item) => item.id));
  const activeServiceIds = new Set(
    activePackages.flatMap((item) =>
      item.serviceEngagements.map((service) => service.id),
    ),
  );
  const planningIncompletePackageIds = new Set(
    readiness.data?.groups
      .flatMap((group) => group.checks)
      .filter((check) => !check.complete)
      .flatMap((check) =>
        check.references
          .filter((reference) => reference.type === "DELIVERY_PACKAGE")
          .map((reference) => reference.id),
      ) ?? [],
  );
  const content = (
    <PackagePlanningCanvas
      eventId={eventId}
      eventTimezoneConfigured={workspace?.eventTimezoneConfigured ?? null}
      eventStartDate={authorization.data?.startDate ?? null}
      dependencySetupStatus={
        workspace?.plan?.dependencySetupStatus ?? "NOT_STARTED"
      }
      canManageDependencies={canSetupDependencies}
      actor={actor}
      currentTeamMemberId={currentTeamMemberId}
      teamMembers={team.data ?? []}
      fullscreen={fullscreen}
      isLoading={query.isLoading}
      isError={query.isError}
      onRetry={() => query.refetch()}
      packages={activePackages}
      dependencies={(workspace?.dependencies ?? []).filter(
        (dependency) =>
          activePackageIds.has(dependency.predecessorPackageId) &&
          activePackageIds.has(dependency.successorPackageId),
      )}
      serviceDependencies={(workspace?.serviceDependencies ?? []).filter(
        (dependency) =>
          activeServiceIds.has(dependency.predecessorServiceId) &&
          activeServiceIds.has(dependency.successorServiceId),
      )}
      planningIncompletePackageIds={planningIncompletePackageIds}
    />
  );

  return fullscreen ? (
    <div className="flex h-svh min-h-0 flex-col overflow-hidden bg-surface">
      <header className="shrink-0 px-4 py-2">
        <EventGlobalSearch />
      </header>
      {content}
    </div>
  ) : (
    <DesignShell active="coordination" showBreadcrumb={false}>
      {content}
    </DesignShell>
  );
}

interface PackagePlanningCanvasProps {
  readonly eventId?: string;
  readonly dependencySetupStatus: string;
  readonly canManageDependencies: boolean;
  readonly actor: EventAuthorizationSnapshot | null;
  readonly currentTeamMemberId: string | null;
  readonly teamMembers: readonly EventTeamMemberResponse[];
  /** The event date placeholder scheduling is measured backwards from. */
  readonly eventStartDate: string | null;
  readonly eventTimezoneConfigured: boolean | null;
  readonly fullscreen: boolean;
  readonly isLoading: boolean;
  readonly isError: boolean;
  readonly onRetry: () => void;
  readonly packages: readonly DeliveryPackage[];
  readonly dependencies: readonly import("@eventorch/api/contracts/coordination-commercial").PackageDependency[];
  readonly serviceDependencies: readonly import("@eventorch/api/contracts/coordination-commercial").ServiceDependency[];
  readonly planningIncompletePackageIds: ReadonlySet<string>;
}

/** Renders graph, timeline, critical-path signals, and the selected package inspector. */
function PackagePlanningCanvas({
  eventId,
  dependencySetupStatus,
  canManageDependencies,
  actor,
  currentTeamMemberId,
  teamMembers,
  eventStartDate,
  eventTimezoneConfigured,
  fullscreen,
  isLoading,
  isError,
  onRetry,
  packages,
  dependencies,
  serviceDependencies,
  planningIncompletePackageIds,
}: PackagePlanningCanvasProps) {
  const eventRisks = useEventRisks(eventId);
  const riskActions = useEventRiskActions(eventId ?? "");
  const canManageRiskLayout = canEventAction(actor, "MANAGE_RISKS");
  const riskScanStarted = useRef<string | null>(null);
  const [riskLayout, setRiskLayout] = useState<{
    eventId: string | null;
    offsets: Record<string, XYPosition>;
  }>({ eventId: null, offsets: {} });
  useEffect(() => {
    if (!eventId) return;
    try {
      const saved = localStorage.getItem(
        `eventorch:${eventId}:coordination-risk-layout`,
      );
      const offsets = saved
        ? (JSON.parse(saved) as Record<string, XYPosition>)
        : {};
      const validOffsets = Object.fromEntries(
        Object.entries(offsets).filter(
          ([, position]) =>
            position &&
            Number.isFinite(position.x) &&
            Number.isFinite(position.y),
        ),
      );
      setRiskLayout({ eventId, offsets: validOffsets });
    } catch {
      setRiskLayout({ eventId, offsets: {} });
    }
  }, [eventId]);
  useEffect(() => {
    if (
      !eventId ||
      !canEventAction(actor, "MANAGE_RISKS") ||
      riskScanStarted.current === eventId
    )
      return;
    riskScanStarted.current = eventId;
    riskActions.analyze.mutateAsync(undefined).catch(() => {
      /* The register shows a retry action. */
    });
  }, [actor, eventId, riskActions.analyze]);
  const [mode, setMode] = useState<WorkspaceMode>("graph");
  const [arrangement, setArrangement] = useState<GraphArrangement>("timeline");
  const [orientation, setOrientation] = useState<GraphOrientation>("TB");
  // Highlights are optional; show the full graph normally until the planner
  // chooses a layer to emphasise.
  const [overlays, setOverlays] = useState<GraphOverlay[]>([]);
  const [connectionLayers, setConnectionLayers] = useState<
    GraphConnectionLayer[]
  >(["packages"]);
  const showPackageLayer = connectionLayers.includes("packages");
  const showServiceLayer = connectionLayers.includes("services");
  const showPackageServices =
    showPackageLayer && connectionLayers.includes("package-services");
  const [viewOptionsOpen, setViewOptionsOpen] = useState(false);
  const [dependencySetupOpen, setDependencySetupOpen] = useState(false);
  const [savedSuggestions, setSavedSuggestions] = useState<
    readonly CoordinationDependencySuggestion[] | null
  >(null);
  const [loadedSuggestionStatus, setLoadedSuggestionStatus] = useState<
    string | null
  >(null);
  const [suggestionGenerationFailed, setSuggestionGenerationFailed] =
    useState(false);
  const [suggestionLoadFailed, setSuggestionLoadFailed] = useState(false);
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(
    null,
  );
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(
    null,
  );
  const [selectedDependencyId, setSelectedDependencyId] = useState<
    string | null
  >(null);
  const hasDependencyRecords =
    dependencies.length > 0 || serviceDependencies.length > 0;
  const activePackages = packages.filter(
    (item) => item.lifecycleStatus !== "CANCELLED",
  );
  const allActivePackagePlansApproved =
    activePackages.length > 0 &&
    activePackages.every(
      (item) => !["DRAFT", "PLANNED"].includes(item.lifecycleStatus),
    );
  const dependencyScopeKey = useMemo(
    () =>
      [
        eventId ?? "",
        ...packages
          .map(
            (item) =>
              `${item.id}:${item.version}:${item.serviceEngagements
                .map((service) => `${service.id}:${service.version}`)
                .sort()
                .join(",")}`,
          )
          .sort(),
      ].join("|"),
    [eventId, packages],
  );
  const attemptedSuggestionScopes = useRef(new Set<string>());
  const [collapsedPackageIds, setCollapsedPackageIds] = useState<
    ReadonlySet<string>
  >(new Set());
  const expandedPackageIds = useMemo(
    () =>
      new Set(
        packages
          .map((item) => item.id)
          .filter((id) => !collapsedPackageIds.has(id)),
      ),
    [collapsedPackageIds, packages],
  );
  const model = useMemo(
    () =>
      buildPackagePlanningModel(
        packages,
        dependencies,
        new Date(),
        eventStartDate,
        serviceDependencies,
      ),
    [packages, dependencies, eventStartDate, serviceDependencies],
  );
  const generateSuggestions =
    useGenerateCoordinationDependencySuggestionsMutation(eventId);
  const loadSuggestions =
    useGetCoordinationDependencySuggestionsMutation(eventId);
  const setPackageDependencyStatus =
    useSetPackageDependencyStatusMutation(eventId);
  const setServiceDependencyStatus =
    useSetServiceDependencyStatusMutation(eventId);
  const assignPackageDependencyOwner =
    useAssignPackageDependencyOwnerMutation(eventId);
  const {
    mutate: generateSuggestionDraft,
    isPending: isGeneratingSuggestionDraft,
  } = generateSuggestions;
  const { mutate: loadSuggestionDraft, isPending: isLoadingSuggestionDraft } =
    loadSuggestions;
  const previousSetupStatus = useRef(dependencySetupStatus);
  useEffect(() => {
    setSavedSuggestions(null);
    setLoadedSuggestionStatus(null);
    setSuggestionGenerationFailed(false);
    setSuggestionLoadFailed(false);
  }, [eventId]);
  const requestSuggestionDraft = useCallback(() => {
    if (!eventId || attemptedSuggestionScopes.current.has(dependencyScopeKey))
      return;
    attemptedSuggestionScopes.current.add(dependencyScopeKey);
    setSuggestionGenerationFailed(false);
    generateSuggestionDraft(undefined, {
      onSuccess: (result: CoordinationDependencySuggestionSet) => {
        setSavedSuggestions(result.suggestions);
        setLoadedSuggestionStatus(`${eventId}:AI_REVIEW`);
        setSuggestionLoadFailed(false);
        setSuggestionGenerationFailed(false);
      },
      onError: () => setSuggestionGenerationFailed(true),
    });
  }, [dependencyScopeKey, eventId, generateSuggestionDraft]);
  useEffect(() => {
    if (
      !eventId ||
      isLoading ||
      isError ||
      !canManageDependencies ||
      dependencySetupStatus !== "NOT_STARTED" ||
      !allActivePackagePlansApproved ||
      attemptedSuggestionScopes.current.has(dependencyScopeKey)
    )
      return;
    requestSuggestionDraft();
  }, [
    allActivePackagePlansApproved,
    canManageDependencies,
    dependencyScopeKey,
    dependencySetupStatus,
    eventId,
    isError,
    isLoading,
    requestSuggestionDraft,
  ]);
  useEffect(() => {
    if (
      !eventId ||
      !canManageDependencies ||
      dependencySetupStatus !== "AI_REVIEW"
    )
      return;
    const draftKey = `${eventId}:AI_REVIEW`;
    if (isLoadingSuggestionDraft || loadedSuggestionStatus === draftKey) return;
    setLoadedSuggestionStatus(draftKey);
    setSuggestionLoadFailed(false);
    loadSuggestionDraft(undefined, {
      onSuccess: (result: CoordinationDependencySuggestionSet) => {
        setSavedSuggestions(result.suggestions);
      },
      onError: () => setSuggestionLoadFailed(true),
    });
  }, [
    canManageDependencies,
    dependencySetupStatus,
    eventId,
    isLoadingSuggestionDraft,
    loadSuggestionDraft,
    loadedSuggestionStatus,
    requestSuggestionDraft,
  ]);
  useEffect(() => {
    if (
      previousSetupStatus.current === "AI_REVIEW" &&
      dependencySetupStatus !== "AI_REVIEW"
    ) {
      setSavedSuggestions(null);
      setLoadedSuggestionStatus(null);
      setSuggestionLoadFailed(false);
    }
    previousSetupStatus.current = dependencySetupStatus;
  }, [dependencySetupStatus]);
  const showSuggestions =
    dependencySetupStatus === "AI_REVIEW" && savedSuggestions !== null;
  const blockingSuggestionCount =
    savedSuggestions?.filter((item) => item.blocking).length ?? 0;
  const fallbackSuggestionCount =
    savedSuggestions?.filter((item) =>
      item.source?.startsWith("RULES_FALLBACK_"),
    ).length ?? 0;
  // A plan spanning months is unreadable at day granularity — the bars sit far
  // off-screen and the planner sees empty rows. Scale the scale to the plan.
  const timelineGranularity = useMemo(() => {
    const spanDays =
      (model.range.end.getTime() - model.range.start.getTime()) / 86_400_000;
    if (spanDays > 240) return "month" as const;
    if (spanDays > 60) return "week" as const;
    return "day" as const;
  }, [model.range]);
  // The event date is the fixed point every package is planned against, so the
  // timeline marks it explicitly rather than leaving the planner to infer it.
  const eventMilestones = useMemo(() => {
    const eventDate = calendarDateToLocalDate(eventStartDate);
    return eventDate
      ? [
          {
            id: "event-date",
            date: eventDate,
            label: "Event date",
            tone: "accent" as const,
          },
        ]
      : [];
  }, [eventStartDate]);
  const serviceLocations = useMemo(() => {
    const locations = new Map<
      string,
      { packageId: string; packageName: string; serviceName: string }
    >();
    packages.forEach((item) =>
      item.serviceEngagements.forEach((service) => {
        locations.set(service.id, {
          packageId: item.id,
          packageName: item.name,
          serviceName: service.name,
        });
      }),
    );
    return locations;
  }, [packages]);
  const visibleSuggestions = useMemo<
    readonly GraphDependencySuggestion[]
  >(() => {
    return (savedSuggestions ?? []).flatMap<GraphDependencySuggestion>(
      (item) => {
        if (item.kind === "PACKAGE") {
          return [
            {
              id: item.id,
              kind: item.kind,
              predecessorPackageId: item.predecessorId,
              successorPackageId: item.successorId,
              blocking: item.blocking,
              source: item.source,
              sourceNodeId: item.predecessorId,
              targetNodeId: item.successorId,
              fromLabel:
                packages.find((pkg) => pkg.id === item.predecessorId)?.name ??
                "Package",
              toLabel:
                packages.find((pkg) => pkg.id === item.successorId)?.name ??
                "Package",
              reason: item.rationale || item.reason,
              confidence: item.confidence,
            },
          ];
        }
        const from = serviceLocations.get(item.predecessorId);
        const to = serviceLocations.get(item.successorId);
        if (!from || !to) return [];
        return [
          {
            id: item.id,
            kind: item.kind,
            predecessorPackageId: from.packageId,
            successorPackageId: to.packageId,
            blocking: item.blocking,
            source: item.source,
            sourceNodeId: `service-${item.predecessorId}`,
            targetNodeId: `service-${item.successorId}`,
            fromLabel: `${from.serviceName} · ${from.packageName}`,
            toLabel: `${to.serviceName} · ${to.packageName}`,
            sourceServiceId: item.predecessorId,
            targetServiceId: item.successorId,
            reason: item.rationale || item.reason,
            confidence: item.confidence,
          },
        ];
      },
    );
  }, [packages, savedSuggestions, serviceLocations]);
  useEffect(() => {
    if (!showSuggestions || !savedSuggestions?.length) return;
    const serviceIds = new Set(
      savedSuggestions
        .filter((item) => item.kind === "SERVICE")
        .flatMap((item) => [item.predecessorId, item.successorId]),
    );
    if (!serviceIds.size) return;
    const packageIds = new Set(
      [...serviceIds].flatMap((id) => {
        const location = serviceLocations.get(id);
        return location ? [location.packageId] : [];
      }),
    );
    setCollapsedPackageIds((current) => {
      const next = new Set(current);
      packageIds.forEach((id) => next.delete(id));
      return next;
    });
  }, [savedSuggestions, serviceLocations, showSuggestions]);
  const selectedPackage =
    packages.find((item) => item.id === selectedPackageId) ?? null;
  const riskCounts = useMemo(() => {
    const counts = new Map<
      string,
      { registered: number; candidates: number }
    >();
    (eventRisks.data ?? []).forEach((risk) => {
      if (
        !risk.affectedPackageId ||
        ["CLOSED", "DISMISSED"].includes(risk.status)
      )
        return;
      const count = counts.get(risk.affectedPackageId) ?? {
        registered: 0,
        candidates: 0,
      };
      if (risk.status === "CANDIDATE") count.candidates += 1;
      else count.registered += 1;
      counts.set(risk.affectedPackageId, count);
    });
    return counts;
  }, [eventRisks.data]);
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
  }, [dependencies, selectedPackageId, showSuggestions, visibleSuggestions]);
  const nodes = useMemo<
    (
      | PackagePlanningNode
      | PackagePlanningLane
      | PackageServiceNode
      | OverlayNode
    )[]
  >(() => {
    const showServices = showServiceLayer || showPackageServices;
    const sorted = [...packages].sort((a, b) => {
      const depth =
        (model.depthByPackageId.get(a.id) ?? 0) -
        (model.depthByPackageId.get(b.id) ?? 0);
      return depth || a.name.localeCompare(b.name);
    });
    const groups =
      arrangement === "critical-path"
        ? [
            {
              key: "critical-path",
              label: "Longest dependency chain",
              packages: sorted,
            },
          ]
        : arrangement === "timeline"
          ? [
              ...PACKAGE_SCHEDULE_WINDOW_ORDER.flatMap((window) => {
                const label = PACKAGE_SCHEDULE_WINDOW_LABELS[window];
                const windowPackages = sorted.filter(
                  (item) => item.scheduleWindow === window,
                );
                return windowPackages.length > 0
                  ? [{ key: label, label, packages: windowPackages }]
                  : [];
              }),
              ...(sorted.some((item) => item.scheduleWindow === null)
                ? [
                    {
                      key: UNSCHEDULED_PACKAGE_LANE_ID,
                      label: "Coverage not set",
                      packages: sorted.filter(
                        (item) => item.scheduleWindow === null,
                      ),
                    },
                  ]
                : []),
            ]
          : Object.entries(
              Object.groupBy(
                sorted,
                (item) =>
                  item.reportingCategory ??
                  item.deliveryStrategy.replaceAll("_", " ").toLowerCase(),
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
      const packagesForLayout = group.packages.filter(
        (item) =>
          showPackageLayer ||
          (showServices &&
            (showServiceLayer || expandedPackageIds.has(item.id)) &&
            item.serviceEngagements.length > 0),
      );
      if (packagesForLayout.length === 0) return;
      const siblingsByDepth = new Map<number, number>();
      const maxDepth = Math.max(
        0,
        ...packagesForLayout.map(
          (item) => model.depthByPackageId.get(item.id) ?? 0,
        ),
      );
      const widestDepth = Math.max(
        1,
        ...Array.from(
          { length: maxDepth + 1 },
          (_, depth) =>
            packagesForLayout.filter(
              (item) => (model.depthByPackageId.get(item.id) ?? 0) === depth,
            ).length,
        ),
      );
      const visibleServicesFor = (item: DeliveryPackage) =>
        showServices && (showServiceLayer || expandedPackageIds.has(item.id))
          ? item.serviceEngagements
          : [];
      const serviceStackHeight =
        Math.max(
          0,
          ...packagesForLayout.map((item) => visibleServicesFor(item).length),
        ) *
        (SERVICE_NODE_HEIGHT + SERVICE_NODE_GAP);
      const nodeStackHeight =
        (showPackageLayer ? NODE_HEIGHT : 0) + serviceStackHeight;
      const primaryNodeWidth = showPackageLayer
        ? NODE_WIDTH
        : SERVICE_NODE_WIDTH;
      const laneWidth =
        orientation === "TB"
          ? CANVAS_PADDING * 2 +
            widestDepth * primaryNodeWidth +
            (widestDepth - 1) * SIBLING_GAP
          : LANE_LABEL_WIDTH +
            CANVAS_PADDING +
            (maxDepth + 1) * (primaryNodeWidth + DEPTH_GAP);
      const laneHeight =
        orientation === "TB"
          ? LANE_LABEL_HEIGHT +
            CANVAS_PADDING +
            (maxDepth + 1) * (nodeStackHeight + DEPTH_GAP)
          : CANVAS_PADDING * 2 +
            widestDepth * nodeStackHeight +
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
            packageCount: showPackageLayer ? group.packages.length : undefined,
            serviceCount: showPackageLayer
              ? undefined
              : packagesForLayout.reduce(
                  (count, item) => count + visibleServicesFor(item).length,
                  0,
                ),
            width: laneWidth,
            height: laneHeight,
            orientation,
          },
        });
      }

      packagesForLayout.forEach((item) => {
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
                  sibling * (primaryNodeWidth + SIBLING_GAP),
                y:
                  (arrangement === "critical-path"
                    ? CANVAS_PADDING
                    : LANE_LABEL_HEIGHT + CANVAS_PADDING) +
                  depth * (nodeStackHeight + DEPTH_GAP),
              }
            : {
                x:
                  (arrangement === "critical-path"
                    ? CANVAS_PADDING
                    : LANE_LABEL_WIDTH + CANVAS_PADDING) +
                  depth * (primaryNodeWidth + DEPTH_GAP),
                y:
                  groupStart +
                  CANVAS_PADDING +
                  sibling * (nodeStackHeight + SIBLING_GAP),
              };
        if (showPackageLayer) {
          packageNodes.push({
            id: item.id,
            type: "package",
            position: packagePosition,
            draggable: false,
            data: {
              deliveryPackage: item,
              critical: model.criticalPackageIds.has(item.id),
              planningIncomplete: planningIncompletePackageIds.has(item.id),
              focus: !selectedPackageId
                ? "default"
                : selectedPackageId === item.id
                  ? "selected"
                  : relatedPackageIds.has(item.id)
                    ? "related"
                    : "dimmed",
              orientation,
            },
          });
        }
        visibleServicesFor(item).forEach((service, serviceIndex) => {
          serviceNodes.push({
            id: `service-${service.id}`,
            type: "service",
            position: {
              x:
                packagePosition.x +
                (showPackageLayer ? (NODE_WIDTH - SERVICE_NODE_WIDTH) / 2 : 0),
              y:
                packagePosition.y +
                (showPackageLayer ? NODE_HEIGHT + SERVICE_NODE_GAP : 0) +
                serviceIndex * (SERVICE_NODE_HEIGHT + SERVICE_NODE_GAP),
            },
            draggable: false,
            selectable: true,
            data: {
              service,
              packageName: item.name,
              showPackageContext: !showPackageLayer,
              dimmed: selectedServiceId
                ? service.id !== selectedServiceId
                : !!selectedPackageId && !relatedPackageIds.has(item.id),
            },
          });
        });
      });
      laneOffset +=
        (orientation === "TB" ? laneWidth : laneHeight) + CANVAS_PADDING;
    });

    const packageYValues = packageNodes.map((node) => node.position.y);
    const graphMidpointY = packageYValues.length
      ? (Math.min(...packageYValues) + Math.max(...packageYValues)) / 2
      : 0;
    const riskNodes: OverlayNode[] = overlays.includes("risks")
      ? packageNodes
          .filter((node) => riskCounts.has(node.id))
          .map((node) => {
            // Place callouts toward the nearest outside edge of the graph so
            // they float clear of cards and do not crowd links between rows.
            const below = node.position.y <= graphMidpointY;
            const savedOffset =
              riskLayout.eventId === eventId
                ? riskLayout.offsets[node.id]
                : undefined;
            const offset = savedOffset ?? {
              x: (NODE_WIDTH - OVERLAY_W) / 2,
              y: below ? NODE_HEIGHT + 28 : -112,
            };
            const horizontalDistance =
              offset.x + OVERLAY_W / 2 - NODE_WIDTH / 2;
            const verticalDistance = offset.y + 28 - NODE_HEIGHT / 2;
            const attachment =
              Math.abs(horizontalDistance) > Math.abs(verticalDistance)
                ? horizontalDistance < 0
                  ? "right"
                  : "left"
                : verticalDistance < 0
                  ? "bottom"
                  : "top";
            return {
              id: `risk-${node.id}`,
              type: "overlay",
              position: {
                x: node.position.x + offset.x,
                y: node.position.y + offset.y,
              },
              draggable: canManageRiskLayout,
              selectable: false,
              zIndex: 5,
              data: {
                kind: "risk",
                attachment,
                canDrag: canManageRiskLayout,
                title: `${riskCounts.get(node.id)?.registered ?? 0} registered · ${riskCounts.get(node.id)?.candidates ?? 0} to review`,
                subtitle: `${node.data.deliveryPackage.name} · Open risk review for details`,
                dimmed: node.data.focus === "dimmed",
              },
            };
          })
      : [];
    return [...laneNodes, ...packageNodes, ...serviceNodes, ...riskNodes];
  }, [
    arrangement,
    showPackageLayer,
    showPackageServices,
    showServiceLayer,
    expandedPackageIds,
    model,
    orientation,
    overlays,
    packages,
    planningIncompletePackageIds,
    relatedPackageIds,
    selectedPackageId,
    selectedServiceId,
    riskCounts,
    riskLayout,
    eventId,
    canManageRiskLayout,
  ]);

  const [flowNodes, setFlowNodes] = useState<PlanningFlowNode[]>(nodes);
  const hasVisibleGraphNodes = nodes.some(
    (node) =>
      node.type === "package" ||
      node.type === "service" ||
      node.type === "overlay",
  );
  useEffect(() => setFlowNodes(nodes), [nodes]);
  const handleNodesChange: OnNodesChange<PlanningFlowNode> = (changes) => {
    setFlowNodes((current) =>
      applyNodeChanges<PlanningFlowNode>(changes, current),
    );
  };
  const persistRiskNodePosition = (
    _event: unknown,
    node: { id: string; position: XYPosition },
  ) => {
    if (!eventId || !node.id.startsWith("risk-")) return;
    const packageId = node.id.slice("risk-".length);
    const packageNode = nodes.find((item) => item.id === packageId);
    if (!packageNode) return;
    const offsets =
      riskLayout.eventId === eventId ? { ...riskLayout.offsets } : {};
    offsets[packageId] = {
      x: node.position.x - packageNode.position.x,
      y: node.position.y - packageNode.position.y,
    };
    setRiskLayout({ eventId, offsets });
    try {
      localStorage.setItem(
        `eventorch:${eventId}:coordination-risk-layout`,
        JSON.stringify(offsets),
      );
    } catch {
      // Dragging still works when browser storage is unavailable.
    }
  };

  const edges = useMemo<Edge[]>(() => {
    const persistedEdges = dependencies
      .filter((item) => item.status !== "WAIVED")
      .map((item) => {
        const critical = model.criticalDependencyIds.has(item.id);
        const plannedPrerequisite =
          Boolean(item.handoff) && item.blocking && item.status === "ACTIVE";
        const selectionHit =
          !!selectedPackageId &&
          (item.predecessorPackageId === selectedPackageId ||
            item.successorPackageId === selectedPackageId);
        const dimmed = !!selectedPackageId && !selectionHit;
        const highlightingPrerequisites = overlays.includes("blockers");
        const emphasizePrerequisite =
          highlightingPrerequisites && plannedPrerequisite;
        const color =
          item.status === "SATISFIED"
            ? "var(--foreground-muted)"
            : "var(--primary)";
        const edgeColor = emphasizePrerequisite ? "var(--warning)" : color;
        const lagDescription = item.lagDays
          ? `, with a ${item.lagDays}-day delay`
          : "";
        return {
          id: item.id,
          source: item.predecessorPackageId,
          target: item.successorPackageId,
          type: "smoothstep",
          animated: plannedPrerequisite,
          interactionWidth: 20,
          data: {
            description: !item.handoff
              ? `Saved link needs scope review. ${item.reason ?? ""}`
              : item.handoff.scope === "HANDOFF"
                ? `${item.handoff.prerequisite} is needed for ${item.handoff.waitingWork}. Other preparation can continue.`
                : `${dependencyTypeLabel(item.dependencyType)}${lagDescription}. ${item.reason ?? ""}`,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: edgeColor,
            width: 12,
            height: 12,
          },
          style: {
            stroke: edgeColor,
            strokeDasharray: "none",
            strokeWidth: emphasizePrerequisite ? 3 : critical ? 2 : 1.5,
            opacity: dimmed
              ? 0.2
              : !highlightingPrerequisites
                ? 0.18
                : item.status === "SATISFIED"
                  ? 0.6
                  : 1,
          },
        };
      });
    const suggestedEdges = showSuggestions
      ? visibleSuggestions
          .filter((suggestion) =>
            connectionLayers.includes(
              suggestion.kind === "PACKAGE" ? "packages" : "services",
            ),
          )
          .map((suggestion) => {
            const selectionHit =
              (!!selectedPackageId &&
                (suggestion.predecessorPackageId === selectedPackageId ||
                  suggestion.successorPackageId === selectedPackageId)) ||
              (!!selectedServiceId &&
                (suggestion.sourceServiceId === selectedServiceId ||
                  suggestion.targetServiceId === selectedServiceId));
            const dimmed =
              !!(selectedPackageId || selectedServiceId) && !selectionHit;
            const highlightingPrerequisites = overlays.includes("blockers");
            const isSuggestedPrerequisite = suggestion.blocking;
            const emphasizePrerequisite =
              highlightingPrerequisites && isSuggestedPrerequisite;
            const edgeColor = isSuggestedPrerequisite
              ? "var(--warning)"
              : "var(--primary)";
            return {
              id: suggestion.id,
              source: suggestion.sourceNodeId,
              target: suggestion.targetNodeId,
              type: "smoothstep",
              animated: false,
              interactionWidth: 20,
              data: {
                description: `${suggestion.source?.startsWith("RULES_FALLBACK_") ? "Rule-based planning check" : "AI suggestion"}. ${suggestion.blocking ? "Suggested dependency" : "Suggested coordination link"}. ${suggestion.reason}`,
              },
              markerEnd: {
                type: MarkerType.ArrowClosed,
                color: edgeColor,
                width: 12,
                height: 12,
              },
              style: {
                stroke: edgeColor,
                strokeDasharray: "6 6",
                strokeWidth: emphasizePrerequisite
                  ? 3
                  : isSuggestedPrerequisite
                    ? 2
                    : 1.5,
                opacity: dimmed
                  ? 0.2
                  : !highlightingPrerequisites
                    ? 0.18
                    : emphasizePrerequisite
                      ? 1
                      : suggestion.confidence === "HIGH"
                        ? 0.9
                        : suggestion.confidence === "MEDIUM"
                          ? 0.75
                          : 0.55,
              },
            };
          })
      : [];
    const riskEdges =
      showPackageLayer && overlays.includes("risks")
        ? packages
            .filter((item) => riskCounts.has(item.id))
            .map((item) => ({
              id: `risk-edge-${item.id}`,
              source: `risk-${item.id}`,
              target: item.id,
              type: "riskSketch",
              style: {
                stroke: "var(--danger)",
                strokeWidth: 1.75,
                strokeDasharray: "2 5",
                opacity:
                  selectedPackageId && !relatedPackageIds.has(item.id)
                    ? 0.2
                    : 0.85,
              },
            }))
        : [];
    // Services are contextual satellites: this thin attachment line shows
    // package membership without presenting the service as a dependency.
    const serviceEdges = packages.flatMap((item) =>
      showPackageServices && expandedPackageIds.has(item.id)
        ? item.serviceEngagements.map((service) => ({
            id: `package-service-${item.id}-${service.id}`,
            source: item.id,
            target: `service-${service.id}`,
            type: "smoothstep",
            selectable: false,
            data: { serviceMembership: true },
            style: {
              stroke: "var(--primary-subtle)",
              strokeWidth: 0.75,
              opacity:
                selectedPackageId && !relatedPackageIds.has(item.id)
                  ? 0.15
                  : 0.6,
            },
          }))
        : [],
    );
    const persistedServiceEdges = serviceDependencies
      .filter((item) => item.status !== "WAIVED")
      .map((item) => {
        const selected =
          selectedServiceId === item.predecessorServiceId ||
          selectedServiceId === item.successorServiceId;
        const critical = model.criticalServiceDependencyIds.has(item.id);
        const plannedPrerequisite =
          Boolean(item.handoff) && item.status === "ACTIVE" && item.blocking;
        const highlightingPrerequisites = overlays.includes("blockers");
        const emphasizePrerequisite =
          highlightingPrerequisites && plannedPrerequisite;
        const color =
          item.status === "SATISFIED"
            ? "var(--foreground-muted)"
            : emphasizePrerequisite
              ? "var(--warning)"
              : "var(--primary)";
        return {
          id: `service-dependency-${item.id}`,
          source: `service-${item.predecessorServiceId}`,
          target: `service-${item.successorServiceId}`,
          type: "smoothstep",
          animated: plannedPrerequisite,
          interactionWidth: 20,
          data: {
            description: item.reason ?? "Service handoff",
            serviceDependency: true,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color,
            width: 12,
            height: 12,
          },
          style: {
            stroke: color,
            strokeWidth: critical
              ? 3
              : emphasizePrerequisite
                ? 2.5
                : selected
                  ? 2
                  : 1.5,
            opacity:
              selectedServiceId && !selected
                ? 0.2
                : !highlightingPrerequisites
                  ? 0.18
                  : item.status === "SATISFIED"
                    ? 0.45
                    : 1,
          },
        };
      });
    return [
      ...(showPackageLayer ? persistedEdges : []),
      ...suggestedEdges,
      ...riskEdges,
      ...(showPackageServices ? serviceEdges : []),
      ...(showServiceLayer ? persistedServiceEdges : []),
    ];
  }, [
    dependencies,
    connectionLayers,
    showPackageLayer,
    showPackageServices,
    showServiceLayer,
    expandedPackageIds,
    model.criticalDependencyIds,
    model.criticalServiceDependencyIds,
    overlays,
    packages,
    relatedPackageIds,
    riskCounts,
    selectedPackageId,
    selectedServiceId,
    serviceDependencies,
    showSuggestions,
    visibleSuggestions,
  ]);

  // Skeletons mirror the real layout (summary row, then canvas) so the page
  // does not visibly jump once the workspace resolves.
  if (isLoading) {
    return (
      <div className="flex min-h-96 flex-1 flex-col gap-3 p-4">
        <LoadingSkeleton className="h-14 w-full" />
        <LoadingSkeleton className="min-h-64 w-full flex-1" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex min-h-96 flex-1 items-center justify-center p-6">
        <EmptyState
          icon={<Icon name="Danger" size={24} />}
          title="Unable to load the plan"
          description="The package timeline could not be loaded. Your work has not been lost — try again."
          actions={
            <ActionButton
              type="button"
              icon={<Icon name="Refresh" size={14} />}
              isLeftIconVisible
              onClick={onRetry}
            >
              Try again
            </ActionButton>
          }
        />
      </div>
    );
  }

  return (
    <main
      className={cn(
        "flex min-h-0 w-full flex-col overflow-hidden bg-surface text-foreground",
        // This route hides the breadcrumb, so only the 56px app header and its
        // 1px border sit above the timeline workspace.
        fullscreen
          ? "min-h-0 flex-1"
          : "h-[calc(100svh-var(--spacing)*14-1px)]",
      )}
    >
      <header className="flex shrink-0 flex-col gap-3 border-b border-border bg-surface px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <ActionButton
            type="button"
            href={`/events/${eventId}/coordination/master-plan`}
            icon={<Icon name="ArrowLeft2" size={14} />}
            isLeftIconVisible
            size="sm"
            variant="outline"
          >
            Packages
          </ActionButton>
          <div className="min-w-0">
            <h1 className="truncate font-sans text-xl font-semibold">
              Timeline & dependencies
            </h1>
            <p className="text-xs text-foreground-muted">
              Group packages by event coverage; readiness dates must stay before
              the event.
            </p>
          </div>
        </div>
        {/*
          Only the two primary views and the fullscreen escape live in the
          header. Graph-shaping controls sit on their own wrapping row below, so
          the toolbar can no longer push its last control off a 1440px screen.
        */}
        <div className="flex shrink-0 items-center gap-2">
          <SegmentedControl
            className="**:data-[slot=toggle-group-item]:h-7 **:data-[slot=toggle-group-item]:gap-1 **:data-[slot=toggle-group-item]:px-2 **:data-[slot=toggle-group-item]:text-xs"
            size="sm"
            type="single"
            value={mode}
            variant="outline"
            onValueChange={(value) => value && setMode(value as WorkspaceMode)}
          >
            <SegmentedControlOption value="graph">
              <Icon name="Diagram" size={14} />
              Graph
            </SegmentedControlOption>
            <SegmentedControlOption value="timeline">
              <Icon name="Calendar" size={14} />
              Timeline
            </SegmentedControlOption>
          </SegmentedControl>
          {!fullscreen && eventId ? (
            <ActionButton
              type="button"
              ariaLabel="Open full screen"
              href={`/events/${eventId}/coordination/master-plan/fullscreen`}
              icon={<Icon name="Export" size={14} />}
              isIconOnly
              size="icon"
              variant="outline"
            />
          ) : null}
        </div>
      </header>

      {packages.length ? (
        <PlanningStatusBar
          criticalCount={model.criticalPackageIds.size}
          packageDependencyCount={
            dependencies.filter((item) => item.status !== "WAIVED").length
          }
          serviceDependencyCount={
            serviceDependencies.filter((item) => item.status !== "WAIVED")
              .length
          }
          implausibleCount={model.implausiblePackageIds.size}
          packageCount={packages.length}
          suggestionCount={showSuggestions ? visibleSuggestions.length : 0}
          suggestionFallbackCount={
            showSuggestions ? fallbackSuggestionCount : 0
          }
          suggestionsPending={
            isGeneratingSuggestionDraft || isLoadingSuggestionDraft
          }
          unscheduledCount={model.provisionalPackageIds.size}
        />
      ) : null}

      {eventTimezoneConfigured === false ? (
        <InlineNotice
          className="mx-4 mt-2 w-auto"
          title="Event timezone is missing"
          tone="warning"
        >
          Date-only overdue checks and event-start-based automatic acceptance
          cannot be evaluated safely until a planner sets the event timezone.
        </InlineNotice>
      ) : null}

      {suggestionGenerationFailed ? (
        <InlineNotice
          className="mx-4 mt-2 w-auto"
          title="Dependency suggestions could not be prepared"
          tone="danger"
        >
          The approved plans and saved dependency links were left unchanged. Use
          Set up dependencies to add the links manually.
        </InlineNotice>
      ) : null}
      {suggestionLoadFailed ? (
        <InlineNotice
          className="mx-4 mt-2 w-auto"
          title="Saved suggestions could not be loaded"
          tone="danger"
          actions={
            <ActionButton
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setSuggestionLoadFailed(false);
                setLoadedSuggestionStatus(null);
              }}
            >
              Retry
            </ActionButton>
          }
        >
          Try again to show the proposals. No dependency links were changed.
        </InlineNotice>
      ) : null}

      {packages.length && mode === "graph" ? (
        <div className="z-10 shrink-0 border-b border-border bg-surface px-4 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {mode === "graph" ? (
              <ActionButton
                type="button"
                aria-expanded={viewOptionsOpen}
                aria-pressed={viewOptionsOpen}
                aria-controls={
                  viewOptionsOpen ? "planning-view-options" : undefined
                }
                className={cn(
                  "h-8 gap-1.5 px-2.5 text-xs",
                  viewOptionsOpen &&
                    "bg-accent text-accent-foreground hover:bg-accent hover:text-accent-foreground",
                )}
                icon={<Icon name="Settings" size={14} />}
                isLeftIconVisible
                size="sm"
                variant="outline"
                onClick={() => setViewOptionsOpen((open) => !open)}
              >
                {viewOptionsOpen ? "Hide options" : "View options"}
              </ActionButton>
            ) : null}
            {canManageDependencies ? (
              <div className="flex flex-wrap items-center gap-2">
                <ActionButton
                  type="button"
                  className="h-8 gap-1.5 px-3 text-xs"
                  icon={<Icon name="Hierarchy" size={14} />}
                  isLeftIconVisible
                  size="sm"
                  variant={hasDependencyRecords ? "primary" : "outline"}
                  onClick={() => {
                    setDependencySetupOpen(true);
                  }}
                >
                  {hasDependencyRecords
                    ? "Edit dependencies"
                    : "Set up dependencies"}
                </ActionButton>
              </div>
            ) : null}
          </div>
          {mode === "graph" && viewOptionsOpen ? (
            <div
              className="-mx-4 mt-2 flex flex-wrap items-start gap-x-4 gap-y-3 border-t border-border px-6 pt-2"
              id="planning-view-options"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-foreground-muted">
                  Group
                </span>
                <ArrangementToggle
                  activeStyle="default"
                  className="**:data-[slot=toggle-group-item]:h-8 **:data-[slot=toggle-group-item]:gap-1 **:data-[slot=toggle-group-item]:px-2.5"
                  onChange={setArrangement}
                  value={arrangement}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-foreground-muted">
                  Flow
                </span>
                <OrientationToggle
                  activeStyle="default"
                  className="**:data-[slot=toggle-group-item]:h-8 **:data-[slot=toggle-group-item]:px-2.5"
                  onChange={setOrientation}
                  value={orientation}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-foreground-muted">
                  Highlight
                </span>
                <OverlayToggle
                  activeStyle="default"
                  className="**:data-[slot=toggle-group-item]:h-8 **:data-[slot=toggle-group-item]:gap-1 **:data-[slot=toggle-group-item]:px-2.5"
                  onChange={setOverlays}
                  value={overlays}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-foreground-muted">
                  Show
                </span>
                <SegmentedControl
                  aria-label="Show graph layers"
                  className="**:data-[slot=toggle-group-item]:h-8 **:data-[slot=toggle-group-item]:gap-1 **:data-[slot=toggle-group-item]:px-2.5"
                  onValueChange={(next) => {
                    const layers = next as GraphConnectionLayer[];
                    const normalizedLayers = layers.includes("packages")
                      ? layers
                      : layers.filter((layer) => layer !== "package-services");
                    setConnectionLayers(normalizedLayers);
                    setSelectedPackageId(null);
                    setSelectedServiceId(null);
                    setSelectedDependencyId(null);
                  }}
                  size="sm"
                  type="multiple"
                  value={connectionLayers}
                  variant="outline"
                >
                  <SegmentedControlOption
                    aria-label="Show package cards and package dependencies"
                    value="packages"
                  >
                    <Icon name="Hierarchy" size={13} />
                    <span className="text-xs">Packages</span>
                  </SegmentedControlOption>
                  <SegmentedControlOption
                    aria-label="Show service cards and service dependencies"
                    value="services"
                  >
                    <Icon name="Briefcase" size={13} />
                    <span className="text-xs">Services</span>
                  </SegmentedControlOption>
                  <SegmentedControlOption
                    aria-label="Show services attached to their packages"
                    disabled={!showPackageLayer}
                    value="package-services"
                  >
                    <Icon name="Element3" size={13} />
                    <span className="text-xs">Package services</span>
                  </SegmentedControlOption>
                </SegmentedControl>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {packages.length === 0 ? (
        /* Missing prerequisite, not a dead end: scheduling depends on packages
           existing, so this offers the action that creates them. */
        <div className="flex flex-1 items-center justify-center p-6">
          <EmptyState
            icon={<Icon name="Diagram" size={24} />}
            title="Nothing to sequence yet"
            description="Timing and dependencies are planned between delivery packages. Create the packages first, then return here to sequence them."
            actions={
              eventId ? (
                <ActionButton
                  type="button"
                  href={`/events/${eventId}/coordination/master-plan`}
                  icon={<Icon name="ArrowRight" size={14} />}
                  isLeftIconVisible
                >
                  Go to packages
                </ActionButton>
              ) : null
            }
          />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <section className="relative h-full min-h-0 min-w-0 flex-1 overflow-hidden">
            {mode === "timeline" ? (
              <Gantt
                className="absolute inset-0 h-auto! min-h-0! rounded-none border-0"
                granularity={timelineGranularity}
                items={model.items}
                laneColumnLabel="Event phase"
                lanes={model.lanes}
                milestones={eventMilestones}
                nowMarker={new Date()}
                range={model.range}
                selectedItemId={selectedPackageId}
                onItemClick={(item) => setSelectedPackageId(item.id)}
              />
            ) : hasVisibleGraphNodes ? (
              <ReactFlow
                edges={edges}
                fitView
                fitViewOptions={{ maxZoom: 0.9, minZoom: 0.45, padding: 0.18 }}
                key={`${arrangement}-${orientation}-${Array.from(expandedPackageIds).sort().join(",")}`}
                maxZoom={1.4}
                minZoom={0.3}
                nodes={flowNodes}
                nodesDraggable={canManageRiskLayout}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                onNodesChange={handleNodesChange}
                onNodeDragStop={persistRiskNodePosition}
                onEdgeClick={(_event, edge) => {
                  if (edge.data?.serviceMembership === true) return;
                  setSelectedPackageId(null);
                  setSelectedServiceId(null);
                  setSelectedDependencyId((current) =>
                    current === edge.id ? null : edge.id,
                  );
                }}
                onNodeClick={(_event, node) => {
                  setSelectedDependencyId(null);
                  if (node.type === "service") {
                    const serviceId = node.id.replace(/^service-/, "");
                    setSelectedPackageId(null);
                    setSelectedServiceId((current) =>
                      current === serviceId ? null : serviceId,
                    );
                  } else {
                    setSelectedServiceId(null);
                    const packageId = node.id;
                    setSelectedPackageId(packageId);
                  }
                }}
                onPaneClick={() => {
                  setSelectedPackageId(null);
                  setSelectedServiceId(null);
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
                <Controls
                  position="bottom-right"
                  showInteractive={false}
                  style={{ bottom: 8 }}
                />
                <Panel position="top-left">
                  <div className="space-y-1.5 rounded-md border border-border bg-surface/90 px-3 py-2 text-xs text-foreground-muted backdrop-blur">
                    {overlays.includes("blockers") ? (
                      <>
                        <div className="flex items-center gap-2">
                          <span className="inline-block h-0.5 w-5 rounded-full bg-warning" />
                          Dependencies
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="inline-block h-0.5 w-5 rounded-full bg-primary" />
                          Other links
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="inline-block h-0.5 w-5 rounded-full bg-primary" />
                        Dependency link
                      </div>
                    )}
                    {showSuggestions ? (
                      <>
                        {blockingSuggestionCount > 0 ? (
                          <div className="flex items-center gap-2">
                            <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-warning" />
                            Suggested dependency
                          </div>
                        ) : null}
                        {visibleSuggestions.some((item) => !item.blocking) ? (
                          <div className="flex items-center gap-2">
                            <span className="inline-block h-0.5 w-5 border-t border-dashed border-primary" />
                            Suggested coordination link
                          </div>
                        ) : null}
                      </>
                    ) : null}
                  </div>
                </Panel>
              </ReactFlow>
            ) : (
              <div className="flex h-full items-center justify-center p-6">
                <EmptyState
                  icon={<Icon name="Diagram" size={24} />}
                  title="No graph layers selected"
                  description="Choose Packages, Services, or Package services to show those cards and their connections."
                />
              </div>
            )}
          </section>
          <PackageInspector
            selectedPackage={selectedPackage}
            planningIncomplete={
              selectedPackage
                ? planningIncompletePackageIds.has(selectedPackage.id)
                : false
            }
            selectedService={
              packages
                .flatMap((item) => item.serviceEngagements)
                .find((service) => service.id === selectedServiceId) ?? null
            }
            selectedDependencyId={selectedDependencyId}
            dependencies={dependencies}
            serviceDependencies={serviceDependencies}
            canManageDependencies={canManageDependencies}
            actor={actor}
            currentTeamMemberId={currentTeamMemberId}
            teamMembers={teamMembers}
            onRecordPackageDependencyFulfillment={async (
              dependencyId,
              note,
            ) => {
              const dependency = dependencies.find(
                (item) => item.id === dependencyId,
              );
              if (!dependency) return false;
              try {
                await setPackageDependencyStatus.mutateAsync({
                  dependencyId,
                  status: "SATISFIED",
                  fulfillmentNote: note,
                  packageIds: [
                    dependency.predecessorPackageId,
                    dependency.successorPackageId,
                  ],
                });
                feedback.success("Handoff recorded as fulfilled.");
                return true;
              } catch (error) {
                feedback.error(
                  error,
                  "Unable to record this handoff as fulfilled.",
                );
                return false;
              }
            }}
            onMarkServiceDependencyReady={(dependencyId) =>
              setServiceDependencyStatus.mutate({
                dependencyId,
                status: "SATISFIED",
              })
            }
            onAssignPackageDependencyOwner={async (
              dependencyId,
              ownerPackageMemberId,
            ) => {
              const dependency = dependencies.find(
                (item) => item.id === dependencyId,
              );
              if (!dependency) return false;
              try {
                await assignPackageDependencyOwner.mutateAsync({
                  packageId: dependency.predecessorPackageId,
                  dependencyId,
                  ownerPackageMemberId,
                });
                feedback.success("Handoff owner updated.");
                return true;
              } catch (error) {
                feedback.error(error, "Unable to update the handoff owner.");
                return false;
              }
            }}
            onClose={() => {
              setSelectedPackageId(null);
              setSelectedServiceId(null);
              setSelectedDependencyId(null);
            }}
            suggestions={visibleSuggestions}
            packages={packages}
            expanded={
              selectedPackage
                ? expandedPackageIds.has(selectedPackage.id)
                : false
            }
            onToggleExpanded={() => {
              if (!selectedPackage) return;
              setCollapsedPackageIds((current) => {
                const next = new Set(current);
                if (expandedPackageIds.has(selectedPackage.id))
                  next.add(selectedPackage.id);
                else next.delete(selectedPackage.id);
                return next;
              });
            }}
          />
        </div>
      )}
      {eventId && canManageDependencies ? (
        <DependencySetupFlow
          eventId={eventId}
          open={dependencySetupOpen}
          packages={packages}
          dependencies={dependencies}
          serviceDependencies={serviceDependencies}
          status={dependencySetupStatus}
          onOpenChange={(open) => {
            setDependencySetupOpen(open);
            if (!open && dependencySetupStatus === "AI_REVIEW") {
              setLoadedSuggestionStatus(null);
            }
          }}
        />
      ) : null}
    </main>
  );
}

interface PackageInspectorProps {
  readonly selectedPackage: DeliveryPackage | null;
  readonly planningIncomplete: boolean;
  readonly selectedService:
    | import("@eventorch/api/contracts/coordination-commercial").ServiceEngagement
    | null;
  readonly selectedDependencyId: string | null;
  readonly dependencies: PackagePlanningCanvasProps["dependencies"];
  readonly serviceDependencies: PackagePlanningCanvasProps["serviceDependencies"];
  readonly suggestions: readonly GraphDependencySuggestion[];
  readonly packages: readonly DeliveryPackage[];
  readonly canManageDependencies: boolean;
  readonly actor: EventAuthorizationSnapshot | null;
  readonly currentTeamMemberId: string | null;
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly onRecordPackageDependencyFulfillment: (
    dependencyId: string,
    note: string,
  ) => Promise<boolean>;
  readonly onMarkServiceDependencyReady: (dependencyId: string) => void;
  readonly onAssignPackageDependencyOwner: (
    dependencyId: string,
    ownerPackageMemberId: string,
  ) => Promise<boolean>;
  readonly onClose: () => void;
  readonly expanded: boolean;
  readonly onToggleExpanded: () => void;
}

/** Provides focused package and dependency reference without mutating the plan. */
function PackageInspector({
  selectedPackage: currentPackage,
  planningIncomplete,
  selectedService: currentService,
  selectedDependencyId: currentDependencyId,
  dependencies,
  serviceDependencies,
  suggestions,
  packages,
  canManageDependencies,
  actor,
  currentTeamMemberId,
  teamMembers,
  onRecordPackageDependencyFulfillment,
  onMarkServiceDependencyReady,
  onAssignPackageDependencyOwner,
  onClose,
  expanded,
  onToggleExpanded,
}: PackageInspectorProps) {
  const currentSelection = {
    selectedPackage: currentPackage,
    selectedService: currentService,
    selectedDependencyId: currentDependencyId,
  };
  const hasPackageDependency = dependencies.some(
    (item) => item.id === currentDependencyId,
  );
  const hasServiceDependency = serviceDependencies.some(
    (item) =>
      item.id === currentDependencyId ||
      `service-dependency-${item.id}` === currentDependencyId,
  );
  const hasSuggestion = suggestions.some(
    (item) => item.id === currentDependencyId,
  );
  const hasSelection = Boolean(
    currentPackage ||
    currentService ||
    hasPackageDependency ||
    hasServiceDependency ||
    hasSuggestion,
  );
  const lastSelection = useRef<typeof currentSelection | null>(null);
  if (hasSelection) lastSelection.current = currentSelection;

  const displayedSelection = hasSelection
    ? currentSelection
    : lastSelection.current;
  const selectedPackage = displayedSelection?.selectedPackage ?? null;
  const selectedService = displayedSelection?.selectedService ?? null;
  const selectedDependencyId = displayedSelection?.selectedDependencyId ?? null;
  const [keepContentMounted, setKeepContentMounted] = useState(hasSelection);

  useEffect(() => {
    if (hasSelection) {
      setKeepContentMounted(true);
      return;
    }
    if (!keepContentMounted) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const timeout = window.setTimeout(
      () => setKeepContentMounted(false),
      reducedMotion ? 0 : 300,
    );
    return () => window.clearTimeout(timeout);
  }, [hasSelection, keepContentMounted]);

  const selectedDependency = dependencies.find(
    (item) => item.id === selectedDependencyId,
  );
  const selectedServiceDependency = serviceDependencies.find(
    (item) =>
      item.id === selectedDependencyId ||
      `service-dependency-${item.id}` === selectedDependencyId,
  );
  const selectedSuggestion = suggestions.find(
    (item) => item.id === selectedDependencyId,
  );
  const inspectorClassName = cn(
    "absolute inset-0 z-20 flex h-full min-h-0 justify-end overflow-hidden border-l border-border bg-surface transition-[width,opacity] duration-300 ease-in-out motion-reduce:transition-none sm:relative sm:inset-auto sm:z-auto sm:shrink-0",
    hasSelection
      ? "w-full opacity-100 sm:w-80"
      : "pointer-events-none w-full border-l-0 opacity-0 sm:w-0",
  );
  const inspectorScrollAreaClassName =
    "h-full w-full min-w-0 sm:w-80 sm:shrink-0 [&_[data-slot=scroll-area-viewport]>div]:!block [&_[data-slot=scroll-area-viewport]>div]:!w-full [&_[data-slot=scroll-area-viewport]>div]:!min-w-0";
  const packageName = (id: string) =>
    packages.find((item) => item.id === id)?.name ?? "Unknown package";
  const serviceName = (id: string) =>
    packages
      .flatMap((item) => item.serviceEngagements)
      .find((service) => service.id === id)?.name ?? "Unknown service";

  if (!keepContentMounted) {
    return <aside aria-hidden="true" className={inspectorClassName} />;
  }

  if (!selectedPackage && selectedService) {
    const servicePackage = packages.find((item) =>
      item.serviceEngagements.some(
        (service) => service.id === selectedService.id,
      ),
    );
    const relatedServiceDependencies = serviceDependencies.filter(
      (item) =>
        item.predecessorServiceId === selectedService.id ||
        item.successorServiceId === selectedService.id,
    );
    const relatedSuggestions = suggestions.filter(
      (item) =>
        item.sourceServiceId === selectedService.id ||
        item.targetServiceId === selectedService.id,
    );
    const canUpdateServiceDependency =
      Boolean(servicePackage) &&
      ![
        "READY",
        "ACTIVE",
        "DELIVERED",
        "ACCEPTED",
        "CLOSED",
        "CANCELLED",
      ].includes(servicePackage!.lifecycleStatus) &&
      canPackage(
        actor,
        servicePackage!,
        currentTeamMemberId,
        "MANAGE_ASSIGNED_PACKAGE",
      );
    return (
      <aside
        aria-hidden={!hasSelection}
        className={inspectorClassName}
        inert={!hasSelection}
      >
        <ScrollableRegion className={inspectorScrollAreaClassName}>
          <div className="w-full min-w-0 max-w-full p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-mono text-xs text-foreground-muted">
                  {servicePackage?.name ?? "Service"}
                </p>
                <h2 className="mt-1 break-words text-sm font-semibold">
                  {selectedService.name}
                </h2>
              </div>
              <InspectorCloseButton onClick={onClose} />
            </div>
            <p className="mt-1 text-xs text-foreground-muted">
              Service dependency planning
            </p>
            <InspectorSection title="Service links">
              {relatedServiceDependencies.length ? (
                relatedServiceDependencies.map((dependency) => {
                  const outgoing =
                    dependency.predecessorServiceId === selectedService.id;
                  return (
                    <div
                      className="min-w-0 max-w-full rounded-md border border-border bg-surface p-2.5"
                      key={dependency.id}
                    >
                      <p className="break-words text-xs font-medium">
                        {!dependency.handoff
                          ? "Unconfirmed dependency:"
                          : dependency.blocking
                            ? outgoing
                              ? "Enables"
                              : "Waiting on"
                            : "Coordinates with"}{" "}
                        {serviceName(
                          outgoing
                            ? dependency.successorServiceId
                            : dependency.predecessorServiceId,
                        )}
                      </p>
                      <p className="mt-1 break-words text-xs text-foreground-muted">
                        {dependency.reason ?? "No description recorded."}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <StatusPill
                          className="font-normal"
                          variant={
                            dependency.status === "ACTIVE"
                              ? "warning"
                              : dependency.status === "SATISFIED"
                                ? "success"
                                : "secondary"
                          }
                        >
                          {PACKAGE_DEPENDENCY_STATUS_LABELS[dependency.status]}
                        </StatusPill>
                        {dependency.status === "ACTIVE" &&
                        canUpdateServiceDependency ? (
                          <ActionButton
                            type="button"
                            className="h-7 px-2 text-xs"
                            variant="outline"
                            onClick={() =>
                              onMarkServiceDependencyReady(dependency.id)
                            }
                          >
                            Mark ready
                          </ActionButton>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-foreground-muted">
                  No service dependencies recorded.
                </p>
              )}
            </InspectorSection>
            <InspectorSection
              title={`Suggested dependencys (${relatedSuggestions.length})`}
            >
              {relatedSuggestions.length ? (
                relatedSuggestions.map((suggestion) => (
                  <div
                    className="min-w-0 max-w-full rounded-md border border-warning/30 bg-warning/8 p-2.5"
                    key={suggestion.id}
                  >
                    <p className="break-words text-xs font-medium">
                      {suggestion.fromLabel} → {suggestion.toLabel}
                    </p>
                    <p className="mt-1 break-words text-xs text-foreground-muted">
                      {suggestion.reason}
                    </p>
                    <StatusPill className="mt-2" variant="warning">
                      {suggestion.confidence.toLowerCase()} confidence
                    </StatusPill>
                  </div>
                ))
              ) : (
                <p className="text-xs text-foreground-muted">
                  No suggested dependencies for this service.
                </p>
              )}
            </InspectorSection>
          </div>
        </ScrollableRegion>
      </aside>
    );
  }

  if (!selectedPackage) {
    return (
      <aside
        aria-hidden={!hasSelection}
        className={inspectorClassName}
        inert={!hasSelection}
      >
        <ScrollableRegion className={inspectorScrollAreaClassName}>
          <div className="w-full min-w-0 max-w-full p-4">
            {selectedDependency ? (
              <InspectorDetail
                onClose={onClose}
                title="Package dependency"
                description={
                  !selectedDependency.handoff
                    ? `Unconfirmed dependency. ${selectedDependency.reason ?? ""}`
                    : selectedDependency.handoff.scope === "HANDOFF"
                      ? `${selectedDependency.handoff.prerequisite} is needed for ${selectedDependency.handoff.waitingWork}. Other preparation can continue.`
                      : `${dependencyTypeLabel(selectedDependency.dependencyType)}. ${selectedDependency.reason ?? ""}`
                }
                from={packageName(selectedDependency.predecessorPackageId)}
                status={selectedDependency.status.toLowerCase()}
                to={packageName(selectedDependency.successorPackageId)}
              />
            ) : selectedServiceDependency ? (
              <InspectorDetail
                onClose={onClose}
                title="Service dependency"
                description={
                  selectedServiceDependency.reason ?? "Service handoff"
                }
                from={serviceName(
                  selectedServiceDependency.predecessorServiceId,
                )}
                status={selectedServiceDependency.status.toLowerCase()}
                to={serviceName(selectedServiceDependency.successorServiceId)}
              />
            ) : selectedSuggestion ? (
              <InspectorDetail
                onClose={onClose}
                title="Suggested link"
                description={selectedSuggestion.reason}
                from={selectedSuggestion.fromLabel}
                status={`${selectedSuggestion.confidence.toLowerCase()} confidence suggestion`}
                to={selectedSuggestion.toLabel}
              />
            ) : null}
          </div>
        </ScrollableRegion>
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
      aria-hidden={!hasSelection}
      className={inspectorClassName}
      inert={!hasSelection}
    >
      <ScrollableRegion className={inspectorScrollAreaClassName}>
        <div className="w-full min-w-0 max-w-full p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-mono text-xs text-foreground-muted">
                {selectedPackage.packageCode}
              </p>
              <h2 className="mt-1 line-clamp-3 break-words text-sm font-semibold">
                {selectedPackage.name}
              </h2>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <StatusPill className="h-5 px-1.5 py-0 text-xs" variant="outline">
                {packageProgress(selectedPackage)}%
              </StatusPill>
              <InspectorCloseButton onClick={onClose} />
            </div>
          </div>

          <ActionButton
            type="button"
            className="mt-4 h-8 w-full px-3 text-xs"
            icon={<Icon name="Briefcase" size={14} />}
            isLeftIconVisible
            variant="outline"
            onClick={onToggleExpanded}
          >
            {expanded
              ? "Hide services"
              : `Show ${selectedPackage.serviceEngagements.length} services`}
          </ActionButton>

          <dl className="mt-4 space-y-3 rounded-md bg-surface-subtle px-3 py-3 text-xs">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 text-foreground-muted">Planning</dt>
              <dd className="truncate text-right font-medium">
                <StatusPill
                  className="h-5 px-1.5 py-0 text-xs"
                  variant={planningIncomplete ? "warning" : "success"}
                >
                  {planningIncomplete
                    ? selectedPackage.lifecycleStatus === "READY"
                      ? "Review required"
                      : "Planning incomplete"
                    : PACKAGE_STATUS_LABELS[selectedPackage.lifecycleStatus]}
                </StatusPill>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 text-foreground-muted">Health</dt>
              <dd className="truncate text-right font-medium">
                <StatusPill
                  className="h-5 px-1.5 py-0 text-xs"
                  variant={
                    selectedPackage.health === "BLOCKED"
                      ? "danger"
                      : selectedPackage.health === "AT_RISK"
                        ? "warning"
                        : "success"
                  }
                >
                  {PACKAGE_HEALTH_LABELS[selectedPackage.health]}
                </StatusPill>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 text-foreground-muted">
                Readiness window
              </dt>
              <dd className="truncate text-right font-medium">
                {packageDate(selectedPackage.targetStartDate)} –{" "}
                {packageDate(selectedPackage.targetEndDate)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 text-foreground-muted">Progress</dt>
              <dd className="truncate text-right font-medium">
                {
                  selectedPackage.tasks.filter((task) => task.status === "DONE")
                    .length
                }
                /{selectedPackage.tasks.length} tasks ·{" "}
                {
                  selectedPackage.deliverables.filter(
                    (deliverable) =>
                      deliverable.status === "ACCEPTED" ||
                      deliverable.status === "WAIVED",
                  ).length
                }
                /{selectedPackage.deliverables.length} outputs
              </dd>
            </div>
          </dl>
          <details className="mt-2 rounded-md bg-surface-subtle px-3 py-2 text-xs">
            <summary className="cursor-pointer font-medium">
              More package details
            </summary>
            <dl className="mt-3 space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="shrink-0 text-foreground-muted">Delivery</dt>
                <dd className="truncate text-right font-medium">
                  {DELIVERY_STRATEGY_LABELS[selectedPackage.deliveryStrategy]}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="shrink-0 text-foreground-muted">Budget</dt>
                <dd className="truncate text-right font-medium">
                  {BUDGET_TREATMENT_LABELS[selectedPackage.budgetTreatment]}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="shrink-0 text-foreground-muted">
                  Event coverage
                </dt>
                <dd className="truncate text-right font-medium">
                  {packageEventCoverageLabel(
                    selectedPackage.scheduleWindow,
                    selectedPackage.serviceEngagements,
                  )}
                </dd>
              </div>
            </dl>
          </details>
          <InspectorSection
            title={`Work links (${relatedDependencies.length})`}
          >
            {relatedDependencies.map((dependency) => {
              const outgoing =
                dependency.predecessorPackageId === selectedPackage.id;
              const otherId = outgoing
                ? dependency.successorPackageId
                : dependency.predecessorPackageId;
              const sourcePackage = packages.find(
                (item) => item.id === dependency.predecessorPackageId,
              );
              const ownerOptions = sourcePackage
                ? packageServiceCoordinators(
                    sourcePackage.packageTeam,
                    teamMembers,
                  )
                : [];
              const owner =
                ownerOptions.find(
                  (option) =>
                    option.packageMemberId === dependency.ownerPackageMemberId,
                ) ?? null;
              const ownerTeamMember = sourcePackage?.packageTeam.find(
                (member) => member.id === dependency.ownerPackageMemberId,
              );
              const ownerPerson = ownerTeamMember
                ? teamMembers.find(
                    (member) => member.id === ownerTeamMember.teamMemberId,
                  )
                : null;
              const canManageOwner = Boolean(
                canManageDependencies ||
                (outgoing &&
                  sourcePackage &&
                  sourcePackage.lifecycleStatus !== "CLOSED" &&
                  sourcePackage.lifecycleStatus !== "CANCELLED" &&
                  canPackage(
                    actor,
                    sourcePackage,
                    currentTeamMemberId,
                    "MANAGE_ASSIGNED_PACKAGE",
                  )),
              );
              return (
                <PackageDependencyHandoffCard
                  key={dependency.id}
                  canManageOwner={canManageOwner}
                  canRecordFulfillment={canManageDependencies}
                  counterpartName={packageName(otherId)}
                  dependency={dependency}
                  onAssignOwner={(ownerPackageMemberId) =>
                    onAssignPackageDependencyOwner(
                      dependency.id,
                      ownerPackageMemberId,
                    )
                  }
                  onRecordFulfillment={(note) =>
                    onRecordPackageDependencyFulfillment(dependency.id, note)
                  }
                  outgoing={outgoing}
                  ownerName={owner?.name ?? ownerPerson?.name ?? null}
                  ownerOptions={ownerOptions}
                />
              );
            })}
          </InspectorSection>

          <InspectorSection
            title={`Suggestions (${relatedSuggestions.length})`}
          >
            {relatedSuggestions.length ? (
              relatedSuggestions.map((suggestion) => {
                const outgoing =
                  suggestion.predecessorPackageId === selectedPackage.id;
                return (
                  <div
                    className="rounded-md border border-warning/30 bg-warning/8 p-2.5"
                    key={suggestion.id}
                  >
                    <div className="flex min-w-0 items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-xs font-medium">
                          {suggestion.kind === "SERVICE"
                            ? `${suggestion.fromLabel} → ${suggestion.toLabel}`
                            : `${outgoing ? "May block" : "May be blocked by"} ${outgoing ? suggestion.toLabel : suggestion.fromLabel}`}
                        </p>
                        <p className="mt-1 break-words text-xs leading-relaxed text-foreground-muted">
                          {suggestion.reason}
                        </p>
                      </div>
                      <StatusPill
                        className="h-5 shrink-0 px-1.5 py-0 text-xs"
                        variant="warning"
                      >
                        {suggestion.confidence.toLowerCase()}
                      </StatusPill>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs leading-relaxed text-foreground-muted">
                No automatic suggestions for this package yet.
              </p>
            )}
          </InspectorSection>
        </div>
      </ScrollableRegion>
    </aside>
  );
}

/**
 * Explains a selected connector in the stable inspector instead of rendering
 * a tooltip over the graph, where pointer movement can make content flicker.
 */
function InspectorDetail({
  description,
  from,
  status,
  to,
  title,
  onClose,
}: {
  readonly title: string;
  readonly description: string;
  readonly from: string;
  readonly status: string;
  readonly to: string;
  readonly onClose: () => void;
}) {
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="break-words font-mono text-xs text-foreground-muted">
            {title}
          </p>
          <h2 className="mt-1 break-words text-sm font-semibold">{from}</h2>
          <p className="mt-1 break-words text-xs text-foreground-muted">
            to {to}
          </p>
        </div>
        <InspectorCloseButton onClick={onClose} />
      </div>
      <p className="mt-3 break-words text-xs leading-relaxed text-foreground-muted">
        {description}
      </p>
      <p className="mt-3 text-xs capitalize text-foreground-muted">{status}</p>
    </div>
  );
}

function InspectorCloseButton({ onClick }: { readonly onClick: () => void }) {
  return (
    <ActionButton
      type="button"
      ariaLabel="Close details"
      className="size-8 shrink-0"
      icon={<Icon name="X" size={14} />}
      isIconOnly
      size="icon"
      variant="ghost"
      onClick={onClick}
    />
  );
}

/** Groups inspector information without adding another visual separator. */
function InspectorSection({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="mt-6 space-y-2.5">
      <h3 className="text-xs font-semibold text-foreground-muted">{title}</h3>
      {children}
    </section>
  );
}
