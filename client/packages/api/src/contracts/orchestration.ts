import type { PlanningReadinessGroup } from "./corporate-planning";

export type ServiceTiming = "PRE_EVENT" | "EVENT_DAY" | "HYBRID" | "POST_EVENT";

export type EventStatus =
  | "PLANNING"
  | "COORDINATION"
  | "EXECUTION"
  | "COMPLETED"
  | "CANCELLED";

export type PhaseStatus = "INACTIVE" | "ACTIVE" | "COMPLETED";

export type EventPhase =
  | "PLANNING"
  | "PROMOTION"
  | "COORDINATION"
  | "EVENT_DAY"
  | "POST_EVENT";

export interface EventPhaseStates {
  readonly planning: PhaseStatus;
  readonly promotion: PhaseStatus;
  readonly coordination: PhaseStatus;
  readonly eventDay: PhaseStatus;
  readonly postEvent: PhaseStatus;
}

export interface ActivatePhasePayload {
  readonly eventId: string;
  readonly phase: EventPhase;
}

export type EventStage =
  | "CONCEPT"
  | "COORDINATION"
  | "CONTROL"
  | "CULMINATION"
  | "CLOSEOUT";

/** Event-scoped capabilities returned by the authorization policy. */
export type EventPermission =
  | "APPROVE_PLAN"
  | "MANAGE_TEAM"
  | "EDIT_PLAN"
  | "POST_TO_FEED"
  | "COMMENT"
  | "READ";

/** Functional role held by the signed-in user on one event. */
export type EventRole =
  | "LEAD_PLANNER"
  | "DELIVERY_LEAD"
  | "COLLABORATOR"
  | "REVIEWER"
  | "OBSERVER";

/** One persisted authorization decision visible to event governance. */
export interface AuthorizationAuditDto {
  readonly id: string;
  readonly eventId: string;
  readonly userId: string | null;
  readonly action: string;
  readonly decision: "ALLOW" | "DENY";
  readonly role: string | null;
  readonly reason: string | null;
  readonly occurredAt: string;
}

export type StageStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "READY_FOR_GATE"
  | "COMPLETE";

export interface EventStageStates {
  readonly concept: StageStatus;
  readonly coordination: StageStatus;
  readonly control: StageStatus;
  readonly culmination: StageStatus;
  readonly closeout: StageStatus;
}

export interface StageTransitionPayload {
  readonly eventId: string;
  readonly stage: EventStage;
}

export interface StageReadiness {
  readonly stage: EventStage;
  readonly status: StageStatus;
  readonly evaluated: boolean;
  readonly ready: boolean;
  readonly groups: readonly PlanningReadinessGroup[];
}

/**
 * What kind of event this is — exactly two values, mirroring the backend enum.
 *
 * Not a planner's choice: it is derived when the Understanding of the Brief is
 * generated and read-only thereafter. The values this union used to carry
 * (Conference, Wedding, Workshop, Festival…) described what an event was about
 * rather than what kind it was, and several had already been dropped from the
 * database constraint while still being offered in the picker.
 */
export type EventType = "CORPORATE_EVENT" | "SOCIAL_EVENT";

export type ServiceStatus =
  | "NOT_ASSIGNED"
  | "ASSIGNED"
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "BLOCKED"
  | "COMPLETED";

export interface OrchestratedService {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly timing: ServiceTiming;
  readonly status: ServiceStatus;
  readonly provider: string | null;
  readonly budget: number | null;
  readonly schedule: string;
  readonly deliverables: readonly string[];
  readonly dependencyIds: readonly string[];
  readonly blocker?: string;
  readonly isFallback?: boolean;
}

export type EventBlueprintFallbackField =
  | "id"
  | "category"
  | "dateRange"
  | "venue"
  | "organizer"
  | "expectedAttendance"
  | "budget"
  | "plannedSpend"
  | "targetServices"
  | "services";

export interface EventBlueprint {
  readonly id: string;
  readonly name: string;
  readonly status: EventStatus;
  readonly phaseStates: EventPhaseStates | null;
  readonly stageStates: EventStageStates | null;
  readonly category: string;
  readonly dateRange: string;
  readonly venue: string;
  readonly organizer: string;
  readonly expectedAttendance: number;
  readonly budget: number;
  readonly currency: string;
  readonly plannedSpend: number;
  readonly targetServices: number;
  readonly totalServices: number;
  readonly completedServices: number;
  readonly blockedServices: number;
  readonly services: readonly OrchestratedService[];
  readonly fallbackFields: readonly EventBlueprintFallbackField[];
}

export interface ApiResponse<TData> {
  readonly status: "success" | "error";
  readonly message?: string;
  readonly data?: TData;
  readonly errors?: readonly unknown[];
  readonly timestamp: string;
}

export interface PaginatedResponse<TItem> {
  readonly content: readonly TItem[];
  readonly page: number;
  readonly size: number;
  readonly totalElements: number;
  readonly totalPages: number;
  readonly first: boolean;
  readonly last: boolean;
}

export interface EventApiListItem {
  readonly id: string;
  readonly slug: string | null;
  readonly eventCode: string | null;
  readonly name: string | null;
  readonly eventType: EventType | null;
  readonly status: EventStatus | null;
  readonly phaseStates: EventPhaseStates | null;
  readonly stageStates: EventStageStates | null;
  readonly startDate: string | null;
  readonly endDate: string | null;
  readonly attendeeCount: number | null;
  readonly planningBudget: number | null;
  readonly totalServices: number;
  readonly completedServices: number;
  readonly blockedServices: number;
  readonly createdAt: string;
  /** Effective capabilities for this row; absent in older list responses. */
  readonly myPermissions?: readonly EventPermission[];
}

export interface EventPortfolioUpcomingEvent {
  readonly id: string;
  readonly slug: string | null;
  readonly name: string | null;
  readonly eventType: EventType | null;
  readonly status: EventStatus;
  readonly startDate: string;
}

export interface EventPortfolioSnapshot {
  readonly asOf: string;
  readonly scope: "ORGANIZATION" | "TEAM";
  readonly totalEvents: number;
  readonly activeEvents: number;
  readonly conceptEvents: number;
  readonly coordinationEvents: number;
  readonly upcomingEvents: readonly EventPortfolioUpcomingEvent[];
}

export interface EventApiDetail extends EventApiListItem {
  readonly description: string | null;
  readonly briefRawText: string | null;
  readonly blockPropagation: string | null;
  readonly venueName: string | null;
  readonly venueAddress: string | null;
  readonly timezone: string | null;
  readonly corporateClient: string | null;
  readonly leadPlannerName: string | null;
  readonly leadPlannerId: string | null;
  readonly planningDeadline: string | null;
  readonly planningCurrency: string | null;
  readonly createdBy: string | null;
  readonly updatedAt: string | null;
  readonly organizationId: string | null;
  readonly myEventRole: EventRole | null;
  readonly myPermissions: readonly EventPermission[];
  readonly myEventActions: readonly string[];
  readonly myPackageActions: Readonly<Record<string, readonly string[]>>;
  readonly myServiceActions: Readonly<Record<string, readonly string[]>>;
}

export interface EventMutationPayload {
  readonly name?: string;
  readonly description?: string;
  readonly eventType?: EventType;
  readonly venueName?: string;
  readonly venueAddress?: string;
  readonly timezone?: string;
  readonly startDate?: string;
  readonly endDate?: string;
  readonly attendeeCount?: number;
  readonly planningBudget?: number;
  readonly corporateClient?: string;
  readonly leadPlannerName?: string;
  readonly leadPlannerId?: string;
  readonly planningDeadline?: string;
  readonly planningCurrency?: string;
}

export interface CreateEventPayload extends EventMutationPayload {
  readonly name: string;
  /** True when the event is created from a brief (identity derives from it). */
  readonly createdFromBrief?: boolean;
}

export interface UpdateEventPayload {
  readonly eventId: string;
  readonly event: EventMutationPayload;
}

export interface ChangeEventStatusPayload {
  readonly eventId: string;
  readonly newStatus: EventStatus;
  readonly reason?: string;
}

/* ------------------------------------------------------------------ */
/*  Planning-specific types                                           */
/* ------------------------------------------------------------------ */

export type DependencyType = "FS" | "SS" | "FF" | "SF";

export type PlanComplexity = "SIMPLE" | "STANDARD" | "COMPREHENSIVE";

export type RiskSeverity = "low" | "medium" | "high" | "critical";

export type DeliverableStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "BLOCKED";

export interface PlanningService {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly timing: ServiceTiming;
  readonly status: ServiceStatus;
  readonly provider: string | null;
  readonly providerId: string | null;
  readonly budget: number | null;
  readonly scheduleStart: string | null;
  readonly scheduleEnd: string | null;
  readonly deliverables: readonly PlanningDeliverable[];
  readonly notes: string | null;
  readonly dependencyIds: readonly string[];
  readonly isFallback: boolean;
}

export interface PlanningDeliverable {
  readonly id: string;
  readonly description: string;
  readonly status: DeliverableStatus;
  readonly dueDate: string | null;
}

export interface PlanningDependency {
  readonly id: string;
  readonly upstreamServiceId: string;
  readonly downstreamServiceId: string;
  readonly dependencyType: DependencyType;
  readonly isBlocking: boolean;
  readonly lagDays: number;
}

export interface BudgetLine {
  readonly serviceId: string;
  readonly serviceName: string;
  readonly planned: number;
  readonly actual: number;
  readonly variance: number;
}

export interface PlanningRisk {
  readonly id: string;
  readonly category:
    | "unassigned"
    | "dependency_gap"
    | "budget_gap"
    | "blocked_service"
    | "missing_provider";
  readonly description: string;
  readonly severity: RiskSeverity;
  readonly relatedServiceIds: readonly string[];
  readonly suggestedAction: string;
}

export interface BlueprintReviewItem {
  readonly id: string;
  readonly label: string;
  readonly passed: boolean;
  readonly detail: string;
}

export type PlanningGraphMode = "timing" | "freeform" | "provider";

export interface EventListFilters {
  readonly search: string;
  readonly stage: EventStatus | null;
}

/* ------------------------------------------------------------------ */
/*  Provider types                                                     */
/* ------------------------------------------------------------------ */

export type ProviderCategory =
  | "CATERING"
  | "AUDIO_VISUAL"
  | "SECURITY"
  | "DECORATION"
  | "PHOTOGRAPHY"
  | "VIDEOGRAPHY"
  | "TRANSPORTATION"
  | "VENUE"
  | "ENTERTAINMENT"
  | "STAFFING"
  | "PRINTING"
  | "MARKETING"
  | "TECHNOLOGY"
  | "LOGISTICS"
  | "OTHER";

export const providerCategoryLabels: Readonly<
  Record<ProviderCategory, string>
> = {
  CATERING: "Catering",
  AUDIO_VISUAL: "Audio & Visual",
  SECURITY: "Security",
  DECORATION: "Decoration",
  PHOTOGRAPHY: "Photography",
  VIDEOGRAPHY: "Videography",
  TRANSPORTATION: "Transportation",
  VENUE: "Venue",
  ENTERTAINMENT: "Entertainment",
  STAFFING: "Staffing",
  PRINTING: "Printing",
  MARKETING: "Marketing",
  TECHNOLOGY: "Technology",
  LOGISTICS: "Logistics",
  OTHER: "Other",
};

export const providerCategoryOptions: ReadonlyArray<{
  readonly value: ProviderCategory;
  readonly label: string;
}> = Object.entries(providerCategoryLabels).map(([value, label]) => ({
  value: value as ProviderCategory,
  label,
}));

export interface ProviderApiItem {
  readonly id: string;
  readonly name: string;
  readonly category: ProviderCategory;
  readonly eventTypes: string | null;
  readonly location: string;
  readonly contactEmail: string | null;
  readonly contactPhone: string | null;
  readonly description: string | null;
  readonly website: string | null;
  readonly isActive: boolean;
  readonly rating: number | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly organizationId: string;
  readonly supplierOrganizationId: string | null;
}

export interface RegisteredSupplier {
  readonly organizationId: string;
  readonly businessName: string;
  readonly category: ProviderCategory;
  readonly location: string;
  readonly contactEmail: string;
  readonly contactPhone: string;
  readonly website: string | null;
  readonly description: string | null;
}

export interface CreateProviderPayload {
  readonly name: string;
  readonly category: ProviderCategory;
  readonly eventTypes?: string;
  readonly location: string;
  readonly contactEmail?: string;
  readonly contactPhone?: string;
  readonly description?: string;
  readonly website?: string;
  readonly rating?: number;
}

export interface UpdateProviderContactPayload {
  readonly contactEmail?: string;
  readonly contactPhone?: string;
}

export type EventTypeLabel = "Corporate event" | "Social event";

/**
 * The two event kinds, for display only.
 *
 * Kept as a list because several views resolve a stored value to its label
 * (event list, dashboard header, upcoming events). It is no longer a menu to
 * choose from — the Understanding of the Brief sets the value.
 */
export const eventTypeOptions: ReadonlyArray<{
  readonly value: EventType;
  readonly label: EventTypeLabel;
}> = [
  { value: "CORPORATE_EVENT", label: "Corporate event" },
  { value: "SOCIAL_EVENT", label: "Social event" },
];

export interface OrganizationMember {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  readonly role: string;
  readonly membershipStatus?: "ACTIVE" | "SUSPENDED";
}
