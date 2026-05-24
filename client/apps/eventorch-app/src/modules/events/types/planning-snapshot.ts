import type {
  DependencyType,
  EventStatus,
  EventType,
  ServiceStatus,
  ServiceTiming,
} from "./orchestration";
import type { PlanningBriefForm } from "./planning-brief-form";

export type PlanningWarningSeverity = "INFO" | "WARNING" | "CRITICAL";

export type PlanReadinessRuleType =
  | "EVENT_BRIEF_COMPLETE"
  | "AT_LEAST_ONE_PLANNED_SERVICE"
  | "DEPENDENCY_GRAPH_VALID"
  | "BUDGET_WITHIN_PLAN"
  | "PLANNER_APPROVED";

export interface PlanningSnapshot {
  readonly eventPlan: PlanningSnapshotEventPlan;
  readonly services: readonly PlanningSnapshotServiceNode[];
  readonly dependencies: readonly PlanningSnapshotServiceEdge[];
  readonly readiness: PlanningSnapshotReadiness;
  readonly typeExpectations: PlanningSnapshotTypeExpectations;
  readonly budgetStatus: PlanningSnapshotBudgetStatus;
  readonly planningForm: PlanningBriefForm;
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
  readonly display: PlanningSnapshotDisplay;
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

export interface PlanningSnapshotLockReadinessReason {
  readonly ruleType: PlanReadinessRuleType | null;
  readonly message: string;
}

export interface PlanningSnapshotLockReadiness {
  readonly lockable: boolean;
  readonly status: "NOT_READY" | "READY_TO_LOCK" | "LOCKED";
  readonly reasons: readonly PlanningSnapshotLockReadinessReason[];
  readonly requiredActions: readonly PlanningSnapshotAction[];
}

export interface PlanningSnapshotAction {
  readonly type: PlanReadinessRuleType;
  readonly label: string;
  readonly serviceId: string | null;
  readonly dependencyId: string | null;
  readonly primary: boolean;
}

export interface PlanningSnapshotDisplay {
  readonly label: string;
  readonly tone: "danger" | "info";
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

export interface LockPlanRequest {
  readonly approval: boolean;
  readonly acknowledgeBudgetOverride: boolean;
}
