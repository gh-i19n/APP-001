/** ADR-020 frontend contract for the replacement Coordination bounded context. */

export type DeliveryStrategy =
  | "UNDECIDED"
  | "INTERNAL"
  | "EXTERNAL"
  | "HYBRID"
  | "CLIENT_DIRECT"
  | "SPONSORED"
  | "IN_KIND";

export type PackageBudgetTreatment =
  | "TO_BE_ESTIMATED"
  | "CONTROLLED_BUDGET"
  | "CLIENT_DIRECT"
  | "SPONSORED"
  | "IN_KIND"
  | "INTERNAL_RESOURCE";

export type DeliveryPackageStatus =
  | "DRAFT"
  | "PLANNED"
  | "READY"
  | "ACTIVE"
  | "DELIVERED"
  | "ACCEPTED"
  | "CLOSED"
  | "CANCELLED";

export type PackageHealth = "ON_TRACK" | "AT_RISK" | "BLOCKED";

export type PackageSubmissionCheckCode =
  | "OWNER"
  | "DELIVERY_APPROACH"
  | "BUDGET_TREATMENT"
  | "TARGET_DATE"
  | "OUTPUT"
  | "SERVICE_OUTPUTS"
  | "PROVIDER"
  | "SERVICE_COVERAGE"
  | "COST_ESTIMATES"
  | "ALLOCATION"
  | "TASK_PLAN"
  | "DECISIONS";

export interface PackageSubmissionCheck {
  readonly code: PackageSubmissionCheckCode;
  readonly label: string;
  readonly detail: string;
  readonly tab: "overview" | "budget" | "delivery" | "outputs" | "decisions";
  readonly complete: boolean;
}

export interface PackageSubmissionReadiness {
  readonly readyToSubmit: boolean;
  readonly checks: readonly PackageSubmissionCheck[];
}

export type PackageScheduleWindow =
  | "PRE_EVENT"
  | "HYBRID"
  | "EVENT_DAY"
  | "POST_EVENT";

/**
 * The lifecycle a single deliverable moves through. DEFINED → IN_PROGRESS →
 * SUBMITTED → ACCEPTED is the happy path; SUBMITTED can bounce to
 * CHANGES_REQUIRED and back; WAIVED is a terminal "no longer required" that
 * still counts as done. Mirrors the backend `PackageDeliverableStatus`.
 */
export type PackageDeliverableStatus =
  | "DEFINED"
  | "IN_PROGRESS"
  | "SUBMITTED"
  | "CHANGES_REQUIRED"
  | "ACCEPTED"
  | "WAIVED";

/**
 * How an accepted deliverable came to be accepted: EXPLICIT (a human signed
 * off) or DEEMED (the scheduled sweep auto-accepted it once its window
 * elapsed). Null until the deliverable is accepted.
 */
export type DeliverableAcceptanceMethod = "EXPLICIT" | "DEEMED";

export type PackageDependencyStatus = "ACTIVE" | "SATISFIED" | "WAIVED";
export type PackageDecisionStatus = "OPEN" | "DECIDED" | "WAIVED";

export type PackageDependencyType = "FS" | "SS" | "FF" | "SF";

export type PackageTeamRole =
  | "ACCOUNTABLE"
  | "RESPONSIBLE"
  | "CONTRIBUTOR"
  | "REVIEWER"
  | "OBSERVER";

export type ServiceEngagementStatus =
  | "NEED_IDENTIFIED"
  | "BRIEF_READY"
  | "SOURCING"
  | "QUOTES_RECEIVED"
  | "RECOMMENDED"
  | "AWARD_PENDING"
  | "AWARDED"
  | "CONTRACTED"
  | "IN_DELIVERY"
  | "DELIVERED"
  | "ACCEPTED"
  | "CLOSED"
  | "CANCELLED";

export type ServiceSourcingRoute =
  | "UNDECIDED"
  | "RFP"
  | "DIRECT_BOOKING"
  | "OTHER_ARRANGEMENT";

export type CommercialLedgerEntryType =
  | "PACKAGE_ESTIMATE"
  | "SUPPLIER_QUOTE"
  | "COMMITMENT"
  | "INVOICE"
  | "PAYMENT"
  | "CREDIT"
  | "BUDGET_TRANSFER"
  | "BUDGET_CHANGE";

export interface CommercialGuardrail {
  readonly id: string;
  readonly version: number;
  readonly currency: string;
  readonly targetAmount: number | null;
  readonly ceilingAmount: number;
  readonly assumptions: string | null;
  readonly status: "DRAFT" | "CONFIRMED" | "SUPERSEDED";
  readonly confirmedAt: string | null;
}

export interface CommercialPosition {
  readonly authorised: number;
  readonly contingency: number;
  readonly allocated: number;
  readonly availableToAllocate: number;
  readonly estimated: number;
  readonly quoted: number;
  readonly committed: number;
  readonly invoiced: number;
  readonly paid: number;
  readonly credits: number;
  readonly outstanding: number;
  readonly forecast: number;
  readonly variance: number;
}

export interface PackageTeamMember {
  readonly id: string;
  readonly teamMemberId: string;
  readonly role: PackageTeamRole;
  readonly responsibility: string;
  readonly joinedAt: string;
}

export interface PackageAllocation {
  readonly id: string;
  readonly version: number;
  readonly label: string;
  readonly fundingTreatment: PackageBudgetTreatment;
  readonly amount: number;
  readonly notes: string | null;
}

/** Server-calculated package totals used to keep service and budget views aligned. */
export interface PackageCommercialPosition {
  readonly funding: number;
  readonly estimated: number;
  readonly quoted: number;
  readonly forecast: number;
  readonly committed: number;
  readonly invoiced: number;
  readonly paid: number;
  readonly outstanding: number;
  readonly remainingForecast: number;
  readonly services: readonly ServiceCostPosition[];
}

/** One service's contribution to its package's live commercial position. */
export interface ServiceCostPosition {
  readonly serviceEngagementId: string;
  readonly serviceName: string;
  readonly estimated: number;
  readonly quoted: number;
  readonly forecast: number;
  readonly committed: number;
  readonly invoiced: number;
  readonly paid: number;
  readonly outstanding: number;
  readonly forecastBasis: string;
}

export interface ServiceEngagement {
  readonly id: string;
  readonly version: number;
  readonly name: string;
  readonly brief: string;
  readonly sourcingRoute: ServiceSourcingRoute;
  readonly fulfilmentReference: string | null;
  readonly directBookingStatus?:
    | "NONE"
    | "PENDING_APPROVAL"
    | "REJECTED"
    | "APPROVED";
  readonly directBookingProviderName?: string | null;
  readonly directBookingAmount?: number | null;
  readonly directBookingOfferDocumentId?: string | null;
  readonly directBookingAgreementDocumentId?: string | null;
  readonly directBookingDecisionReason?: string | null;
  readonly directBookingReviewedBy?: string | null;
  readonly directBookingReviewedAt?: string | null;
  readonly completionCheck?: string | null;
  readonly estimatedAmount: number | null;
  readonly lifecycleStatus: ServiceEngagementStatus;
  readonly providerId: string | null;
  readonly coordinatorPackageMemberId: string | null;
  readonly targetDeliveryDate: string | null;
  readonly scheduleWindow: PackageScheduleWindow | null;
}

export interface PackageDeliverable {
  readonly id: string;
  readonly version: number;
  readonly serviceEngagementId: string | null;
  readonly name: string;
  readonly description: string | null;
  readonly acceptanceCriteria: string;
  readonly status: PackageDeliverableStatus;
  readonly ownerPackageMemberId: string | null;
  readonly dueDate: string | null;
  readonly acceptedAt: string | null;
  /** Where this output sits on the event timeline; shapes the deemed window. */
  readonly timingProfile: PackageScheduleWindow;
  /** When it entered SUBMITTED (starts the deemed clock); null otherwise. */
  readonly submittedAt: string | null;
  /** When false, this output requires an explicit human sign-off — no auto-accept. */
  readonly deemedAcceptanceEnabled: boolean;
  /** Tunable N: days from submission before deemed-acceptance, per profile. */
  readonly deemedAcceptanceDays: number;
  /** How it was accepted once accepted (explicit vs. deemed); null until then. */
  readonly acceptanceMethod: DeliverableAcceptanceMethod | null;
  /**
   * The computed moment this SUBMITTED output will auto-accept, event-aware.
   * Only present for a live deemed candidate (submitted, deemed-enabled); null
   * otherwise. Drives the "Auto-accepts in N days" countdown.
   */
  readonly deemedDeadline: string | null;
}

/** A new or edited output saved together with its provider service. */
export interface ServiceDeliverableInput {
  readonly id?: string;
  readonly name: string;
  readonly description?: string;
  readonly acceptanceCriteria: string;
  readonly ownerPackageMemberId: string;
  readonly dueDate?: string;
  readonly timingProfile: PackageScheduleWindow;
  readonly deemedAcceptanceEnabled: boolean;
  readonly deemedAcceptanceDays: number;
}

export interface PackageTask {
  readonly id: string;
  /** Stable discussion identity shared with My Work for this package task. */
  readonly contextId: string;
  readonly version: number;
  readonly title: string;
  readonly description: string | null;
  readonly status: string;
  readonly blockedReason: string | null;
  readonly priority: string;
  readonly assignedTo: string | null;
  readonly assignedPackageMemberId: string | null;
  readonly dueDate: string | null;
}

/** One internal package decision with its responsible coordinator and outcome. */
export interface PackageDecision {
  readonly id: string;
  readonly version: number;
  readonly title: string;
  readonly context: string | null;
  readonly ownerPackageMemberId: string;
  readonly dueDate: string;
  readonly overdue?: boolean;
  readonly status: PackageDecisionStatus;
  readonly resolution: string | null;
  readonly resolvedBy: string | null;
  readonly resolvedAt: string | null;
}

export interface PackageAttentionTask {
  readonly id: string;
  readonly title: string;
  readonly status: string;
  readonly blockedReason: string | null;
  readonly priority: string;
  readonly assignedTo: string | null;
  readonly assignedPackageMemberId: string | null;
  readonly dueDate: string | null;
}

export interface PackageAttention {
  readonly state: "CLEAR" | "IN_PROGRESS" | "NEEDS_ATTENTION" | "BLOCKED";
  readonly totalTasks: number;
  readonly completedTasks: number;
  readonly inProgressTasks: number;
  readonly blockedTasks: number;
  readonly unassignedTasks: number;
  readonly nextAction: string;
  readonly nextActionTab?: "outputs" | "decisions" | "dependencies";
  readonly items: readonly PackageAttentionTask[];
}

/** A live child record that currently raises the package's condition. */
export interface PackageConditionSignal {
  readonly sourceType: "SERVICE" | "DELIVERABLE" | "TASK" | "DECISION";
  readonly sourceId: string;
  readonly title: string;
  readonly detail: string;
  readonly tab: "delivery" | "outputs" | "decisions";
  readonly severity: Exclude<PackageHealth, "ON_TRACK">;
}

export interface DeliveryPackage {
  readonly id: string;
  readonly version: number;
  readonly packageCode: string;
  readonly name: string;
  readonly outcome: string;
  readonly scope: string;
  readonly deliveryStrategy: DeliveryStrategy;
  readonly lifecycleStatus: DeliveryPackageStatus;
  readonly health: PackageHealth;
  readonly healthReason: string | null;
  readonly conditionSignals?: readonly PackageConditionSignal[];
  /** Outstanding instructions from the Lead Planner after a review return. */
  readonly reviewFeedback: string | null;
  readonly budgetTreatment: PackageBudgetTreatment;
  readonly reportingCategory: string | null;
  readonly sourceType: string;
  readonly sourceReference: string | null;
  readonly targetStartDate: string | null;
  readonly targetEndDate: string | null;
  readonly scheduleWindow: PackageScheduleWindow | null;
  readonly packageTeam: readonly PackageTeamMember[];
  readonly allocations: readonly PackageAllocation[];
  /** Live package totals from quotes, commitments, invoices, and estimates. */
  readonly commercialPosition?: PackageCommercialPosition | null;
  readonly serviceEngagements: readonly ServiceEngagement[];
  readonly deliverables: readonly PackageDeliverable[];
  readonly tasks: readonly PackageTask[];
  readonly decisions: readonly PackageDecision[];
  readonly dependencies: readonly PackageDependency[];
  readonly attention: PackageAttention;
  readonly deletable: boolean;
  readonly submissionReadiness?: PackageSubmissionReadiness;
  /**
   * True when every active engagement is accepted and every deliverable is
   * accepted or waived, so the package can be signed off. The backend never
   * auto-advances the package on this — it stays a guided human action; this
   * flag only tells the UI when to surface the guided "Accept package" journey.
   */
  readonly readyToAccept: boolean;
}

/** A specific preparation gate; only a whole-package sequence constrains package dates. */
export interface DependencyHandoffInput {
  readonly scope: "HANDOFF" | "PACKAGE_SEQUENCE";
  readonly prerequisite: string;
  readonly waitingWork: string;
}

export interface DependencyHandoff extends DependencyHandoffInput {
  readonly predecessorEvidence?: string | null;
  readonly successorEvidence?: string | null;
  readonly rationale?: string | null;
  readonly source: "AI_REVIEWED" | "PLANNER_REVIEWED";
  readonly reviewedBy: string;
  readonly reviewedAt: string;
}

export interface ReviewDependencyInput {
  readonly kind: "PACKAGE" | "SERVICE";
  readonly dependencyId: string;
  readonly version: number;
  readonly blocking: boolean;
  readonly reason: string;
  readonly handoff: DependencyHandoffInput;
}

export interface PackageDependency {
  readonly id: string;
  readonly version: number;
  readonly predecessorPackageId: string;
  readonly successorPackageId: string;
  readonly ownerPackageMemberId: string | null;
  readonly dependencyType: PackageDependencyType;
  readonly lagDays: number;
  readonly blocking: boolean;
  readonly criticality: string;
  readonly status: PackageDependencyStatus;
  readonly reason: string | null;
  readonly fulfillmentNote?: string | null;
  readonly handoff?: DependencyHandoff | null;
}

export interface ServiceDependency {
  readonly id: string;
  readonly version: number;
  readonly predecessorServiceId: string;
  readonly successorServiceId: string;
  readonly blocking: boolean;
  readonly status: PackageDependencyStatus;
  readonly reason: string | null;
  readonly handoff?: DependencyHandoff | null;
}

export interface CoordinationCommercialWorkspace {
  readonly eventId: string;
  readonly eventTimezone: string | null;
  readonly eventTimezoneConfigured: boolean;
  readonly guardrail: CommercialGuardrail | null;
  readonly plan: {
    readonly id: string;
    readonly version: number;
    readonly status: string;
    readonly conceptBaselineVersion: number | null;
    readonly latestBaselineVersion: number;
    readonly dependencySetupStatus:
      | "NOT_STARTED"
      | "DEFERRED"
      | "IN_PROGRESS"
      | "AI_REVIEW"
      | "COMPLETED";
  } | null;
  readonly budget: {
    readonly id: string;
    readonly version: number;
    readonly currency: string;
    readonly authorisedAmount: number;
    readonly contingencyAmount: number;
    readonly status: string;
    readonly latestBaselineVersion: number;
  } | null;
  readonly position: CommercialPosition | null;
  readonly ledgerEntries: readonly CommercialLedgerEntry[];
  readonly packages: readonly DeliveryPackage[];
  readonly dependencies: readonly PackageDependency[];
  readonly serviceDependencies: readonly ServiceDependency[];
}

export interface CoordinationDependencySuggestion {
  readonly id: string;
  readonly kind: "PACKAGE" | "SERVICE";
  readonly predecessorId: string;
  readonly successorId: string;
  readonly blocking: boolean;
  readonly reason: string;
  readonly rationale: string;
  readonly confidence: "HIGH" | "MEDIUM" | "LOW";
  readonly source?:
    | "AI"
    | "RULES_FALLBACK_AI_UNAVAILABLE"
    | "RULES_FALLBACK_AI_EMPTY"
    | "RULES_FALLBACK_INCOMPLETE";
  readonly handoff?: DependencyHandoffInput & {
    readonly predecessorEvidence?: string | null;
    readonly successorEvidence?: string | null;
    readonly predecessorSourceIds?: readonly string[] | null;
    readonly successorSourceIds?: readonly string[] | null;
    readonly evidenceBasis?: "EXPLICIT" | "INFERRED" | null;
  };
}

export interface CoordinationDependencySuggestionSet {
  readonly suggestions: readonly CoordinationDependencySuggestion[];
  readonly status: string;
  readonly outcome?:
    | "READY"
    | "VALIDATION_REJECTED"
    | "NEEDS_CONTEXT"
    | "NO_NEW_LINKS"
    | "INSUFFICIENT_ITEMS"
    | "STALE"
    | "REVIEW_UNAVAILABLE"
    | "LEGACY_EMPTY"
    | "NOT_CHECKED";
  readonly message?: string | null;
  readonly diagnostics?: {
    readonly attempts: number;
    readonly proposedCount: number;
    readonly acceptedCount: number;
    readonly packageCount: number;
    readonly serviceCount: number;
    readonly inferredCount: number;
    readonly downgradedCount: number;
    readonly excluded: Readonly<Record<string, number>>;
    readonly missingInformation: readonly string[];
    readonly summaries?: readonly string[] | null;
    readonly followUpFailed: boolean;
  } | null;
}

/** Lightweight read model used by a single package workspace route. */
export interface CoordinationCommercialPackageWorkspace {
  readonly eventId: string;
  readonly eventTimezone: string | null;
  readonly eventTimezoneConfigured: boolean;
  readonly guardrail: CommercialGuardrail | null;
  readonly plan: CoordinationCommercialWorkspace["plan"];
  readonly budget: CoordinationCommercialWorkspace["budget"];
  readonly packages: readonly (Pick<
    DeliveryPackage,
    "id" | "name" | "lifecycleStatus"
  > & {
    readonly services: readonly Pick<ServiceEngagement, "id" | "name">[];
  })[];
  readonly deliveryPackage: DeliveryPackage;
  readonly dependencies: readonly PackageDependency[];
  readonly serviceDependencies: readonly ServiceDependency[];
}

/** An immutable commercial fact, with an optional commitment or invoice parent. */
export interface CommercialLedgerEntry {
  readonly id: string;
  readonly deliveryPackageId: string;
  readonly serviceEngagementId: string | null;
  readonly parentEntryId: string | null;
  readonly supersedesEntryId: string | null;
  readonly entryType: string;
  readonly status: string;
  readonly amount: number;
  readonly currency: string;
  readonly reference: string | null;
  readonly description: string | null;
  readonly effectiveDate: string | null;
  readonly createdAt: string;
}

export interface InitialPackageDeliverable {
  readonly name: string;
  readonly description?: string;
  readonly acceptanceCriteria: string;
}

export interface CreateDeliveryPackageInput {
  readonly name: string;
  readonly outcome: string;
  readonly scope: string;
  readonly deliveryStrategy: DeliveryStrategy;
  readonly budgetTreatment: PackageBudgetTreatment;
  readonly reportingCategory?: string;
  readonly sourceType?: string;
  readonly sourceReference?: string;
  readonly targetStartDate?: string;
  readonly targetEndDate?: string;
  readonly accountableTeamMemberId?: string;
  readonly budgetPurposes?: readonly {
    readonly label: string;
    readonly amount: number;
  }[];
  readonly providerServices?: readonly {
    readonly name: string;
    readonly brief: string;
    readonly estimatedAmount: number;
    readonly completionCheck?: string;
    readonly targetDeliveryDate?: string;
    readonly scheduleWindow?: PackageScheduleWindow;
    readonly deliverables?: readonly InitialPackageDeliverable[];
  }[];
  readonly deliverables?: readonly InitialPackageDeliverable[];
  readonly tasks?: readonly {
    readonly title: string;
  }[];
}

/** Practical child records supplied by a reviewed package template. */
export type DeliveryPackageTemplateContents = Pick<
  CreateDeliveryPackageInput,
  "budgetPurposes" | "providerServices" | "deliverables" | "tasks"
>;
