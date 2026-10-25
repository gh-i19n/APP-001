import type {
  DeliverableAcceptanceMethod,
  DeliveryPackageStatus,
  DeliveryStrategy,
  PackageBudgetTreatment,
  PackageDeliverableStatus,
  PackageDependencyStatus,
  PackageHealth,
  PackageScheduleWindow,
  PackageTeamRole,
  ServiceEngagement,
  ServiceEngagementStatus,
} from "@eventorch/api/contracts/coordination-commercial";

/** Gives each stable package-team authority a planner-facing explanation. */
export const PACKAGE_TEAM_ROLE_LABELS: Record<PackageTeamRole, string> = {
  ACCOUNTABLE: "Package Lead",
  RESPONSIBLE: "Service coordinator",
  CONTRIBUTOR: "Delivery contributor",
  REVIEWER: "Output reviewer",
  OBSERVER: "Observer",
};

/** Explains each package-team authority in terms of its actual work. */
export const PACKAGE_TEAM_ROLE_DESCRIPTIONS: Record<PackageTeamRole, string> = {
  ACCOUNTABLE:
    "Leads the package, manages its team, and submits the plan for review.",
  RESPONSIBLE:
    "Coordinates provider services and delivery work assigned in this package.",
  CONTRIBUTOR: "Completes package tasks and outputs assigned to them.",
  REVIEWER: "Reviews submitted outputs and records acceptance decisions.",
  OBSERVER: "Views package information and progress without editing.",
};

/** Gives planners plain-language descriptions for each way a package can be delivered. */
export const DELIVERY_STRATEGY_LABELS: Record<DeliveryStrategy, string> = {
  UNDECIDED: "Choose delivery approach",
  INTERNAL: "Internal team",
  EXTERNAL: "External supplier",
  HYBRID: "Internal team + supplier",
  CLIENT_DIRECT: "Client-managed",
  SPONSORED: "Sponsor-provided",
  IN_KIND: "In-kind contribution",
};

/** Explains who will cover a package's cost without exposing accounting constants. */
export const BUDGET_TREATMENT_LABELS: Record<PackageBudgetTreatment, string> = {
  TO_BE_ESTIMATED: "Choose funding source",
  CONTROLLED_BUDGET: "Event budget",
  CLIENT_DIRECT: "Client budget",
  SPONSORED: "Sponsor funding",
  IN_KIND: "In-kind contribution",
  INTERNAL_RESOURCE: "Internal resource",
};

/** Describes package progress as actions and outcomes a planner can recognise. */
export const PACKAGE_STATUS_LABELS: Record<DeliveryPackageStatus, string> = {
  DRAFT: "Being prepared",
  PLANNED: "Submitted for review",
  READY: "Approved for the plan",
  ACTIVE: "Work underway",
  DELIVERED: "Work completed",
  ACCEPTED: "Outcome approved",
  CLOSED: "Finished and closed",
  CANCELLED: "No longer required",
};

/** Converts package health into direct planning guidance. */
export const PACKAGE_HEALTH_LABELS: Record<PackageHealth, string> = {
  ON_TRACK: "On track",
  AT_RISK: "Needs attention",
  BLOCKED: "Blocked",
};

/** Describes when a Coordination package supports event operations. */
export const PACKAGE_SCHEDULE_WINDOW_LABELS: Record<
  PackageScheduleWindow,
  string
> = {
  PRE_EVENT: "Pre-event",
  EVENT_DAY: "During event",
  POST_EVENT: "Post-event",
  HYBRID: "Across phases",
};

/** Explains graph-edge status without exposing enum naming to planners. */
export const PACKAGE_DEPENDENCY_STATUS_LABELS: Record<
  PackageDependencyStatus,
  string
> = {
  ACTIVE: "Awaiting handoff",
  SATISFIED: "Handoff fulfilled",
  WAIVED: "No longer needed",
};

/** Describes each provider step in the language of sourcing and delivery. */
export const ENGAGEMENT_STATUS_LABELS: Record<ServiceEngagementStatus, string> =
  {
    NEED_IDENTIFIED: "Provider not yet sourced",
    BRIEF_READY: "Ready to prepare the RFP",
    SOURCING: "RFP in market",
    QUOTES_RECEIVED: "Proposals received",
    RECOMMENDED: "Preferred vendor recommended",
    AWARD_PENDING: "Waiting for award approval",
    AWARDED: "Vendor selected",
    CONTRACTED: "Arrangement confirmed",
    IN_DELIVERY: "Provider work underway",
    DELIVERED: "Provider work completed",
    ACCEPTED: "Provider work approved",
    CLOSED: "Engagement closed",
    CANCELLED: "Engagement cancelled",
  };

/** Exclusive register buckets; route-specific decisions take precedence over lifecycle. */
export type ServiceRegisterPhase =
  | "NEEDS_SETUP"
  | "TO_SOURCE"
  | "IN_MARKET"
  | "AWAITING_APPROVAL"
  | "NEEDS_REVISION"
  | "NEEDS_AGREEMENT"
  | "SECURED"
  | "IN_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

export const SERVICE_REGISTER_PHASES: readonly {
  readonly key: ServiceRegisterPhase;
  readonly label: string;
}[] = [
  { key: "NEEDS_SETUP", label: "Needs setup" },
  { key: "TO_SOURCE", label: "To source" },
  { key: "IN_MARKET", label: "In market" },
  { key: "AWAITING_APPROVAL", label: "Awaiting approval" },
  { key: "NEEDS_REVISION", label: "Needs revision" },
  { key: "NEEDS_AGREEMENT", label: "Agreement needed" },
  { key: "SECURED", label: "Secured" },
  { key: "IN_DELIVERY", label: "In delivery" },
  { key: "DELIVERED", label: "Delivered" },
  { key: "CANCELLED", label: "Cancelled" },
];

/** Maps route, decision state and lifecycle into one consistent register state. */
export function serviceRegisterPhase(
  service: ServiceEngagement,
): ServiceRegisterPhase {
  if (service.lifecycleStatus === "CANCELLED") return "CANCELLED";
  if (service.sourcingRoute === "DIRECT_BOOKING") {
    if (service.directBookingStatus === "PENDING_APPROVAL")
      return "AWAITING_APPROVAL";
    if (service.directBookingStatus === "REJECTED") return "NEEDS_REVISION";
    if (
      service.directBookingStatus === "APPROVED" &&
      !service.directBookingAgreementDocumentId
    )
      return "NEEDS_AGREEMENT";
  }
  if (service.lifecycleStatus === "AWARD_PENDING") return "AWAITING_APPROVAL";
  if (
    !service.estimatedAmount ||
    service.estimatedAmount <= 0 ||
    service.sourcingRoute === "UNDECIDED"
  ) {
    return "NEEDS_SETUP";
  }
  switch (service.lifecycleStatus) {
    case "NEED_IDENTIFIED":
    case "BRIEF_READY":
      return "TO_SOURCE";
    case "SOURCING":
    case "QUOTES_RECEIVED":
    case "RECOMMENDED":
      return "IN_MARKET";
    case "AWARDED":
    case "CONTRACTED":
      return "SECURED";
    case "IN_DELIVERY":
      return "IN_DELIVERY";
    case "DELIVERED":
    case "ACCEPTED":
    case "CLOSED":
      return "DELIVERED";
  }
}

/** Keeps direct-booking review visible without calling it an unsourced provider. */
export function serviceStatusLabel(service: ServiceEngagement): string {
  if (
    service.sourcingRoute === "DIRECT_BOOKING" &&
    [
      "NEED_IDENTIFIED",
      "BRIEF_READY",
      "SOURCING",
      "QUOTES_RECEIVED",
      "RECOMMENDED",
      "AWARD_PENDING",
    ].includes(service.lifecycleStatus)
  ) {
    switch (service.directBookingStatus) {
      case "PENDING_APPROVAL":
        return "Booking awaiting approval";
      case "REJECTED":
        return "Booking needs revision";
      case "APPROVED":
        return "Booking approved · agreement needed";
      default:
        break;
    }
  }
  return ENGAGEMENT_STATUS_LABELS[service.lifecycleStatus];
}

/**
 * The handful of sourcing phases a planner actually reasons about, collapsed
 * from the thirteen-step engagement lifecycle above.
 *
 * A `ServiceEngagement` moves through many fine-grained states
 * (NEED_IDENTIFIED → BRIEF_READY → SOURCING → … → CLOSED), but for the Services
 * register the planner only needs to know *which stage of the funnel* a need is
 * in: does it still need sourcing, is it out in the market, has a vendor been
 * secured, is the provider delivering, or is it done. Grouping the raw statuses
 * this way lets the register summarise the funnel and colour each row without
 * every call site re-deriving the mapping (and drifting from it).
 */
export type EngagementPhaseKey =
  | "TO_SOURCE"
  | "IN_MARKET"
  | "SECURED"
  | "IN_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

interface EngagementPhaseMeta {
  readonly key: EngagementPhaseKey;
  readonly label: string;
  /** Funnel position, used to order the summary and phase filter left→right. */
  readonly order: number;
}

/** The active sourcing funnel in order; CANCELLED sits outside it (order last). */
export const ENGAGEMENT_PHASES: readonly EngagementPhaseMeta[] = [
  { key: "TO_SOURCE", label: "To source", order: 0 },
  { key: "IN_MARKET", label: "In market", order: 1 },
  { key: "SECURED", label: "Secured", order: 2 },
  { key: "IN_DELIVERY", label: "In delivery", order: 3 },
  { key: "DELIVERED", label: "Delivered", order: 4 },
  { key: "CANCELLED", label: "Cancelled", order: 5 },
];

/** Which funnel phase each raw engagement status belongs to. */
const PHASE_BY_STATUS: Record<ServiceEngagementStatus, EngagementPhaseKey> = {
  NEED_IDENTIFIED: "TO_SOURCE",
  BRIEF_READY: "TO_SOURCE",
  SOURCING: "IN_MARKET",
  QUOTES_RECEIVED: "IN_MARKET",
  RECOMMENDED: "IN_MARKET",
  AWARD_PENDING: "IN_MARKET",
  AWARDED: "SECURED",
  CONTRACTED: "SECURED",
  IN_DELIVERY: "IN_DELIVERY",
  DELIVERED: "DELIVERED",
  ACCEPTED: "DELIVERED",
  CLOSED: "DELIVERED",
  CANCELLED: "CANCELLED",
};

/** Collapses a raw engagement status to the planner-facing sourcing phase. */
export function engagementPhase(
  status: ServiceEngagementStatus,
): EngagementPhaseKey {
  return PHASE_BY_STATUS[status];
}

/** Returns the ordered phase metadata for a phase key (label + funnel order). */
export function engagementPhaseMeta(
  key: EngagementPhaseKey,
): EngagementPhaseMeta {
  return (
    ENGAGEMENT_PHASES.find((phase) => phase.key === key) ?? ENGAGEMENT_PHASES[0]
  );
}

/** RFP lifecycle described in the planner's procurement language. */
export const RFP_STATUS_LABELS: Record<string, string> = {
  DRAFT: "RFP being prepared",
  ISSUED: "Open — invite suppliers",
  RESPONSES_RECEIVED: "Proposals received",
  EVALUATION: "Proposals under evaluation",
  RECOMMENDED: "Awaiting Lead Planner award approval",
  AWARDED: "Vendor awarded",
  CLOSED: "Procurement complete",
  CANCELLED: "RFP cancelled",
};

/** Vendor shortlist states expressed as the sourcing action they invite. */
export const RFP_CANDIDATE_STATUS_LABELS: Record<string, string> = {
  SHORTLISTED: "Shortlisted — not invited",
  INVITED: "Quote request sent — awaiting response",
  DELIVERY_FAILED: "Email delivery unconfirmed — retry invitation",
  REVOKED: "Invitation revoked",
  RESPONDED: "Proposal received",
  DECLINED: "Declined to participate",
};

/** Proposal states expressed as evaluation outcomes. */
export const RFP_PROPOSAL_STATUS_LABELS: Record<string, string> = {
  RECEIVED: "Ready for evaluation",
  UNDER_REVIEW: "Under review",
  RECOMMENDED: "Recommended",
  AWARDED: "Vendor selected",
  REJECTED: "Not selected",
};

/**
 * The five procurement stages the Vendors worklist and summary reason about,
 * collapsed from the RFP lifecycle. A service need has no RFP at all until the
 * planner prepares one, so "to prepare" is the natural starting stage; the rest
 * track one RFP from draft through the awarded decision. This mirrors how
 * `engagementPhase` collapses the sourcing lifecycle for the Services register.
 */
export type ProcurementStageKey =
  | "TO_PREPARE"
  | "DRAFTING"
  | "IN_MARKET"
  | "EVALUATING"
  | "AWARDED";

interface ProcurementStageMeta {
  readonly key: ProcurementStageKey;
  readonly label: string;
  /** Funnel order, used to sort the summary and worklist filter left→right. */
  readonly order: number;
}

/** The procurement funnel in order. */
export const PROCUREMENT_STAGES: readonly ProcurementStageMeta[] = [
  { key: "TO_PREPARE", label: "To prepare", order: 0 },
  { key: "DRAFTING", label: "Preparing RFP", order: 1 },
  { key: "IN_MARKET", label: "In market", order: 2 },
  { key: "EVALUATING", label: "Evaluating", order: 3 },
  { key: "AWARDED", label: "Awarded", order: 4 },
];

/** Collapses an RFP status (or its absence) into a worklist procurement stage. */
export function procurementStage(
  rfpStatus: string | null | undefined,
): ProcurementStageKey {
  switch (rfpStatus) {
    case "DRAFT":
      return "DRAFTING";
    case "ISSUED":
      return "IN_MARKET";
    case "RESPONSES_RECEIVED":
    case "EVALUATION":
    case "RECOMMENDED":
      return "EVALUATING";
    case "AWARDED":
    case "CLOSED":
      return "AWARDED";
    default:
      // No RFP yet, or a cancelled one the planner can re-prepare.
      return "TO_PREPARE";
  }
}

/** Returns the ordered stage metadata for a stage key (label + funnel order). */
export function procurementStageMeta(
  key: ProcurementStageKey,
): ProcurementStageMeta {
  return (
    PROCUREMENT_STAGES.find((stage) => stage.key === key) ??
    PROCUREMENT_STAGES[0]
  );
}

/** Labels deliverable states as review outcomes instead of system constants. */
export const DELIVERABLE_STATUS_LABELS: Record<
  PackageDeliverableStatus,
  string
> = {
  DEFINED: "Not started",
  IN_PROGRESS: "Being prepared",
  SUBMITTED: "Ready for review",
  CHANGES_REQUIRED: "Changes requested",
  ACCEPTED: "Approved",
  WAIVED: "No longer required",
};

/**
 * Plain-language names for where a deliverable sits on the event timeline. The
 * same three windows a package uses, but chosen per-deliverable — a service
 * reads as "hybrid" when its outputs span more than one of these.
 */
export const DELIVERABLE_TIMING_LABELS: Record<PackageScheduleWindow, string> =
  {
    PRE_EVENT: "Before the event",
    HYBRID: "Before the event and on event day",
    EVENT_DAY: "On event day",
    POST_EVENT: "After the event",
  };

/**
 * Explains how an accepted output came to be accepted. DEEMED means the
 * automatic sweep signed it off after its review window elapsed untouched;
 * EXPLICIT means a person accepted it.
 */
export const DELIVERABLE_ACCEPTANCE_METHOD_LABELS: Record<
  DeliverableAcceptanceMethod,
  string
> = {
  EXPLICIT: "Accepted by a person",
  DEEMED: "Auto-accepted",
};

/** Returns a safe human-readable fallback for values added by a future backend release. */
export function plannerLabel(
  labels: Readonly<Record<string, string>>,
  value: string,
): string {
  return labels[value] ?? "Status unavailable";
}
