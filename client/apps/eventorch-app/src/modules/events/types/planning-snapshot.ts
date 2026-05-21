import type {
  DependencyType,
  EventStatus,
  EventType,
  ServiceStatus,
  ServiceTiming,
} from "./orchestration";

export type PlanningWarningSeverity = "INFO" | "WARNING" | "CRITICAL";

export type ServiceReadinessRequirementType =
  | "PROVIDER_ASSIGNED"
  | "SCHEDULE_SET"
  | "DELIVERABLES_ADDED"
  | "DEPENDENCIES_SATISFIED"
  | "SERVICE_CONFIRMED";

export interface PlanningSnapshot {
  readonly eventPlan: PlanningSnapshotEventPlan;
  readonly services: readonly PlanningSnapshotServiceNode[];
  readonly dependencies: readonly PlanningSnapshotServiceEdge[];
  readonly readiness: PlanningSnapshotReadiness;
  readonly typeExpectations: PlanningSnapshotTypeExpectations;
  readonly budgetStatus: PlanningSnapshotBudgetStatus;
  readonly warnings: readonly PlanningSnapshotWarning[];
  readonly lockReadiness: PlanningSnapshotLockReadiness;
  readonly graph: PlanningSnapshotGraphProjection;
}

export interface PlanningSnapshotEventPlan {
  readonly id: string;
  readonly name: string;
  readonly eventType: EventType | null;
  readonly status: EventStatus;
  readonly attendeeCount: number | null;
  readonly planningBudget: number | null;
}

export interface PlanningSnapshotServiceNode {
  readonly id: string;
  readonly label: string;
  readonly timing: ServiceTiming;
  readonly status: ServiceStatus;
  readonly vendorRequired: boolean;
  readonly vendorAssigned: boolean;
  readonly serviceReady: boolean;
  readonly blocked: boolean;
  readonly priority: number;
  readonly assignmentStatus: "UNASSIGNED" | "ASSIGNED";
  readonly confirmationStatus: "NOT_CONFIRMED" | "CONFIRMED";
  readonly executionStatus: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  readonly canConfirm: boolean;
  readonly confirmationRequirements: readonly string[];
  readonly readinessRequirements: readonly PlanningSnapshotServiceRequirement[];
  readonly blockedReasons: readonly PlanningSnapshotBlockedReason[];
  readonly display: PlanningSnapshotDisplay;
}

export interface PlanningSnapshotServiceRequirement {
  readonly type: ServiceReadinessRequirementType;
  readonly label: string;
  readonly satisfied: boolean;
  readonly message: string | null;
  readonly action: string | null;
}

export interface PlanningSnapshotServiceEdge {
  readonly id: string;
  readonly sourceServiceId: string;
  readonly targetServiceId: string;
  readonly dependencyType: DependencyType;
  readonly blocking: boolean;
  readonly activeBlocking: boolean;
  readonly sourceSatisfied: boolean;
  readonly critical: boolean;
  readonly lagDays: number;
  readonly reason: string | null;
}

export interface PlanningSnapshotReadiness {
  readonly serviceReadyPercentage: number;
  readonly totalServices: number;
  readonly serviceReadyServices: number;
  readonly blockedServices: number;
  readonly graphValid: boolean;
}

export interface PlanningSnapshotTypeExpectations {
  readonly eventType: EventType;
  readonly label: string;
  readonly summary: string;
  readonly defaultAttendeeCount: number | null;
  readonly defaultPlanningBudget: number | null;
  readonly requiredServiceCount: number;
  readonly defaultDependencyCount: number;
  readonly readinessExpectations: readonly string[];
}

export interface PlanningSnapshotBudgetStatus {
  readonly planningBudget: number | null;
  readonly totalPlanned: number;
  readonly remainingBudget: number | null;
  readonly overBudgetAmount: number;
  readonly overBudget: boolean;
}

export interface PlanningSnapshotWarning {
  readonly severity: PlanningWarningSeverity;
  readonly message: string;
  readonly serviceId: string | null;
  readonly dependencyId: string | null;
  readonly action: string | null;
}

export interface PlanningSnapshotLockReadiness {
  readonly lockable: boolean;
  readonly status: "NOT_READY" | "READY_TO_LOCK" | "LOCKED";
  readonly reasons: readonly string[];
  readonly requiredActions: readonly PlanningSnapshotAction[];
}

export interface PlanningSnapshotAction {
  readonly type: "REVIEW_SERVICE" | "RESOLVE_WARNING" | "REVIEW_BUDGET";
  readonly label: string;
  readonly serviceId: string | null;
  readonly dependencyId: string | null;
  readonly primary: boolean;
}

export interface PlanningSnapshotBlockedReason {
  readonly dependencyId: string | null;
  readonly sourceServiceId: string | null;
  readonly sourceServiceName: string | null;
  readonly reason: string;
  readonly action: string;
}

export interface PlanningSnapshotDisplay {
  readonly label: string;
  readonly tone: "success" | "warning" | "danger" | "info";
  readonly summary: string;
  readonly action: string | null;
}

export interface PlanningSnapshotGraphProjection {
  readonly nodes: readonly PlanningSnapshotGraphNode[];
  readonly edges: readonly PlanningSnapshotGraphEdge[];
}

export interface PlanningSnapshotGraphNode {
  readonly id: string;
  readonly label: string;
  readonly status: ServiceStatus;
  readonly serviceReady: boolean;
  readonly blocked: boolean;
  readonly priority: number;
  readonly assignmentStatus: "UNASSIGNED" | "ASSIGNED";
  readonly confirmationStatus: "NOT_CONFIRMED" | "CONFIRMED";
  readonly executionStatus: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  readonly canConfirm: boolean;
  readonly confirmationRequirements: readonly string[];
  readonly readinessRequirements: readonly PlanningSnapshotServiceRequirement[];
  readonly badges: readonly string[];
  readonly display: PlanningSnapshotDisplay;
}

export interface PlanningSnapshotGraphEdge {
  readonly id: string;
  readonly source: string;
  readonly target: string;
  readonly type: DependencyType;
  readonly blocking: boolean;
  readonly activeBlocking: boolean;
  readonly sourceSatisfied: boolean;
  readonly label: string;
  readonly reason: string | null;
  readonly critical: boolean;
}
