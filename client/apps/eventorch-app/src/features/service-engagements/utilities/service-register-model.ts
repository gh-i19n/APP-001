import type {
  DeliveryPackage,
  ServiceEngagement,
} from "@eventorch/api/contracts/coordination-commercial";
import type { ProcurementRfp } from "@eventorch/api/contracts/procurement";
import { formatViewerCalendarDate } from "@eventorch/ui/lib/utils/date-time";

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
  | "ACCEPTED"
  | "CANCELLED"
  | "ARCHIVED"
  | "UNAVAILABLE";
export const REGISTER_PHASE_LABELS: Record<ServiceRegisterPhase, string> = {
  NEEDS_SETUP: "Needs setup",
  TO_SOURCE: "To source",
  IN_MARKET: "Sourcing",
  AWAITING_APPROVAL: "Awaiting approval",
  NEEDS_REVISION: "Needs revision",
  NEEDS_AGREEMENT: "Agreement needed",
  SECURED: "Ready for delivery",
  IN_DELIVERY: "In delivery",
  DELIVERED: "Awaiting acceptance",
  ACCEPTED: "Accepted",
  CANCELLED: "Cancelled",
  ARCHIVED: "Archived",
  UNAVAILABLE: "Sourcing status unavailable",
};
export const PHASE_BADGE_VARIANT: Record<
  ServiceRegisterPhase,
  "warning" | "primary" | "danger" | "success" | "secondary"
> = {
  NEEDS_SETUP: "warning",
  TO_SOURCE: "warning",
  IN_MARKET: "primary",
  AWAITING_APPROVAL: "warning",
  NEEDS_REVISION: "danger",
  NEEDS_AGREEMENT: "warning",
  SECURED: "primary",
  IN_DELIVERY: "primary",
  DELIVERED: "warning",
  ACCEPTED: "success",
  CANCELLED: "secondary",
  ARCHIVED: "secondary",
  UNAVAILABLE: "secondary",
};
export interface ServiceNeed {
  readonly engagement: ServiceEngagement;
  readonly deliveryPackage: DeliveryPackage;
  readonly rfp: ProcurementRfp | null;
  readonly sourcingUnavailable?: boolean;
}
export function formatMoney(
  amount: number | null | undefined,
  currency: string,
): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount ?? 0);
}
export function formatDate(iso: string | null): string | null {
  return formatViewerCalendarDate(iso, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
export function serviceNeedsEstimate(need: ServiceNeed): boolean {
  const amount = need.engagement.estimatedAmount;
  const allowsNoCost = ["SPONSORED", "IN_KIND", "INTERNAL_RESOURCE"].includes(
    need.deliveryPackage.budgetTreatment,
  );
  return amount === null || (amount <= 0 && !allowsNoCost);
}
/** Execution and archived facts take precedence over setup and procurement retrieval. */
export function getRegisterPhase(need: ServiceNeed): ServiceRegisterPhase {
  const { engagement: service, deliveryPackage: pkg, rfp } = need;
  if (service.lifecycleStatus === "CANCELLED") return "CANCELLED";
  if (
    ["CANCELLED", "CLOSED"].includes(pkg.lifecycleStatus) ||
    service.lifecycleStatus === "CLOSED"
  )
    return "ARCHIVED";
  if (service.lifecycleStatus === "ACCEPTED") return "ACCEPTED";
  if (service.lifecycleStatus === "DELIVERED") return "DELIVERED";
  if (service.lifecycleStatus === "IN_DELIVERY") return "IN_DELIVERY";
  if (service.lifecycleStatus === "CONTRACTED") return "SECURED";
  if (service.sourcingRoute === "DIRECT_BOOKING") {
    if (service.directBookingStatus === "PENDING_APPROVAL")
      return "AWAITING_APPROVAL";
    if (service.directBookingStatus === "REJECTED") return "NEEDS_REVISION";
    if (service.directBookingStatus === "APPROVED") return "NEEDS_AGREEMENT";
  }
  if (service.lifecycleStatus === "AWARDED") return "NEEDS_AGREEMENT";
  if (service.sourcingRoute === "RFP" && need.sourcingUnavailable)
    return "UNAVAILABLE";
  if (rfp?.status === "EVALUATION" && rfp.recommendationReturnReason)
    return "NEEDS_REVISION";
  if (
    rfp?.status === "RECOMMENDED" ||
    service.lifecycleStatus === "AWARD_PENDING"
  )
    return "AWAITING_APPROVAL";
  if (rfp?.status === "AWARDED") return "NEEDS_AGREEMENT";
  if (
    rfp &&
    ["ISSUED", "RESPONSES_RECEIVED", "EVALUATION"].includes(rfp.status)
  )
    return "IN_MARKET";
  if (
    serviceNeedsEstimate(need) ||
    !service.coordinatorPackageMemberId ||
    !service.targetDeliveryDate ||
    !service.brief.trim() ||
    service.sourcingRoute === "UNDECIDED"
  )
    return "NEEDS_SETUP";
  return "TO_SOURCE";
}
export function isServiceHistory(need: ServiceNeed): boolean {
  return ["ACCEPTED", "CANCELLED", "ARCHIVED"].includes(getRegisterPhase(need));
}
export function getRegisterStatusLabel(need: ServiceNeed): string {
  const phase = getRegisterPhase(need);
  if (phase === "NEEDS_SETUP") {
    if (serviceNeedsEstimate(need)) return "Estimate needed";
    if (!need.engagement.coordinatorPackageMemberId)
      return "Coordinator needed";
    if (!need.engagement.targetDeliveryDate) return "Ready-by date needed";
    return need.engagement.sourcingRoute === "UNDECIDED"
      ? "Choose sourcing route"
      : "Complete service brief";
  }
  if (phase === "IN_MARKET") {
    if (need.rfp?.status === "ISSUED") {
      if (need.rfp.responseDeadlineMissed) return "Response deadline passed";
      const candidates = need.rfp.candidates;
      if (candidates.some((item) => item.status === "DELIVERY_FAILED"))
        return "Invitation needs attention";
      if (candidates.some((item) => item.status === "SHORTLISTED"))
        return "Suppliers to invite";
      return candidates.some((item) => item.status === "INVITED")
        ? "Waiting for supplier quotes"
        : "No supplier responses";
    }
    return "Review supplier proposals";
  }
  if (phase === "TO_SOURCE") {
    if (need.rfp?.status === "DRAFT") return "Supplier request in preparation";
    if (need.rfp?.status === "CANCELLED" || need.rfp?.status === "CLOSED")
      return "Supplier request closed";
    return need.engagement.sourcingRoute === "DIRECT_BOOKING"
      ? "Booking offer needed"
      : need.engagement.sourcingRoute === "OTHER_ARRANGEMENT"
        ? "Arrangement route unavailable"
        : "Supplier request needed";
  }
  return REGISTER_PHASE_LABELS[phase];
}
export interface ServiceActionContext {
  readonly canSource: boolean;
  readonly canApprove: boolean;
  readonly canAccept: boolean;
  readonly canEditDefinition: boolean;
}
/** The same action/phase projection powers the collection and the detail heading. */
export function getServiceAction(
  need: ServiceNeed,
  access: ServiceActionContext,
): { label: string; needsAction: boolean; packageSetup: boolean } {
  const phase = getRegisterPhase(need);
  const packageSetup =
    phase === "NEEDS_SETUP" &&
    (serviceNeedsEstimate(need) ||
      !need.engagement.coordinatorPackageMemberId ||
      !need.engagement.targetDeliveryDate ||
      !need.engagement.brief.trim());
  const label =
    phase === "NEEDS_SETUP"
      ? packageSetup
        ? "Review package setup"
        : "Choose sourcing route"
      : phase === "AWAITING_APPROVAL"
        ? access.canApprove
          ? "Review approval"
          : "View approval status"
        : phase === "NEEDS_AGREEMENT"
          ? "Record agreement"
          : phase === "NEEDS_REVISION"
            ? need.engagement.sourcingRoute === "RFP"
              ? "Revise recommendation"
              : "Revise booking"
            : phase === "SECURED"
              ? "Start delivery"
              : phase === "IN_DELIVERY"
                ? "Review delivery"
                : phase === "DELIVERED"
                  ? "Review completion"
                  : phase === "TO_SOURCE"
                    ? need.rfp?.status === "DRAFT"
                      ? "Continue request"
                      : need.engagement.sourcingRoute === "DIRECT_BOOKING"
                        ? "Prepare booking offer"
                        : "Prepare supplier request"
                    : phase === "IN_MARKET"
                      ? need.rfp?.status === "ISSUED"
                        ? "Review invitations"
                        : "Review proposals"
                      : isServiceHistory(need)
                        ? "View history"
                        : "View service";
  const waitingForQuotes =
    phase === "IN_MARKET" &&
    need.rfp?.status === "ISSUED" &&
    need.rfp.candidates.some((item) => item.status === "INVITED") &&
    !need.rfp.candidates.some((item) =>
      ["SHORTLISTED", "DELIVERY_FAILED"].includes(item.status),
    ) &&
    !need.rfp.responseDeadlineMissed;
  const unsupported =
    need.engagement.sourcingRoute === "OTHER_ARRANGEMENT" ||
    (phase === "TO_SOURCE" &&
      need.rfp &&
      ["CANCELLED", "CLOSED"].includes(need.rfp.status));
  const needsAction =
    !isServiceHistory(need) &&
    phase !== "UNAVAILABLE" &&
    !waitingForQuotes &&
    !unsupported &&
    (phase === "AWAITING_APPROVAL"
      ? access.canApprove
      : phase === "DELIVERED"
        ? access.canAccept
        : packageSetup
          ? access.canEditDefinition
          : access.canSource);
  return {
    label: needsAction
      ? label
      : phase === "AWAITING_APPROVAL"
        ? "View approval status"
        : isServiceHistory(need)
          ? "View history"
          : "View service",
    needsAction,
    packageSetup,
  };
}
export function getCoordinatorLabel(
  need: ServiceNeed,
  teamById: ReadonlyMap<string, string>,
  teamLoading: boolean,
  teamError: boolean,
): string {
  const packageMemberId = need.engagement.coordinatorPackageMemberId;
  if (!packageMemberId) return "Not assigned";
  const packageMember = need.deliveryPackage.packageTeam.find(
    (member) => member.id === packageMemberId,
  );
  if (packageMember) {
    const name = teamById.get(packageMember.teamMemberId);
    if (name) return name;
  }
  if (teamLoading) return "Loading assignment";
  return teamError ? "Name unavailable" : "Assigned";
}
