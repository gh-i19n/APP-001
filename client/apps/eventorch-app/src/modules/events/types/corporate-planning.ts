export type CorporateEventSubtype =
  | 'CORPORATE_CONFERENCE'
  | 'LEADERSHIP_SUMMIT'
  | 'PRODUCT_LAUNCH'
  | 'AWARDS_GALA'
  | 'ANNUAL_GENERAL_MEETING'
  | 'BOARD_MEETING'
  | 'EXECUTIVE_RETREAT'
  | 'TRAINING_WORKSHOP'
  | 'SEMINAR'
  | 'NETWORKING_EVENT'
  | 'INVESTOR_EVENT'
  | 'PRESS_BRIEFING'
  | 'COMPANY_TOWN_HALL'
  | 'TEAM_OFFSITE'
  | 'CORPORATE_DINNER'
  | 'RECRUITMENT_EVENT'
  | 'TRADE_SHOW_EXPO'
  | 'CLIENT_APPRECIATION_EVENT'
  | 'INTERNAL_STRATEGY_SESSION';

export type EventPlanStatus =
  | 'DRAFT'
  | 'EXTRACTION_PENDING'
  | 'EXTRACTION_COMPLETE'
  | 'NEEDS_PLANNER_REVIEW'
  | 'PLANNING_READY'
  | 'PLANNING_APPROVED'
  | 'UNSUPPORTED_EVENT_TYPE'
  | 'FAILED_EXTRACTION';

export type ReadinessStatus =
  | 'READY'
  | 'READY_WITH_MINOR_GAPS'
  | 'PARTIALLY_READY'
  | 'NOT_READY'
  | 'BLOCKED';

export type ServiceRequirementStatus =
  | 'REQUIRED'
  | 'OPTIONAL'
  | 'NOT_APPLICABLE'
  | 'CONFIRMED'
  | 'MISSING'
  | 'NEEDS_REVIEW';

export type FieldConfidence = 'HIGH' | 'MEDIUM' | 'LOW' | 'UNKNOWN';

export type MissingFieldSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type PhaseScope = 'PLANNING' | 'COORDINATION' | 'EXECUTION';

/* ---- API response types ---- */

export interface BriefResponse {
  readonly id: string;
  readonly eventId: string | null;
  readonly sourceType: string;
  readonly status: EventPlanStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly rawTextPreview: string | null;
}

export interface ExtractedFieldDto {
  readonly fieldPath: string;
  readonly value: string | null;
  readonly confidence: number | null;
  readonly sourceSection: string | null;
  readonly sourceText: string | null;
  readonly isInferred: boolean;
  readonly needsHumanReview: boolean;
  readonly phaseRequirement: string | null;
  readonly question: string | null;
}

export interface ExtractionResponse {
  readonly status: EventPlanStatus;
  readonly overallConfidence: number | null;
  readonly fields: readonly ExtractedFieldDto[];
}

export interface ClassificationResponse {
  readonly category: string;
  readonly primarySubtype: string | null;
  readonly secondarySubtypes: readonly string[];
  readonly confidence: number | null;
  readonly reason: string | null;
  readonly isCorporateEvent: boolean;
  readonly rejectionMessage: string | null;
  readonly planId: string | null;
}

export interface CorporateEventPlanResponse {
  readonly id: string;
  readonly briefId: string;
  readonly eventId: string | null;
  readonly eventName: string | null;
  readonly category: string;
  readonly primarySubtype: CorporateEventSubtype | null;
  readonly status: EventPlanStatus;
  readonly planningReadinessScore: number | null;
  readonly coordinationReadinessScore: number | null;
  readonly executionReadinessScore: number | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly approvedAt: string | null;
}

export interface MissingFieldItem {
  readonly id: string;
  readonly planId: string;
  readonly fieldPath: string;
  readonly phase: PhaseScope;
  readonly severity: MissingFieldSeverity;
  readonly question: string | null;
  readonly status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  readonly resolvedValue: string | null;
}

export interface PlannerAssumptionItem {
  readonly id: string;
  readonly planId: string;
  readonly assumption: string;
  readonly basis: string | null;
  readonly needsReview: boolean;
}

export interface WorkstreamItem {
  readonly id: string;
  readonly planId: string;
  readonly name: string;
  readonly description: string | null;
  readonly ownerRole: string | null;
  readonly priority: string;
}

export interface ServiceRequirementItem {
  readonly id: string;
  readonly planId: string;
  readonly serviceName: string;
  readonly category: string;
  readonly status: ServiceRequirementStatus;
  readonly requiredPhase: PhaseScope;
  readonly description: string | null;
  readonly riskIfMissing: string | null;
  readonly suggestedOwnerRole: string | null;
}

export interface DependencyEdgeItem {
  readonly id: string;
  readonly planId: string;
  readonly fromNode: string;
  readonly toNode: string;
  readonly dependencyType: string;
  readonly criticality: string;
  readonly reason: string | null;
}

export interface RiskItem {
  readonly id: string;
  readonly planId: string;
  readonly risk: string;
  readonly likelihood: string;
  readonly impact: string;
  readonly mitigation: string | null;
}

/* ---- Normalization schema types ---- */

export interface EventIdentity {
  readonly eventName: string | null;
  readonly hostOrganisation: string | null;
  readonly dates: readonly string[] | null;
  readonly duration: string | null;
  readonly eventType: string | null;
  readonly timezone: string | null;
}

export interface CorporateEventNormalization {
  readonly eventIdentity: EventIdentity | null;
  readonly objectives: Record<string, unknown> | null;
  readonly audience: Record<string, unknown> | null;
  readonly stakeholders: readonly Record<string, unknown>[];
  readonly venueAndSpaces: Record<string, unknown> | null;
  readonly programme: Record<string, unknown> | null;
  readonly budget: Record<string, unknown> | null;
  readonly services: readonly string[];
  readonly communications: Record<string, unknown> | null;
  readonly registration: Record<string, unknown> | null;
  readonly accessibilityAndInclusion: Record<string, unknown> | null;
  readonly catering: Record<string, unknown> | null;
  readonly accommodation: Record<string, unknown> | null;
  readonly transportAndLogistics: Record<string, unknown> | null;
  readonly avProductionAndTechnology: Record<string, unknown> | null;
  readonly brandingAndSignage: Record<string, unknown> | null;
  readonly sustainability: Record<string, unknown> | null;
  readonly complianceAndGovernance: Record<string, unknown> | null;
  readonly assumptions: readonly {
    readonly assumption: string;
    readonly basis: string | null;
    readonly needsReview: boolean;
  }[];
  readonly missingFields: readonly {
    readonly fieldPath: string;
    readonly phase: string;
    readonly severity: string;
    readonly question: string | null;
  }[];
  readonly plannerQuestions: readonly string[];
  readonly contradictions: readonly Record<string, unknown>[];
  readonly overallConfidence: number | null;
}

/* ---- Generated plan types ---- */

export interface PhaseScoreDef {
  readonly score: number;
  readonly status: string;
  readonly missingCriticalFields: readonly string[];
}

export interface ReadinessScoresDef {
  readonly planning: PhaseScoreDef;
  readonly coordination: PhaseScoreDef;
  readonly execution: PhaseScoreDef;
}

export interface PlanningPlanGeneration {
  readonly eventSummary: string | null;
  readonly objectives: readonly string[];
  readonly audienceProfile: string | null;
  readonly planningAssumptions: readonly {
    readonly assumption: string;
    readonly basis: string | null;
  }[];
  readonly workstreams: readonly {
    readonly name: string;
    readonly description: string | null;
    readonly ownerRole: string | null;
    readonly priority: string;
    readonly tasks: readonly string[];
  }[];
  readonly requiredServices: readonly {
    readonly serviceName: string;
    readonly category: string;
    readonly status: string;
    readonly requiredPhase: string;
    readonly description: string | null;
    readonly dependencies: readonly string[];
    readonly riskIfMissing: string | null;
    readonly suggestedOwnerRole: string | null;
  }[];
  readonly budgetStructure: Record<string, unknown> | null;
  readonly programmeStructure: Record<string, unknown> | null;
  readonly stakeholders: readonly Record<string, unknown>[];
  readonly dependencies: readonly {
    readonly fromNode: string;
    readonly toNode: string;
    readonly type: string;
    readonly criticality: string;
    readonly reason: string | null;
  }[];
  readonly risks: readonly {
    readonly risk: string;
    readonly likelihood: string;
    readonly impact: string;
    readonly mitigation: string | null;
  }[];
  readonly communications: Record<string, unknown> | null;
  readonly sustainability: Record<string, unknown> | null;
  readonly missingInformationReport: readonly string[];
  readonly plannerQuestions: readonly string[];
  readonly readinessScores: ReadinessScoresDef | null;
}

export interface MissingFieldDetectionResult {
  readonly missingFields: readonly {
    readonly fieldPath: string;
    readonly phase: string;
    readonly severity: string;
    readonly question: string | null;
    readonly blocksPlanning: boolean;
    readonly blocksCoordination: boolean;
    readonly blocksExecution: boolean;
  }[];
  readonly phasedBreakdown: readonly {
    readonly phase: string;
    readonly fieldPaths: readonly string[];
    readonly count: number;
  }[];
  readonly totalMissing: number;
  readonly criticalMissing: number;
  readonly highMissing: number;
}

export interface PlanningDashboardSnapshot {
  readonly overview: PlanningSnapshotOverview;
  readonly readiness: PlanningSnapshotReadiness;
  readonly definitionOfDone: PlanningDefinitionOfDone;
  readonly workstreams: readonly PlanningWorkstreamNode[];
  readonly serviceGraph: PlanningServiceGraph;
  readonly dependencyGraph: PlanningDependencyGraph;
  readonly riskGraph: PlanningRiskGraph;
  readonly missingFields: readonly PlanningMissingFieldItem[];
  readonly assumptions: readonly PlanningAssumptionItem[];
}

export interface PlanningSnapshotOverview {
  readonly planId: string;
  readonly eventId: string | null;
  readonly briefId: string;
  readonly eventName: string | null;
  readonly category: string;
  readonly primarySubtype: CorporateEventSubtype | null;
  readonly status: EventPlanStatus;
  readonly eventSummary: string | null;
  readonly objectives: readonly string[];
  readonly audienceProfile: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly approvedAt: string | null;
}

export interface PlanningSnapshotReadiness {
  readonly planning: PhaseScoreDef;
  readonly coordination: PhaseScoreDef;
  readonly execution: PhaseScoreDef;
}

export interface PlanningDefinitionOfDone {
  readonly canApprove: boolean;
  readonly items: readonly PlanningDefinitionOfDoneItem[];
}

export interface PlanningDefinitionOfDoneItem {
  readonly code: string;
  readonly label: string;
  readonly complete: boolean;
  readonly detail: string;
}

export interface PlanningWorkstreamNode {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly ownerRole: string | null;
  readonly priority: string;
}

export interface PlanningServiceGraph {
  readonly nodes: readonly PlanningServiceNode[];
}

export interface PlanningServiceNode {
  readonly id: string;
  readonly label: string;
  readonly category: string;
  readonly status: ServiceRequirementStatus;
  readonly requiredPhase: PhaseScope;
  readonly description: string | null;
  readonly dependencies: readonly string[];
  readonly riskIfMissing: string | null;
  readonly suggestedOwnerRole: string | null;
}

export interface PlanningDependencyGraph {
  readonly valid: boolean;
  readonly issues: readonly string[];
  readonly edges: readonly PlanningDependencyEdge[];
}

export interface PlanningDependencyEdge {
  readonly id: string;
  readonly fromNode: string;
  readonly toNode: string;
  readonly dependencyType: string;
  readonly criticality: string;
  readonly reason: string | null;
}

export interface PlanningRiskGraph {
  readonly nodes: readonly PlanningRiskNode[];
}

export interface PlanningRiskNode {
  readonly id: string;
  readonly risk: string;
  readonly likelihood: string;
  readonly impact: string;
  readonly mitigation: string | null;
}

export interface PlanningMissingFieldItem {
  readonly id: string;
  readonly fieldPath: string;
  readonly phase: PhaseScope;
  readonly severity: MissingFieldSeverity;
  readonly question: string | null;
  readonly status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  readonly resolvedValue: string | null;
}

export interface PlanningAssumptionItem {
  readonly id: string;
  readonly assumption: string;
  readonly basis: string | null;
  readonly needsReview: boolean;
}
