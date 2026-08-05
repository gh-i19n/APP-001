export interface ClientContact {
  readonly name: string;
  readonly email: string;
  readonly role: string | null;
}

export type CorporateEventSubtype =
  | "CORPORATE_CONFERENCE"
  | "LEADERSHIP_SUMMIT"
  | "PRODUCT_LAUNCH"
  | "AWARDS_GALA"
  | "ANNUAL_GENERAL_MEETING"
  | "BOARD_MEETING"
  | "EXECUTIVE_RETREAT"
  | "TRAINING_WORKSHOP"
  | "SEMINAR"
  | "NETWORKING_EVENT"
  | "INVESTOR_EVENT"
  | "PRESS_BRIEFING"
  | "COMPANY_TOWN_HALL"
  | "TEAM_OFFSITE"
  | "CORPORATE_DINNER"
  | "RECRUITMENT_EVENT"
  | "TRADE_SHOW_EXPO"
  | "CLIENT_APPRECIATION_EVENT"
  | "INTERNAL_STRATEGY_SESSION";

export type EventPlanStatus =
  | "DRAFT"
  | "EXTRACTION_PENDING"
  | "EXTRACTION_COMPLETE"
  | "NEEDS_PLANNER_REVIEW"
  | "PLANNING_READY"
  | "PLANNING_APPROVED"
  | "UNSUPPORTED_EVENT_TYPE"
  | "FAILED_EXTRACTION";

export type ReadinessStatus =
  | "READY"
  | "READY_WITH_MINOR_GAPS"
  | "PARTIALLY_READY"
  | "NOT_READY"
  | "BLOCKED";

export type ServiceRequirementStatus =
  | "IDENTIFIED"
  | "REQUIRED"
  | "OPTIONAL"
  | "NOT_APPLICABLE"
  | "SCOPED"
  | "VALIDATED"
  | "READY_FOR_COORDINATION"
  | "CONFIRMED"
  | "MISSING"
  | "NEEDS_REVIEW";

export type ServiceRequirementLifecycle =
  | "IDENTIFIED"
  | "DRAFT"
  | "DEFINED"
  | "PENDING_INTERNAL_APPROVAL"
  | "APPROVED_FOR_SOURCING"
  | "SOURCING"
  | "PROPOSALS_RECEIVED"
  | "PROVIDER_SELECTED"
  | "PENDING_CLIENT_APPROVAL"
  | "APPROVED"
  | "CONTRACTING"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "AT_RISK"
  | "DELIVERED"
  | "PENDING_ACCEPTANCE"
  | "ACCEPTED"
  | "INVOICED"
  | "PAID"
  | "CLOSED";

export type PhaseScope = "PLANNING" | "PROMOTION" | "EVENT_DAY" | "POST_EVENT";

export type OrgType = "INTERNAL" | "AGENCY" | "VENDOR" | "FREELANCER";

export type TeamMemberLayer = "GOVERNANCE" | "PLANNING" | "DELIVERY";

export type EventRole =
  | "LEAD_PLANNER"
  | "DELIVERY_LEAD"
  | "COLLABORATOR"
  | "REVIEWER"
  | "OBSERVER";

export interface TeamMemberRef {
  readonly id: string;
  readonly name: string | null;
  readonly role: string | null;
  readonly initials: string;
}

export interface EventTeamMemberResponse {
  readonly id: string;
  readonly eventId: string;
  readonly userId: string | null;
  readonly name: string;
  readonly email: string | null;
  readonly role: string | null;
  readonly orgType: OrgType;
  readonly layer: TeamMemberLayer;
  readonly eventRole: EventRole;
  readonly initials: string;
}

export interface AddTeamMemberPayload {
  readonly name: string;
  readonly email?: string | null;
  readonly role?: string | null;
  readonly orgType?: OrgType;
  readonly layer?: TeamMemberLayer;
  readonly userId?: string | null;
  readonly eventRole?: EventRole;
}

export interface UpdateTeamMemberPayload {
  readonly name?: string;
  readonly email?: string | null;
  readonly role?: string | null;
  readonly orgType?: OrgType;
  readonly layer?: TeamMemberLayer;
  readonly userId?: string | null;
  readonly eventRole?: EventRole;
}

export type ServiceTiming = "PRE_EVENT" | "EVENT_DAY" | "HYBRID" | "POST_EVENT";

export type DependencyNodeType =
  | "SERVICE"
  | "PROGRAMME_ITEM"
  | "DELIVERABLE"
  | "MILESTONE"
  | "BUDGET_LINE"
  | "STAKEHOLDER"
  | "RISK";

export type ProviderType =
  | "INTERNAL_TEAM"
  | "VENUE_IN_HOUSE"
  | "PREFERRED_SUPPLIER"
  | "EXTERNAL_SUPPLIER"
  | "UNKNOWN";

export type ProviderContractStatus =
  | "UNKNOWN"
  | "NOT_REQUIRED"
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "SIGNED"
  | "NEEDS_REVIEW";

export type ServiceReadinessValue =
  | "NOT_READY"
  | "PARTIALLY_READY"
  | "READY_WITH_MINOR_GAPS"
  | "READY"
  | "BLOCKED";

export interface ServiceSourceDef {
  readonly derivedFromBrief: boolean | null;
  readonly sourceSection: string | null;
  readonly sourceText: string | null;
  readonly confidence: number | null;
  readonly isInferred: boolean | null;
  readonly inferenceReason: string | null;
  readonly needsHumanReview: boolean | null;
}

export interface ServiceOwnerDef {
  readonly ownerRole: string | null;
  readonly stakeholderId: string | null;
  readonly ownerName: string | null;
  readonly responsibleTeam: string | null;
}

export interface ServiceProviderDef {
  readonly providerKnown: boolean | null;
  readonly providerName: string | null;
  readonly providerType: ProviderType | string | null;
  readonly contractStatus: ProviderContractStatus | string | null;
  readonly contactName: string | null;
  readonly contactEmail: string | null;
  readonly needsHumanReview: boolean | null;
}

export interface ServiceScopeDef {
  readonly known: readonly string[];
  readonly unknown: readonly string[];
  readonly excluded: readonly string[];
  readonly openQuestions: readonly string[];
}

export interface ServiceRequirementDef {
  readonly id: string | null;
  readonly type: string | null;
  readonly description: string | null;
  readonly source: string | null;
  readonly priority: string | null;
  readonly needsHumanReview: boolean | null;
}

export interface ServiceDeliverableDef {
  readonly id: string | null;
  readonly serviceId: string | null;
  readonly name: string | null;
  readonly description: string | null;
  readonly dueDate: string | null;
  readonly status: string | null;
  readonly phase: string | null;
  readonly dependsOn: readonly string[];
}

export interface ServiceExecutionWindowDef {
  readonly start: string | null;
  readonly end: string | null;
}

export interface ServiceMilestoneDef {
  readonly id: string | null;
  readonly name: string | null;
  readonly dueDate: string | null;
  readonly status: string | null;
}

export interface ServiceTimingDef {
  readonly planningStartDate: string | null;
  readonly requiredByDate: string | null;
  readonly executionWindow: ServiceExecutionWindowDef | null;
  readonly milestones: readonly ServiceMilestoneDef[];
}

export interface ServiceDependencyRefDef {
  readonly serviceId: string;
  readonly dependencyType: string | null;
  readonly criticality: string | null;
  readonly reason: string | null;
}

export interface ServiceDependenciesDef {
  readonly dependsOn: readonly ServiceDependencyRefDef[];
  readonly blocks: readonly ServiceDependencyRefDef[];
}

export interface ServiceConstraintDef {
  readonly id: string | null;
  readonly type: string | null;
  readonly description: string | null;
  readonly severity: string | null;
}

export interface ServiceCoordinationRuleDef {
  readonly id: string | null;
  readonly rule: string | null;
  readonly severity: string | null;
  readonly phase: string | null;
}

export interface ServiceReadinessDef {
  readonly planning: ServiceReadinessValue | string | null;
  readonly coordination: ServiceReadinessValue | string | null;
  readonly execution: ServiceReadinessValue | string | null;
  readonly missingFields: readonly string[];
}

export interface ServiceLifecycleDef {
  readonly currentPhase: string | null;
  readonly currentStatus: string | null;
  readonly allowedNextStatuses: readonly string[];
}

export interface GeneratedServiceDef {
  readonly id: string | null;
  readonly serviceName: string;
  readonly category: string;
  readonly status: string;
  readonly priority: string | null;
  readonly requiredPhase: string;
  readonly timing: string;
  readonly description: string | null;
  readonly source: ServiceSourceDef | null;
  readonly owner: ServiceOwnerDef | null;
  readonly provider: ServiceProviderDef | null;
  readonly scope: ServiceScopeDef | null;
  readonly requirements: readonly ServiceRequirementDef[];
  readonly deliverables: readonly ServiceDeliverableDef[];
  readonly acceptanceCriteria: readonly string[];
  readonly timingDetails: ServiceTimingDef | null;
  readonly serviceDependencies: ServiceDependenciesDef | null;
  readonly constraints: readonly ServiceConstraintDef[];
  readonly riskIds: readonly string[];
  readonly budgetLineIds: readonly string[];
  readonly programmeItemIds: readonly string[];
  readonly missingFieldIds: readonly string[];
  readonly coordinationRules: readonly ServiceCoordinationRuleDef[];
  readonly readiness: ServiceReadinessDef | null;
  readonly lifecycle: ServiceLifecycleDef | null;
  readonly capabilityType: EventCapability | null;
  readonly dependencies: readonly string[];
  readonly riskIfMissing: string | null;
  readonly suggestedOwnerRole: string | null;
}

export interface BudgetLineDef {
  readonly id: string | null;
  readonly category: string;
  readonly estimatedCost: number;
  readonly notes: string | null;
  readonly serviceIds: readonly string[];
}

export interface BudgetStructureDef {
  readonly totalBudget: number;
  readonly currency: string | null;
  readonly lines: readonly BudgetLineDef[];
}

export interface ProgrammeSessionDef {
  readonly id: string | null;
  readonly title: string;
  readonly startTime: string | null;
  readonly endTime: string | null;
  readonly type: string | null;
  readonly lead: string | null;
  readonly requiredServiceIds: readonly string[];
}

export interface ProgrammeStructureDef {
  readonly format: string | null;
  readonly duration: string | null;
  readonly sessions: readonly ProgrammeSessionDef[];
}

export interface StakeholderDef {
  readonly id: string | null;
  readonly role: string | null;
  readonly name: string | null;
  readonly organisation: string | null;
  readonly involvement: string | null;
  readonly isDecisionMaker: boolean;
  readonly ownsServiceIds: readonly string[];
}

export interface GeneratedDependencyDef {
  readonly id: string | null;
  readonly fromType: DependencyNodeType | string | null;
  readonly fromId: string | null;
  readonly fromNode: string;
  readonly toType: DependencyNodeType | string | null;
  readonly toId: string | null;
  readonly toNode: string;
  readonly type: string;
  readonly criticality: string;
  readonly reason: string | null;
  readonly phase: string | null;
}

export interface GeneratedRiskDef {
  readonly id: string | null;
  readonly risk: string;
  readonly likelihood: string;
  readonly impact: string;
  readonly mitigation: string | null;
  readonly linkedServiceIds: readonly string[];
}

/* ---- API response types ---- */

export interface CorporateEventPlanResponse {
  readonly id: string;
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

export type CoordinationProposalState =
  | "NOT_READY"
  | "NONE"
  | "READY"
  | "COMMITTED"
  | "STALE"
  /** Lanes match the Concept, but the budget they were generated from moved. */
  | "BUDGET_CHANGED";

export interface CoordinationProposalStatusResponse {
  readonly state: CoordinationProposalState;
  readonly conceptLocked: boolean;
  readonly hasProposal: boolean;
  readonly proposalCurrent: boolean;
  readonly committedCurrent: boolean;
  readonly conceptLockedAt: string | null;
  readonly proposedAt: string | null;
  readonly committedAt: string | null;
  readonly catalogVersion: string | null;
  /** Whether the plan has any generated service yet — drives the Coordination entry prompt. */
  readonly servicesGenerated: boolean;
  /**
   * Whether a budget line changed after the plan was generated from it.
   * Generation reads the budget to decide which services exist, so this means
   * the committed plan was built from figures that no longer hold.
   */
  readonly budgetChangedSinceGeneration: boolean;
  readonly message: string;
}

export interface PlannerAssumptionItem {
  readonly id: string;
  readonly planId: string;
  readonly assumption: string;
  readonly basis: string | null;
  readonly needsReview: boolean;
}

/**
 * The seven headings an event's money and work are accountable under.
 *
 * A capability is the single grouping the budget and Coordination both agree
 * on. Beneath it sit two independent kinds of work — external services bought
 * from a provider, and internal tasks the event team does itself. They are
 * siblings, never nested.
 */
export type EventCapability =
  | "PROGRAMME_AND_EXPERIENCE"
  | "VENUE_AND_PRODUCTION"
  | "GUEST_MANAGEMENT"
  | "HOSPITALITY_AND_TRAVEL"
  | "MARKETING_AND_COMMS"
  | "RISK_AND_COMPLIANCE"
  | "TEAM_AND_DELIVERY";

/** Every capability, in the order the Master Plan and Budget pages render them. */
export const EVENT_CAPABILITIES: readonly EventCapability[] = [
  "PROGRAMME_AND_EXPERIENCE",
  "VENUE_AND_PRODUCTION",
  "GUEST_MANAGEMENT",
  "HOSPITALITY_AND_TRAVEL",
  "MARKETING_AND_COMMS",
  "RISK_AND_COMPLIANCE",
  "TEAM_AND_DELIVERY",
] as const;

/** Planner-facing label for a capability. */
export const CAPABILITY_LABELS: Record<EventCapability, string> = {
  PROGRAMME_AND_EXPERIENCE: "Programme & Experience",
  VENUE_AND_PRODUCTION: "Venue & Production",
  GUEST_MANAGEMENT: "Guest Management",
  HOSPITALITY_AND_TRAVEL: "Hospitality & Travel",
  MARKETING_AND_COMMS: "Marketing & Comms",
  RISK_AND_COMPLIANCE: "Risk & Compliance",
  TEAM_AND_DELIVERY: "Team & Delivery",
};

export interface ServiceRequirementItem {
  readonly id: string;
  readonly planId: string;
  readonly serviceName: string;
  readonly category: string;
  readonly status: ServiceRequirementStatus;
  readonly requiredPhase: PhaseScope;
  readonly timing: ServiceTiming;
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

export interface AudienceBreakdownItem {
  readonly label: string | null;
  readonly count: number | null;
  readonly mode: "ONSITE" | "ONLINE" | "HYBRID" | "SUPPORT" | string | null;
  readonly planningUses: readonly string[];
}

export interface AudienceUnderstanding {
  readonly attendanceRange: string | null;
  readonly audienceProfile: string | null;
  readonly audienceSegments: readonly string[];
  readonly breakdown: readonly AudienceBreakdownItem[];
  readonly onsitePlanningCount: number | null;
  readonly onlinePlanningCount: number | null;
  readonly totalReach: number | null;
  readonly language: string | null;
  readonly demographics: string | null;
}

export interface CorporateEventNormalization {
  readonly eventIdentity: EventIdentity | null;
  readonly objectives: Record<string, unknown> | null;
  readonly audience: AudienceUnderstanding | null;
  readonly stakeholders: readonly Record<string, unknown>[];
  readonly venueAndSpaces: Record<string, unknown> | null;
  readonly programme: Record<string, unknown> | null;
  readonly scope: {
    readonly inclusions: readonly string[];
    readonly exclusions: readonly string[];
    readonly deliverables: readonly string[];
  } | null;
  readonly budget: Record<string, unknown> | null;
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
  readonly clarificationQuestions: readonly {
    readonly fieldPath: string;
    readonly phase: string;
    readonly severity: string;
    readonly question: string | null;
  }[];
  readonly contradictions: readonly Record<string, unknown>[];
  readonly overallConfidence: number | null;
}

export type BriefUnderstandingStatus =
  | "DRAFT"
  | "UNDER_REVIEW"
  | "CHANGES_REQUESTED"
  | "CONFIRMED";

export interface BriefUnderstandingReviewRecipientStatus {
  readonly status: "PENDING" | "APPROVED" | "CHANGES_REQUESTED";
  readonly clientName: string | null;
  readonly clientEmail: string | null;
  readonly clientComment: string | null;
  readonly expiresAt: string;
  readonly expired: boolean;
}

export interface BriefUnderstandingReviewStatus {
  readonly batchId: string;
  readonly recipients: readonly BriefUnderstandingReviewRecipientStatus[];
}

export type FieldValueSource =
  | "BRIEF_EXPLICIT"
  | "AI_INFERENCE"
  | "PLANNER_INPUT"
  | "CLIENT_INPUT"
  | "SYSTEM_DERIVED"
  | "IMPORTED";

export type FieldConfirmationStatus =
  | "CONFIRMED"
  | "PROVISIONAL"
  | "REQUIRES_CONFIRMATION"
  | "DISPUTED";

export interface FieldProvenance {
  readonly id: string;
  readonly fieldPath: string;
  readonly source: FieldValueSource;
  readonly confirmationStatus: FieldConfirmationStatus;
  readonly confidence: number | null;
  readonly sourceEvidence: string | null;
  readonly updatedAt: string;
}

export interface BriefDocumentVersion {
  readonly id: string;
  readonly versionNumber: number;
  readonly source: "PASTED" | "UPLOADED";
  readonly textLength: number;
  readonly preview: string;
  readonly createdAt: string;
  readonly documentId: string | null;
}

export interface BriefUnderstanding {
  readonly id: string;
  readonly planId: string;
  readonly eventId: string;
  readonly sourceDocumentId: string | null;
  readonly status: BriefUnderstandingStatus;
  readonly latestVersionNumber: number;
  readonly latestConfirmedVersionId: string | null;
  readonly confirmedAt: string | null;
  readonly confirmedChapters: readonly string[];
  readonly content: CorporateEventNormalization;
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
  readonly services: readonly GeneratedServiceDef[];
  readonly requiredServices: readonly GeneratedServiceDef[];
  readonly budgetStructure: BudgetStructureDef | null;
  readonly programmeStructure: ProgrammeStructureDef | null;
  readonly stakeholders: readonly StakeholderDef[];
  readonly dependencies: readonly GeneratedDependencyDef[];
  readonly risks: readonly GeneratedRiskDef[];
  readonly communications: Record<string, unknown> | null;
  readonly sustainability: Record<string, unknown> | null;
  readonly missingInformationReport: readonly string[];
  readonly plannerQuestions: readonly string[];
  readonly readinessScores: ReadinessScoresDef | null;
  readonly validationWarnings: readonly string[];
}

export interface PlanningDashboardSnapshot {
  readonly overview: PlanningSnapshotOverview;
  readonly readiness: PlanningSnapshotReadiness;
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
  readonly definitionOfDone: PlanningDefinitionOfDone;
  readonly capabilities: readonly PlanningCapabilityNode[];
  readonly serviceGraph: PlanningServiceGraph;
  readonly dependencyGraph: PlanningDependencyGraph;
  readonly riskGraph: PlanningRiskGraph;
  readonly assumptions: readonly PlanningAssumptionItem[];
}

export interface PlanningIssue {
  readonly id: string;
  readonly eventId: string;
  readonly question: string;
  readonly reason: string | null;
  readonly severity: string;
  readonly status: string;
  readonly source: string;
  readonly expectedAnswerType: string;
  readonly answerSchemaJson: string | null;
  readonly affectedObjectsJson: string | null;
  readonly readinessWeight: number;
  readonly resolutionStrategy: string;
  readonly resolutionMode: string | null;
  readonly resolutionItemType: string | null;
  readonly gapType: string | null;
  readonly fieldPath: string | null;
  readonly proposedValue: string | null;
  readonly answerJson: string | null;
  readonly appliedPatchesJson: string | null;
  readonly resolvedBy: string | null;
  readonly resolvedAt: string | null;
  readonly assignedTo: string | null;
  readonly assignedBy: string | null;
  readonly assignedAt: string | null;
  readonly dueDate: string | null;
  readonly overdue: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface PlanningIssueEscalationStatus {
  readonly escalationId: string;
  readonly token: string;
  readonly clientEmail: string | null;
  readonly clientName: string | null;
  readonly status: "PENDING" | "ANSWERED";
  readonly expiresAt: string;
  readonly expired: boolean;
}

export type PlanningIssueAnswerValueType =
  | "BOOLEAN"
  | "STRING"
  | "NUMBER"
  | "INTEGER"
  | "MONEY"
  | "DATE"
  | "EMAIL"
  | "PHONE"
  | "URL"
  | "TEXT"
  | "LONG_TEXT"
  | "SINGLE_SELECT"
  | "MULTI_SELECT";

export type PlanningIssueAnswerControl =
  | "RADIO_GROUP"
  | "SELECT"
  | "MULTI_SELECT"
  | "NUMBER_INPUT"
  | "CURRENCY_INPUT"
  | "DATE_PICKER"
  | "DATE_INPUT"
  | "EMAIL_INPUT"
  | "PHONE_INPUT"
  | "URL_INPUT"
  | "TEXT_INPUT"
  | "TEXTAREA";

export interface PlanPatch {
  readonly id: string;
  readonly eventId: string;
  readonly issueId: string;
  readonly batchId: string | null;
  readonly operation: string;
  readonly targetType: string;
  readonly targetId: string | null;
  readonly patchJson: string;
  readonly status: string;
  readonly failureReason: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly appliedAt: string | null;
}

export interface ResolvePlanningIssueResult {
  readonly issue: PlanningIssue;
  readonly appliedPatches: readonly PlanPatch[];
  readonly remainingOpenIssues: number;
  readonly message: string;
}

export type OpenItemServiceConversionMode = "NEW_SERVICE" | "EXISTING_SERVICE";

export type OpenItemConversionTargetType =
  | "SERVICE_REQUIREMENT"
  | "CONSTRAINT"
  | "RISK";

export interface ConvertOpenItemToServiceInput {
  readonly sourceType: "PLANNING_ISSUE";
  readonly sourceId: string;
  readonly mode: OpenItemServiceConversionMode;
  readonly targetServiceId?: string | null;
  readonly serviceName?: string | null;
  readonly capabilityType?: EventCapability | null;
  readonly priority?: string | null;
  readonly category?: string | null;
  readonly timing?: string | null;
  readonly description?: string | null;
  readonly ownerRole?: string | null;
  readonly requirementText: string;
}

export interface ConvertOpenItemToConstraintInput {
  readonly sourceType: "PLANNING_ISSUE";
  readonly sourceId: string;
  readonly targetServiceId: string;
  readonly constraintDescription: string;
  readonly constraintType: string;
  readonly constraintSeverity: string;
}

export interface ConvertOpenItemToRiskInput {
  readonly sourceType: "PLANNING_ISSUE";
  readonly sourceId: string;
  readonly riskDescription?: string | null;
  readonly likelihood: string;
  readonly impact: string;
  readonly mitigation?: string | null;
  readonly linkedServiceIds?: string[] | null;
}

export interface OpenItemServiceConversionResult {
  readonly conversionId: string;
  readonly sourceType: "PLANNING_ISSUE";
  readonly sourceId: string;
  readonly mode: OpenItemServiceConversionMode | null;
  readonly targetType: OpenItemConversionTargetType;
  readonly serviceRequirementId: string | null;
  readonly serviceName: string | null;
  readonly constraintEntryId: string | null;
  readonly riskItemId: string | null;
  readonly riskDescription: string | null;
  readonly convertedAt: string;
}

export interface PlanningSnapshotOverview {
  readonly planId: string;
  readonly eventId: string | null;
  readonly eventSlug: string | null;
  readonly eventCode: string | null;
  readonly createdByName: string | null;
  readonly eventName: string | null;
  readonly category: string;
  readonly primarySubtype: CorporateEventSubtype | null;
  readonly status: EventPlanStatus;
  readonly eventSummary: string | null;
  readonly description: string | null;
  readonly objectives: readonly string[];
  readonly audienceProfile: string | null;
  readonly audienceSegments: readonly string[];
  readonly venueName: string | null;
  readonly venueAddress: string | null;
  readonly startDate: string | null;
  readonly endDate: string | null;
  readonly timezone: string | null;
  readonly attendeeCount: number | null;
  readonly planningBudget: number | null;
  readonly corporateClient: string | null;
  readonly leadPlannerName: string | null;
  readonly leadPlannerId: string | null;
  readonly clientContacts: ReadonlyArray<ClientContact>;
  readonly planningDeadline: string | null;
  readonly planningCurrency: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly approvedAt: string | null;
  readonly planProgressPercent: number | null;
  /** The client has approved the concept and it is a locked baseline. */
  readonly conceptLocked: boolean;
}

export interface PlanningSnapshotReadiness {
  readonly planning: PhaseScoreDef;
  readonly coordination: PhaseScoreDef;
  readonly execution: PhaseScoreDef;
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

export interface ObjectiveDto {
  readonly id: string;
  readonly sortOrder: number;
  readonly text: string;
  readonly metric: string | null;
  readonly target: string | null;
  readonly measurementMethod: string | null;
  readonly priority: number;
}

export interface AudienceDto {
  readonly audienceProfile: string | null;
  readonly audienceSegments: readonly string[];
}

export interface ObjectivePriorityItem {
  readonly text: string;
  readonly metric: string | null;
  readonly target: string | null;
  readonly measurementMethod: string | null;
  readonly priority: number;
}

export interface ObjectivesDraftDto {
  readonly planId: string;
  readonly items: readonly ObjectivePriorityItem[];
  readonly generatedAt: string;
}

/**
 * One capability section of the Master Plan: the heading, and the two
 * independent kinds of work filed under it.
 *
 * `serviceIds` and `tasks` are separate lists, never nested — a service is
 * bought from a provider and carries a budget line, a task is done by the event
 * team and carries no money. A capability with tasks and no services is a normal
 * state (Team & Delivery is exactly that), not an empty section.
 */
export interface PlanningCapabilityNode {
  readonly capability: EventCapability;
  readonly name: string;
  readonly description: string | null;
  readonly serviceIds: readonly string[];
  readonly progressPercent: number | null;
  readonly linkedRiskIds: readonly string[];
  readonly maxRiskImpact: string | null;
  readonly tasks: readonly PlanningTaskItem[];
}

/** Internal work the event team owns, distinct from a purchased service. */
export interface PlanningTaskItem {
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

/** Planner input for adding internal work under a capability. */
export interface CreateCapabilityTaskInput {
  readonly title: string;
  readonly description?: string | null;
  readonly suggestedOwnerRole?: string | null;
  readonly priority?: string | null;
  readonly assignedTeamMemberId?: string | null;
}

/** Planner input for editing, assigning, or completing a task. */
export interface UpdateCapabilityTaskInput {
  readonly expectedVersion: number;
  readonly title?: string;
  readonly description?: string | null;
  readonly suggestedOwnerRole?: string | null;
  readonly priority?: string | null;
  readonly status?: string | null;
  readonly assignedTeamMemberId?: string | null;
  readonly clearAssignedTeamMember?: boolean;
}

export interface PlanningServiceGraph {
  readonly nodes: readonly PlanningServiceNode[];
}

export interface PlanningServiceNode {
  readonly id: string;
  readonly serviceCode: string | null;
  readonly label: string;
  readonly category: string;
  readonly status: ServiceRequirementStatus;
  readonly lifecycleStatus: ServiceRequirementLifecycle;
  readonly priority: string;
  readonly requiredPhase: PhaseScope;
  readonly timing: ServiceTiming;
  readonly capabilityType: EventCapability | null;
  readonly description: string | null;
  readonly dependencies: readonly string[];
  readonly source: ServiceSourceDef | null;
  readonly owner: ServiceOwnerDef | null;
  readonly provider: ServiceProviderDef | null;
  readonly scope: ServiceScopeDef | null;
  readonly requirements: readonly ServiceRequirementDef[];
  readonly deliverables: readonly ServiceDeliverableDef[];
  readonly acceptanceCriteria: readonly string[];
  readonly timingDetails: ServiceTimingDef | null;
  readonly serviceDependencies: ServiceDependenciesDef | null;
  readonly constraints: readonly ServiceConstraintDef[];
  readonly riskIds: readonly string[];
  readonly budgetLineIds: readonly string[];
  readonly programmeItemIds: readonly string[];
  readonly missingFieldIds: readonly string[];
  readonly coordinationRules: readonly ServiceCoordinationRuleDef[];
  readonly readiness: ServiceReadinessDef | null;
  readonly lifecycle: ServiceLifecycleDef | null;
  readonly validationWarnings: readonly string[];
  readonly riskIfMissing: string | null;
  readonly suggestedOwnerRole: string | null;
  readonly progressPercent: number | null;
  readonly durationDays: number | null;
  readonly finishByOffsetDays: number | null;
  readonly assignedMember: TeamMemberRef | null;
  readonly version: number;
  readonly budgetLineId: string | null;
  readonly acceptedProposalId: string | null;
  readonly approvalRequestId: string | null;
}

export interface PlanningDependencyGraph {
  readonly valid: boolean;
  readonly issues: readonly string[];
  readonly edges: readonly PlanningDependencyEdge[];
}

export interface PlanningDependencyEdge {
  readonly id: string;
  readonly dependencyCode: string | null;
  readonly fromType: DependencyNodeType;
  readonly fromId: string | null;
  readonly fromNode: string;
  readonly toType: DependencyNodeType;
  readonly toId: string | null;
  readonly toNode: string;
  readonly dependencyType: string;
  readonly criticality: string;
  readonly reason: string | null;
  readonly phase: string;
}

export interface PlanningRiskGraph {
  readonly nodes: readonly PlanningRiskNode[];
}

export interface PlanningRiskNode {
  readonly id: string;
  readonly riskCode: string | null;
  readonly risk: string;
  readonly likelihood: string;
  readonly impact: string;
  readonly mitigation: string | null;
  readonly linkedServiceIds: readonly string[];
}

export interface PlanningAssumptionItem {
  readonly id: string;
  readonly assumption: string;
  readonly basis: string | null;
  readonly needsReview: boolean;
}

export interface EventBigIdeaApplicationGuide {
  readonly openingKeynote: string | null;
  readonly agenda: string | null;
  readonly workshops: string | null;
  readonly networking: string | null;
  readonly awards: string | null;
  readonly visualDesign: string | null;
  readonly postEvent: string | null;
  readonly preEventCommunication: string | null;
  readonly arrivalMoment: string | null;
  readonly leadershipContent: string | null;
  readonly closingMoment: string | null;
  readonly clientCommitment: string | null;
}

export interface EventBigIdeaAudienceTransformation {
  readonly thinkBefore: string | null;
  readonly thinkAfter: string | null;
  readonly feelBefore: string | null;
  readonly feelAfter: string | null;
  readonly doBefore: string | null;
  readonly doAfter: string | null;
}

export interface EventBigIdeaExperiencePrinciple {
  readonly title: string;
  readonly description: string | null;
  readonly planningImplication: string | null;
}

export interface EventBigIdeaVisualDirection {
  readonly toneOfVoice: string | null;
  readonly keyWords: readonly string[];
  readonly visualMetaphors: readonly string[];
  readonly stageDirection: string | null;
  readonly thingsToAvoid: readonly string[];
  readonly brandGuardrails: string | null;
}

export interface EventBigIdeaAiMetadata {
  readonly confidenceScore: number | null;
  readonly assumptions: readonly string[];
  readonly warnings: readonly string[];
  readonly missingInputs: readonly string[];
}

export type BigIdeaStatus =
  | "GENERATED"
  | "UNDER_REVIEW"
  | "APPROVED"
  | "CHANGES_REQUESTED";

export interface BigIdeaReviewRecipientStatus {
  readonly status: "PENDING" | "APPROVED" | "CHANGES_REQUESTED";
  readonly clientName: string | null;
  readonly clientEmail: string | null;
  readonly clientComment: string | null;
  readonly expiresAt: string;
  readonly expired: boolean;
}

export interface BigIdeaReviewStatus {
  readonly batchId: string;
  readonly recipients: readonly BigIdeaReviewRecipientStatus[];
}

export interface EventBigIdea {
  readonly status: BigIdeaStatus | null;
  readonly version: number | null;
  readonly generatedAt: string | null;
  readonly lockedSections: readonly string[];

  readonly businessObjective: string | null;
  readonly businessContext: string | null;
  readonly strategicPriority: string | null;

  readonly primaryAudience: string | null;
  readonly currentAudienceState: string | null;
  readonly desiredAudienceState: string | null;

  readonly strategicTension: string | null;
  readonly audienceInsight: string | null;
  readonly singleMindedProposition: string | null;
  readonly bigIdea: string | null;

  readonly theme: string | null;
  readonly tagline: string | null;
  readonly keyMessage: string | null;

  readonly rationale: string | null;
  readonly organizationalRelevance: string | null;
  readonly distinctiveness: string | null;

  readonly audienceTransformation: EventBigIdeaAudienceTransformation | null;
  readonly experiencePrinciples: readonly EventBigIdeaExperiencePrinciple[];
  readonly applicationGuide: EventBigIdeaApplicationGuide | null;
  readonly visualDirection: EventBigIdeaVisualDirection | null;
  readonly aiMetadata: EventBigIdeaAiMetadata | null;
}

export interface CapabilityCatalogServiceEntry {
  readonly slug: string;
  readonly name: string;
  readonly category: string;
  readonly priority: string;
  readonly ownerRole: string;
  readonly riskIfMissing: string | null;
  readonly active: boolean;
  readonly custom: boolean;
}

/** One capability's catalog: the services it offers and their current state. */
export interface CapabilityCatalogResult {
  readonly capability: EventCapability;
  readonly name: string;
  readonly description: string | null;
  readonly services: readonly CapabilityCatalogServiceEntry[];
}

export interface CapabilityCatalogListResult {
  readonly capabilities: readonly CapabilityCatalogResult[];
}

export interface BriefIngestionResponse {
  readonly planId: string;
  readonly documentId: string;
  readonly fileDocumentId: string | null;
  readonly versionNumber: number;
  readonly eventName: string;
  readonly eventSlug: string;
}

export interface PlanImpactPreviewResponse {
  readonly previewId: string;
  readonly preview: {
    readonly serviceImpacts: readonly {
      readonly serviceId: string;
      readonly serviceName: string;
      readonly serviceCategory: string;
      readonly whatChanges: string;
      readonly severity: "LOW" | "MEDIUM" | "HIGH";
      readonly reEvaluationStrategy: string;
      readonly costDelta: number | null;
    }[];
    readonly budgetDelta: {
      readonly estimatedDelta: number;
      readonly notes: string | null;
    } | null;
    readonly readinessDelta: {
      readonly before: number;
      readonly after: number;
    } | null;
    readonly blockingServiceIds: readonly string[];
  };
}

export interface DeliverableItem {
  readonly id: string;
  readonly serviceRequirementId: string;
  readonly description: string;
  readonly status:
    | "NOT_STARTED"
    | "IN_PROGRESS"
    | "SUBMITTED"
    | "UNDER_REVIEW"
    | "APPROVED"
    | "REJECTED"
    | "COMPLETED";
  readonly dueDate: string | null;
  readonly assignedTo: string | null;
  readonly acceptanceCriteria: string | null;
  readonly sortOrder: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface TaskItem {
  readonly id: string;
  readonly serviceRequirementId: string;
  readonly title: string;
  readonly description: string | null;
  readonly status:
    | "PENDING"
    | "READY"
    | "IN_PROGRESS"
    | "COMPLETED"
    | "BLOCKED"
    | "CANCELLED";
  readonly priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  readonly assignedTo: string | null;
  readonly dueDate: string | null;
  readonly sortOrder: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}
