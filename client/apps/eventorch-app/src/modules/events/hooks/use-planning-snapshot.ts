// =============================================================================
// ADAPTER BRIDGE — maps the new PlanningDashboardSnapshot (corporate-planning
// backend response) into the legacy PlanningSnapshot shape consumed by the
// existing graph view (graph-view.tsx, planning-react-flow-graph.tsx).
//
// Kept as a thin translation layer so the graph view does not need to be
// rewritten from scratch. If the graph view is ever upgraded to consume the
// new snapshot shape directly, this adapter and planning-snapshot.ts can be
// removed together.
// =============================================================================

import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { dependencies } from "@/lib/tools/dependencies";
import { useMemo } from "react";

import type { CorporateEventPlanService } from "../services/corporate-event-plan.service";
import type {
  DependencyType,
  ServiceStatus,
  ServiceTiming,
} from "../types/orchestration";
import type {
  PlanningSnapshot,
  PlanningSnapshotServiceEdge,
  PlanningSnapshotServiceNode,
} from "../types/planning-snapshot";
import type {
  PlanningDashboardSnapshot,
  ServiceRequirementStatus,
} from "../types/corporate-planning";
import { usePlanningDashboardSnapshotByEvent } from "./use-corporate-plan";

const KNOWN_DEPENDENCY_TYPES = new Set<DependencyType>(["FS", "SS", "FF", "SF"]);
const { useServiceMutation } =
  createServiceHooks<CorporateEventPlanService>(dependencies.CORPORATE_EVENT_PLAN_SERVICE);

function mapServiceStatus(status: ServiceRequirementStatus): ServiceStatus {
  switch (status) {
    case "CONFIRMED":
    case "READY_FOR_COORDINATION":
    case "VALIDATED":
      return "CONFIRMED";
    case "MISSING":
    case "NEEDS_REVIEW":
      return "BLOCKED";
    case "SCOPED":
    case "IDENTIFIED":
    case "REQUIRED":
    case "OPTIONAL":
    case "NOT_APPLICABLE":
    default:
      return "NOT_ASSIGNED";
  }
}

function safeDependencyType(value: string): DependencyType {
  const upper = value.toUpperCase();
  return KNOWN_DEPENDENCY_TYPES.has(upper as DependencyType)
    ? (upper as DependencyType)
    : "FS";
}

function adaptServices(
  nodes: PlanningDashboardSnapshot["serviceGraph"]["nodes"],
): PlanningSnapshotServiceNode[] {
  return nodes.map((node, index) => {
    const status = mapServiceStatus(node.status);
    const isUnresolved = node.status === "MISSING" || node.status === "NEEDS_REVIEW";
    return {
      id: node.id,
      label: node.label,
      timing: (node.timing ?? "PRE_EVENT") as ServiceTiming,
      status,
      vendorRequired: true,
      vendorAssigned: false,
      serviceReady: status === "CONFIRMED",
      blocked: isUnresolved,
      priority: index + 1,
      display: {
        label: node.label,
        tone: isUnresolved ? "danger" : "info",
        summary: node.description ?? "",
        action: null,
      },
    };
  });
}

function adaptDependencies(
  edges: PlanningDashboardSnapshot["dependencyGraph"]["edges"],
  nameToId: Map<string, string>,
): PlanningSnapshotServiceEdge[] {
  const adapted: PlanningSnapshotServiceEdge[] = [];
  for (const edge of edges) {
    const source =
      edge.fromType === "SERVICE" && edge.fromId
        ? edge.fromId
        : nameToId.get(edge.fromNode);
    const target =
      edge.toType === "SERVICE" && edge.toId
        ? edge.toId
        : nameToId.get(edge.toNode);
    if (!source || !target || source === target) continue;
    const criticality = edge.criticality.toUpperCase();
    adapted.push({
      id: edge.id,
      sourceServiceId: source,
      targetServiceId: target,
      dependencyType: safeDependencyType(edge.dependencyType),
      blocking: criticality === "CRITICAL" || criticality === "HIGH",
      activeBlocking: false,
      sourceSatisfied: false,
      critical: criticality === "CRITICAL",
      lagDays: 0,
      reason: edge.reason,
    });
  }
  return adapted;
}

function adaptSnapshot(
  dashboard: PlanningDashboardSnapshot,
): PlanningSnapshot {
  const nameToId = new Map<string, string>(
    dashboard.serviceGraph.nodes.map((node) => [node.label, node.id]),
  );
  const services = adaptServices(dashboard.serviceGraph.nodes);
  const dependencies = adaptDependencies(
    dashboard.dependencyGraph.edges,
    nameToId,
  );
  const total = services.length;
  const ready = services.filter((service) => service.serviceReady).length;
  const blocked = services.filter((service) => service.blocked).length;

  return {
    eventPlan: {
      id: dashboard.overview.eventId ?? "",
      name: dashboard.overview.eventName ?? "Untitled event",
      eventType: null,
      status: "PLANNING",
      attendeeCount: null,
      planningBudget: null,
    },
    services,
    dependencies,
    readiness: {
      serviceReadyPercentage: total ? Math.round((ready / total) * 100) : 0,
      totalServices: total,
      serviceReadyServices: ready,
      blockedServices: blocked,
      graphValid: dashboard.dependencyGraph.valid,
    },
    typeExpectations: {
      eventType: "CORPORATE_EVENT",
      label: dashboard.overview.category ?? "Corporate event",
      summary: dashboard.overview.eventSummary ?? "",
      defaultAttendeeCount: null,
      defaultPlanningBudget: null,
      requiredServiceCount: total,
      defaultDependencyCount: dependencies.length,
      readinessExpectations: [],
    },
    budgetStatus: {
      planningBudget: null,
      totalPlanned: 0,
      remainingBudget: null,
      overBudgetAmount: 0,
      overBudget: false,
    },
    planningForm: { phase: "PLANNING", sections: [] },
    warnings: [],
    lockReadiness: {
      lockable: dashboard.definitionOfDone.canApprove,
      status: dashboard.overview.status === "PLANNING_APPROVED"
        ? "LOCKED"
        : dashboard.definitionOfDone.canApprove
        ? "READY_TO_LOCK"
        : "NOT_READY",
      reasons: [],
      requiredActions: [],
    },
    graph: {
      nodes: services.map((service) => ({
        id: service.id,
        label: service.label,
        status: service.status,
        serviceReady: service.serviceReady,
        blocked: service.blocked,
        priority: service.priority,
        badges: [],
        display: service.display,
      })),
      edges: dependencies.map((edge) => ({
        id: edge.id,
        source: edge.sourceServiceId,
        target: edge.targetServiceId,
        type: edge.dependencyType,
        blocking: edge.blocking,
        activeBlocking: edge.activeBlocking,
        sourceSatisfied: edge.sourceSatisfied,
        label: edge.dependencyType,
        reason: edge.reason,
        critical: edge.critical,
      })),
    },
  };
}

export function usePlanningSnapshot(eventId: string) {
  const query = usePlanningDashboardSnapshotByEvent(eventId);
  const adapted = useMemo<PlanningSnapshot | undefined>(
    () => (query.data ? adaptSnapshot(query.data) : undefined),
    [query.data],
  );
  return { ...query, data: adapted } as typeof query & {
    data: PlanningSnapshot | undefined;
  };
}

interface AddPlanningDependencyVariables {
  readonly eventId: string;
  readonly data: {
    readonly upstreamServiceId: string;
    readonly downstreamServiceId: string;
    readonly dependencyType: DependencyType;
    readonly isBlocking: boolean;
    readonly lagDays: number;
    readonly critical: boolean;
    readonly reason: string;
  };
}

interface RemovePlanningDependencyVariables {
  readonly eventId: string;
  readonly dependencyId: string;
}

interface ChangePlanningServiceStatusVariables {
  readonly eventId: string;
  readonly serviceId: string;
  readonly data: {
    readonly status: ServiceStatus;
  };
}

interface LockPlanningSnapshotVariables {
  readonly eventId: string;
  readonly approval: boolean;
  readonly acknowledgeBudgetOverride: boolean;
}

export function useAddPlanningDependencyMutation() {
  return useServiceMutation(
    (service, input: AddPlanningDependencyVariables) =>
      service.addPlanningDependency(input),
    {
      invalidateQueries: (_, input) => graphQueriesToRefresh(input.eventId),
    },
  );
}

export function useRemovePlanningDependencyMutation() {
  return useServiceMutation(
    (service, input: RemovePlanningDependencyVariables) =>
      service.removePlanningDependency(input),
    {
      invalidateQueries: (_, input) => graphQueriesToRefresh(input.eventId),
    },
  );
}

export function useChangePlanningServiceStatusMutation() {
  return useServiceMutation(
    (service, input: ChangePlanningServiceStatusVariables) =>
      service.changePlanningServiceStatus(input),
    {
      invalidateQueries: (_, input) => graphQueriesToRefresh(input.eventId),
    },
  );
}

export function useLockPlanningSnapshotMutation() {
  return useServiceMutation(
    (service, input: LockPlanningSnapshotVariables) =>
      service.lockPlanningSnapshot(input),
    {
      invalidateQueries: (_, input) => graphQueriesToRefresh(input.eventId),
    },
  );
}

function graphQueriesToRefresh(eventId: string) {
  return [
    queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId),
    queryKeyRegistry.planning.dependencies(eventId),
    queryKeyRegistry.planning.services(eventId),
    queryKeyRegistry.planning.snapshot(eventId),
  ];
}
