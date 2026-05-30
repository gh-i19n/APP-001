export type EventorchSectionId =
  | 'plan'
  | 'brief'
  | 'services'
  | 'programme'
  | 'deps'
  | 'risks';

export type EventorchTone = 'ok' | 'warn' | 'risk' | 'info' | 'accent';

export type EventorchStreamTone =
  | 'green'
  | 'brass'
  | 'blue'
  | 'copper'
  | 'risk'
  | 'ink';

export interface EventorchEventSummary {
  readonly name: string;
  readonly client: string;
  readonly code: string;
  readonly venue: string | null;
  readonly venueAddress: string | null;
  readonly dates: string | null;
  readonly daysToGo: number | null;
  readonly attendees: number | null;
  readonly budgetLabel: string | null;
  readonly classification: string;
  readonly owner: string;
  readonly ownerRole: string;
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

export interface EventorchWorkstream {
  readonly id: string;
  readonly name: string;
  readonly tone: EventorchStreamTone;
  readonly serviceIds: readonly string[];
  readonly services: number;
  readonly progress: number;
  readonly status: EventorchTone;
}

export interface EventorchService {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly scope: string;
  readonly category: string;
  readonly workstreamId: string;
  readonly owner: string;
  readonly ownerInitials: string;
  readonly readiness: number;
  readonly tone: EventorchTone;
  readonly provider: string;
  readonly risksCount: number;
  readonly requirements: readonly string[];
  readonly deliverables: readonly string[];
  readonly dependencies: readonly string[];
}

export interface EventorchRisk {
  readonly code: string;
  readonly title: string;
  readonly note: string;
  readonly likelihood: number;
  readonly impact: number;
  readonly level: 'crit' | 'high' | 'med' | 'low';
  readonly owner: string;
  readonly mitigation: string;
  readonly serviceCode: string;
}

export interface EventorchBudgetCategory {
  readonly name: string;
  readonly pct: 32 | 24 | 22 | 12 | 6 | 4;
  readonly amount: string;
  readonly tone: EventorchTone | 'ink' | 'muted';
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

export interface EventorchMissingField {
  readonly text: string;
  readonly serviceCode: string;
}

export interface EventorchDoDItem {
  readonly code: string;
  readonly label: string;
  readonly complete: boolean;
  readonly detail: string;
}

export interface EventorchProgrammeTask {
  readonly lane: string;
  readonly start: 0 | 1 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  readonly span: 2 | 3 | 4 | 5 | 6 | 11;
  readonly label: string;
  readonly tone?: EventorchTone;
  readonly row: 0 | 1;
}

export interface EventorchDependencyNode {
  readonly code: string;
  readonly name: string;
  readonly lane?: string;
  readonly kind?: 'milestone';
  readonly position: { readonly left: string; readonly top: string };
}

export interface EventorchDependencyEdge {
  readonly from: string;
  readonly to: string;
  readonly path: string;
  readonly highlighted?: boolean;
}

export interface EventorchData {
  readonly event: EventorchEventSummary;
  readonly readiness: {
    readonly overall: number;
    readonly streams: readonly {
      readonly name: string;
      readonly value: number;
      readonly tone: EventorchTone;
    }[];
  };
  readonly definitionOfDone: {
    readonly canApprove: boolean;
    readonly items: readonly EventorchDoDItem[];
  };
  readonly objectives: readonly EventorchObjective[];
  readonly stakeholders: readonly EventorchStakeholder[];
  readonly workstreams: readonly EventorchWorkstream[];
  readonly services: readonly EventorchService[];
  readonly risks: readonly EventorchRisk[];
  readonly budget: EventorchBudget | null;
  readonly feed: readonly EventorchFeedItem[];
  readonly missingFields: readonly EventorchMissingField[];
  readonly programmeTasks: readonly EventorchProgrammeTask[];
  readonly dependencyNodes: readonly EventorchDependencyNode[];
  readonly dependencyEdges: readonly EventorchDependencyEdge[];
}
