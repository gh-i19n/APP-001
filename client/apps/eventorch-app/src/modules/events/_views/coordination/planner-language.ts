import type {
  DeliveryPackageStatus,
  DeliveryStrategy,
  PackageBudgetTreatment,
  PackageDependencyStatus,
  PackageHealth,
  PackageScheduleWindow,
  ServiceEngagementStatus,
} from "../../types/coordination-commercial";

/** Gives planners plain-language descriptions for each way a package can be delivered. */
export const DELIVERY_STRATEGY_LABELS: Record<DeliveryStrategy, string> = {
  UNDECIDED: "Delivery approach not chosen",
  INTERNAL: "Handled by the planning team",
  EXTERNAL: "Delivered by an external provider",
  HYBRID: "Shared by the team and an external provider",
  CLIENT_DIRECT: "Arranged directly by the client",
  SPONSORED: "Provided by a sponsor",
  IN_KIND: "Provided as a non-cash contribution",
};

/** Explains who will cover a package's cost without exposing accounting constants. */
export const BUDGET_TREATMENT_LABELS: Record<PackageBudgetTreatment, string> = {
  TO_BE_ESTIMATED: "Cost still needs estimating",
  CONTROLLED_BUDGET: "Paid from the event budget",
  CLIENT_DIRECT: "Paid directly by the client",
  SPONSORED: "Covered by a sponsor",
  IN_KIND: "Provided without cash payment",
  INTERNAL_RESOURCE: "Covered by internal resources",
};

/** Describes package progress as actions and outcomes a planner can recognise. */
export const PACKAGE_STATUS_LABELS: Record<DeliveryPackageStatus, string> = {
  DRAFT: "Still being prepared",
  PLANNED: "Plan details in progress",
  READY: "Ready to begin",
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
  BLOCKED: "Cannot proceed",
};

/** Places Coordination packages on the practical event-time timeline. */
export const PACKAGE_SCHEDULE_WINDOW_LABELS: Record<
  PackageScheduleWindow,
  string
> = {
  PRE_EVENT: "Before event",
  EVENT_DAY: "Event day",
  POST_EVENT: "After event",
};

/** Explains graph-edge status without exposing enum naming to planners. */
export const PACKAGE_DEPENDENCY_STATUS_LABELS: Record<
  PackageDependencyStatus,
  string
> = {
  ACTIVE: "Active blocker",
  SATISFIED: "Satisfied",
  WAIVED: "Waived",
};

/** Describes each provider step in the language of sourcing and delivery. */
export const ENGAGEMENT_STATUS_LABELS: Record<
  ServiceEngagementStatus,
  string
> = {
  NEED_IDENTIFIED: "Service need identified",
  BRIEF_READY: "Ready to prepare the RFP",
  SOURCING: "RFP in market",
  QUOTES_RECEIVED: "Proposals received",
  RECOMMENDED: "Preferred vendor recommended",
  AWARD_PENDING: "Waiting for award approval",
  AWARDED: "Vendor selected",
  CONTRACTED: "Contract confirmed",
  IN_DELIVERY: "Provider work underway",
  DELIVERED: "Provider work completed",
  ACCEPTED: "Provider work approved",
  CLOSED: "Engagement closed",
  CANCELLED: "Engagement cancelled",
};

/** Labels deliverable states as review outcomes instead of system constants. */
export const DELIVERABLE_STATUS_LABELS: Record<string, string> = {
  DEFINED: "Output defined",
  IN_PROGRESS: "Being prepared",
  SUBMITTED: "Ready for review",
  ACCEPTED: "Approved",
  REJECTED: "Changes requested",
  WAIVED: "No longer required",
};

/** Returns a safe human-readable fallback for values added by a future backend release. */
export function plannerLabel(
  labels: Readonly<Record<string, string>>,
  value: string,
): string {
  return labels[value] ?? "Status unavailable";
}
