import type { Schedule } from "@/features/service-engagements/utilities/scheduling-engine";
import type {
  EventCapability,
  TeamMemberRef,
} from "@eventorch/api/contracts/corporate-planning";

export type EventorchSectionId =
  | "overview"
  | "my-work"
  | "concept"
  | "coordination"
  | "control"
  | "culmination"
  | "closeout"
  | "budget"
  | "documents"
  | "people"
  | "activity"
  | "messages"
  | "settings";

export type EventorchTone = "ok" | "warn" | "risk" | "info" | "accent";

export type EventorchStreamTone =
  | "green"
  | "brass"
  | "blue"
  | "copper"
  | "risk"
  | "ink";

export interface EventorchEventSummary {
  readonly name: string;
  readonly client: string;
  readonly code: string;
  readonly slug: string | null;
  readonly createdByName: string | null;
  readonly isDatePast: boolean;
  readonly venue: string | null;
  readonly venueAddress: string | null;
  readonly dates: string | null;
  readonly timezone: string | null;
  readonly daysToGo: number | null;
  readonly attendees: number | null;
  readonly budgetLabel: string | null;
  readonly classification: string;
  readonly owner: string;
  readonly ownerRole: string;
  readonly corporateClient: string | null;
  readonly leadPlannerName: string | null;
  readonly planningDeadline: string | null;
  readonly planningCurrency: string | null;
  readonly description: string | null;
}

export interface EventorchMetric {
  readonly label: string;
  readonly value: string;
  readonly sub?: string;
}

export interface EventorchObjective {
  readonly text: string;
  readonly metric: string | null;
}

export interface EventorchStakeholder {
  readonly initials: string;
  readonly name: string;
  readonly role: string;
  readonly org: string;
  readonly tag: string;
}

/**
 * One capability section of the Master Plan.
 *
 * `serviceIds` and `tasks` are siblings, never nested: a service is bought from
 * a provider and carries a budget line, a task is the event team's own work and
 * carries no money. A capability holding tasks and no services is a normal
 * state — Team & Delivery is exactly that — not an empty section.
 *
 * There is no `recordId` or `lead`, because a capability is a fixed heading
 * rather than a row a planner creates and owns. That was the workstream.
 */
export interface EventorchCapability {
  readonly capability: EventCapability;
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly tone: EventorchStreamTone;
  readonly serviceIds: readonly string[];
  readonly services: number;
  readonly tasks: readonly EventorchTask[];
  readonly progress: number;
  readonly status: EventorchTone;
}

/** Internal work owned by the event team, not an external service requirement. */
export interface EventorchTask {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly status: string;
  readonly priority: string;
  readonly sourceType: string | null;
  readonly suggestedOwnerRole: string | null;
  readonly assignedMember: TeamMemberRef | null;
  readonly version: number;
}

export interface EventorchService {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly scope: string;
  readonly category: string;
  readonly capability: EventCapability | null;
  readonly owner: string;
  readonly ownerInitials: string;
  readonly readiness: number;
  readonly tone: EventorchTone;
  readonly isAtRisk: boolean;
  readonly provider: string;
  readonly risksCount: number;
  readonly requirements: readonly string[];
  readonly deliverables: readonly string[];
  readonly acceptanceCriteria: readonly string[];
  readonly constraints: readonly {
    readonly description: string | null;
    readonly type: string | null;
    readonly severity: string | null;
  }[];
  readonly dependencies: readonly string[];
  readonly assignedMember: TeamMemberRef | null;
}

export interface EventorchRisk {
  readonly code: string;
  readonly title: string;
  readonly note: string;
  readonly likelihood: number;
  readonly impact: number;
  readonly level: "crit" | "high" | "med" | "low";
  readonly owner: string;
  readonly mitigation: string;
  readonly serviceCode: string;
}

export interface EventorchBudgetCategory {
  readonly name: string;
  readonly pct: 32 | 24 | 22 | 12 | 6 | 4;
  readonly amount: string;
  readonly tone: EventorchTone | "ink" | "muted";
}

export interface EventorchBudget {
  readonly total: string;
  readonly committed: string;
  readonly committedPct: number;
  readonly categories: readonly EventorchBudgetCategory[];
}

export interface EventorchFeedItem {
  readonly who: string;
  readonly what: string;
  readonly when: string;
  readonly tone?: EventorchTone;
}

export interface EventorchDoDItem {
  readonly code: string;
  readonly label: string;
  readonly complete: boolean;
  readonly detail: string;
}

export interface PlanningReadinessGroup {
  readonly code: string;
  readonly label: string;
  readonly checks: readonly PlanningReadinessCheck[];
}

export interface PlanningReadinessCheck {
  readonly code: string;
  readonly group: string;
  readonly label: string;
  readonly detail: string;
  readonly severity: "BLOCKER" | "WARNING";
  readonly complete: boolean;
  readonly references: readonly PlanningReadinessReference[];
  readonly route: string | null;
}

export interface PlanningReadinessReference {
  readonly type: string;
  readonly id: string;
  readonly label: string;
}

export interface EventorchDependencyNode {
  readonly code: string;
  readonly name: string;
  readonly lane?: string;
  readonly kind?: "milestone";
  readonly position: { readonly left: string; readonly top: string };
}

export interface EventorchDependencyEdge {
  readonly from: string;
  readonly to: string;
  readonly path: string;
  readonly highlighted?: boolean;
}

export interface EventorchData {
  readonly planId: string;
  readonly event: EventorchEventSummary;
  readonly readiness: {
    readonly overall: number;
    readonly streams: readonly {
      readonly name: string;
      readonly value: number;
      readonly tone: EventorchTone;
    }[];
  };
  readonly coordinationHandover: {
    readonly outcome:
      | "NOT_READY"
      | "READY_WITH_GAPS"
      | "READY_FOR_COORDINATION";
    readonly coveragePercent: number;
    readonly blockerCount: number;
    readonly warningCount: number;
    readonly canApprove: boolean;
    readonly groups: readonly PlanningReadinessGroup[];
  };
  readonly definitionOfDone: {
    readonly canApprove: boolean;
    readonly items: readonly EventorchDoDItem[];
  };
  readonly objectives: readonly EventorchObjective[];
  readonly stakeholders: readonly EventorchStakeholder[];
  readonly capabilities: readonly EventorchCapability[];
  readonly services: readonly EventorchService[];
  readonly risks: readonly EventorchRisk[];
  readonly budget: EventorchBudget | null;
  readonly feed: readonly EventorchFeedItem[];
  readonly schedule: Schedule | null;
  readonly dependencyNodes: readonly EventorchDependencyNode[];
  readonly dependencyEdges: readonly EventorchDependencyEdge[];
}
