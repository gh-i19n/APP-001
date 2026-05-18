import type {
  DependencyType,
  EventStatus,
  EventType,
  ServiceStatus,
  ServiceTiming,
} from "./orchestration";

export type PlanningWarningSeverity = "INFO" | "WARNING" | "CRITICAL";

export interface PlanningSnapshot {
  readonly eventPlan: PlanningSnapshotEventPlan;
  readonly services: readonly PlanningSnapshotServiceNode[];
  readonly dependencies: readonly PlanningSnapshotServiceEdge[];
  readonly readiness: PlanningSnapshotReadiness;
  readonly warnings: readonly PlanningSnapshotWarning[];
  readonly graph: PlanningSnapshotGraphProjection;
}

export interface PlanningSnapshotEventPlan {
  readonly id: string;
  readonly name: string;
  readonly eventType: EventType | null;
  readonly status: EventStatus;
}

export interface PlanningSnapshotServiceNode {
  readonly id: string;
  readonly label: string;
  readonly timing: ServiceTiming;
  readonly status: ServiceStatus;
  readonly vendorRequired: boolean;
  readonly vendorAssigned: boolean;
  readonly vendorReady: boolean;
  readonly blocked: boolean;
  readonly priority: number;
}

export interface PlanningSnapshotServiceEdge {
  readonly id: string;
  readonly sourceServiceId: string;
  readonly targetServiceId: string;
  readonly dependencyType: DependencyType;
  readonly blocking: boolean;
  readonly critical: boolean;
  readonly lagDays: number;
  readonly reason: string | null;
}

export interface PlanningSnapshotReadiness {
  readonly vendorReadyPercentage: number;
  readonly totalServices: number;
  readonly vendorReadyServices: number;
  readonly blockedServices: number;
  readonly graphValid: boolean;
}

export interface PlanningSnapshotWarning {
  readonly severity: PlanningWarningSeverity;
  readonly message: string;
  readonly serviceId: string | null;
  readonly dependencyId: string | null;
}

export interface PlanningSnapshotGraphProjection {
  readonly nodes: readonly PlanningSnapshotGraphNode[];
  readonly edges: readonly PlanningSnapshotGraphEdge[];
}

export interface PlanningSnapshotGraphNode {
  readonly id: string;
  readonly label: string;
  readonly status: ServiceStatus;
  readonly vendorReady: boolean;
  readonly blocked: boolean;
  readonly priority: number;
}

export interface PlanningSnapshotGraphEdge {
  readonly id: string;
  readonly source: string;
  readonly target: string;
  readonly type: DependencyType;
  readonly reason: string | null;
  readonly critical: boolean;
}
