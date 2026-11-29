"use client";

import { useCoordinationCommercialWorkspace } from "@/features/delivery-packages/hooks/use-planning";
import {
  eventCoverageLabel,
  packageReadinessDateLimit,
} from "@/features/delivery-packages/utilities/package-schedule-phase";
import {
  packageExecutionOwners,
  packageServiceCoordinators,
} from "@/features/delivery-packages/utilities/package-team-options";
import {
  DELIVERABLE_STATUS_LABELS,
  ENGAGEMENT_STATUS_LABELS,
} from "@/features/delivery-packages/utilities/planner-language";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import {
  useEventAuthorization,
  useEventTeamMembers,
} from "@/features/event-workspace/hooks/use-planner-event";
import { CreateRfpDialog } from "@/features/procurement/components/rfp-builder/create-rfp-dialog";
import { ExtendRfpDeadlineDialog } from "@/features/procurement/components/rfp-builder/extend-rfp-deadline-dialog";
import { RecordRfpProposalDialog } from "@/features/procurement/components/rfp-builder/record-rfp-proposal-dialog";
import { RfpWorkingPanel } from "@/features/procurement/components/rfp-builder/rfp-working-panel";
import { ShortlistRfpVendorDialog } from "@/features/procurement/components/rfp-builder/shortlist-rfp-vendor-dialog";
import {
  useAwardRfpProposalMutation,
  useConfirmDirectBookingMutation,
  useCreateProcurementRfpMutation,
  useDecideDirectBookingMutation,
  useExtendProcurementRfpDeadlineMutation,
  useInviteRfpCandidateMutation,
  useIssueProcurementRfpMutation,
  useProcurementWorkspace,
  useRecommendRfpProposalMutation,
  useReturnRfpRecommendationMutation,
  useRecordRfpProposalMutation,
  useRemoveShortlistedRfpVendorMutation,
  useRevokeRfpCandidateInvitationMutation,
  useShortlistRfpVendorMutation,
  useSubmitDirectBookingMutation,
  useUpdateProcurementRfpMutation,
} from "@/features/procurement/hooks/use-planning";
import { EditProviderServiceDialog } from "@/features/service-engagements/components/edit-provider-service-dialog";
import {
  useAcceptPackageServiceCompletionMutation,
  useChoosePackageEngagementRouteMutation,
  useConfirmPackageEngagementArrangementMutation,
  useTransitionPackageEngagementMutation,
} from "@/features/service-engagements/hooks/use-planning";
import { feedback } from "@/infrastructure/services/feedback";
import { useSession } from "@/infrastructure/session/index";
import {
  canPackage,
  canSourceService,
} from "@eventorch/api/access/event-authorization";
import type {
  CommercialLedgerEntry,
  DeliveryPackage,
  ServiceEngagement,
  ServiceSourcingRoute,
} from "@eventorch/api/contracts/coordination-commercial";
import type {
  RfpCandidate,
  RfpProposal,
} from "@eventorch/api/contracts/procurement";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { cn } from "@eventorch/ui/lib/utils";
import {
  formatViewerDate,
  formatViewerDateTime,
} from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  ContentPanel,
  ContentPanelAction,
  ContentPanelBody,
  ContentPanelDescription,
  ContentPanelHeader,
  ContentPanelTitle,
} from "@eventorch/ui/components/content-panel";
import { FormControl, FormControlLabel } from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlGroup,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  getRegisterPhase,
  getRegisterStatusLabel,
  serviceNeedsEstimate,
} from "../utilities/service-register-model";
import { servicesRegisterHref } from "../utilities/service-register-navigation";
import {
  ServiceDecisionDialog,
  type ServiceDecision,
} from "./service-decision-dialog";
import { DirectBookingOfferDialog } from "./direct-booking-offer-dialog";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { useMemo, useState } from "react";

/** Formats a commercial figure with the given currency, no decimals. */
function formatMoney(
  amount: number | null | undefined,
  currency: string,
): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount ?? 0);
}

/** Formats a calendar date without shifting it, or an instant for this viewer. */
function formatDate(
  iso: string | null,
  viewerTime: ReturnType<typeof useViewerDateTimeContext>,
): string | null {
  return formatViewerDate(
    iso,
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    },
    viewerTime,
  );
}

/** Formats an audit timestamp in the viewer's local time. */
function formatActivityTimestamp(
  iso: string | null,
  viewerTime: ReturnType<typeof useViewerDateTimeContext>,
): string | null {
  return formatViewerDateTime(
    iso,
    {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    },
    viewerTime,
  );
}

const COMMERCIAL_ENTRY_LABELS: Readonly<Record<string, string>> = {
  SUPPLIER_QUOTE: "Vendor quote",
  COMMITMENT: "Commitment",
  INVOICE: "Invoice",
  PAYMENT: "Payment",
  CREDIT: "Credit",
};

const COMMERCIAL_STATUS_LABELS: Readonly<Record<string, string>> = {
  DRAFT: "Draft",
  PENDING_APPROVAL: "Awaiting approval",
  APPROVED: "Approved",
  POSTED: "Posted",
  REVERSED: "Reversed",
};

const PRE_AWARD_ENGAGEMENT_STATUSES: readonly string[] = [
  "NEED_IDENTIFIED",
  "BRIEF_READY",
  "SOURCING",
  "QUOTES_RECEIVED",
  "RECOMMENDED",
  "AWARD_PENDING",
] as const;

const AGREEMENT_CONFIRMED_STATUSES: readonly string[] = [
  "CONTRACTED",
  "IN_DELIVERY",
  "DELIVERED",
  "ACCEPTED",
  "CLOSED",
] as const;

const DELIVERY_STARTED_STATUSES: readonly string[] = [
  "IN_DELIVERY",
  "DELIVERED",
  "ACCEPTED",
  "CLOSED",
] as const;

const DELIVERY_COMPLETE_STATUSES: readonly string[] = [
  "DELIVERED",
  "ACCEPTED",
  "CLOSED",
];

const ACCEPTED_STATUSES: readonly string[] = ["ACCEPTED", "CLOSED"];

function sourcingRouteLabel(route: ServiceSourcingRoute): string {
  switch (route) {
    case "RFP":
      return "Supplier quotes";
    case "DIRECT_BOOKING":
      return "Direct booking";
    case "OTHER_ARRANGEMENT":
      return "Other arrangement";
    default:
      return "Not chosen";
  }
}

function commercialEntryLabel(entry: CommercialLedgerEntry): string {
  return COMMERCIAL_ENTRY_LABELS[entry.entryType] ?? entry.entryType;
}

type CommercialBadgeVariant = "danger" | "secondary" | "success" | "warning";

interface CommercialEntryStatus {
  readonly label: string;
  readonly variant: CommercialBadgeVariant;
}

function commercialEntryStatus(
  entry: CommercialLedgerEntry,
  proposalStatus: RfpProposal["status"] | undefined,
  superseded: boolean,
): CommercialEntryStatus {
  if (entry.entryType === "SUPPLIER_QUOTE") {
    if (superseded) return { label: "Superseded", variant: "secondary" };
    if (proposalStatus === "AWARDED") {
      return { label: "Awarded", variant: "success" };
    }
    if (proposalStatus === "RECOMMENDED") {
      return { label: "Recommended", variant: "warning" };
    }
    if (proposalStatus === "UNDER_REVIEW") {
      return { label: "Under review", variant: "warning" };
    }
    if (proposalStatus === "REJECTED") {
      return { label: "Not selected", variant: "danger" };
    }
    if (proposalStatus === "RECEIVED") {
      return { label: "Received", variant: "secondary" };
    }
    return { label: "Quote recorded", variant: "secondary" };
  }

  if (entry.entryType === "COMMITMENT") {
    const isRfpAward = entry.reference?.startsWith("RFP-AWARD:") ?? false;
    if (entry.status === "APPROVED") {
      return {
        label: isRfpAward ? "Award approved" : "Commitment approved",
        variant: "success",
      };
    }
    if (entry.status === "PENDING_APPROVAL") {
      return {
        label: isRfpAward
          ? "Award awaiting approval"
          : "Commitment awaiting approval",
        variant: "warning",
      };
    }
    if (entry.status === "POSTED") {
      return {
        label: isRfpAward ? "Award posted" : "Commitment posted",
        variant: "success",
      };
    }
  }

  const label =
    COMMERCIAL_STATUS_LABELS[entry.status] ??
    entry.status.replaceAll("_", " ").toLowerCase();
  const variant: CommercialBadgeVariant =
    entry.status === "APPROVED" || entry.status === "POSTED"
      ? "success"
      : entry.status === "PENDING_APPROVAL"
        ? "warning"
        : entry.status === "REVERSED"
          ? "danger"
          : "secondary";
  return { label, variant };
}

function proposalIdFromCommercialReference(
  reference: string | null,
): string | null {
  return reference?.match(/^RFP-(?:PROPOSAL|AWARD):(.+)$/)?.[1] ?? null;
}

interface CommercialProposalDetails {
  readonly proposal: RfpProposal;
  readonly supplierName?: string;
  readonly respondedAt: string | null;
  readonly awardApprovedAt: string | null;
}

function commercialActivityAt(
  entry: CommercialLedgerEntry,
  proposalDetailsById: ReadonlyMap<string, CommercialProposalDetails>,
): string | null {
  const proposalId = proposalIdFromCommercialReference(entry.reference);
  const proposalDetails = proposalId
    ? proposalDetailsById.get(proposalId)
    : undefined;

  if (entry.entryType === "SUPPLIER_QUOTE" && proposalDetails?.respondedAt) {
    return proposalDetails.respondedAt;
  }
  if (
    entry.entryType === "COMMITMENT" &&
    entry.reference?.startsWith("RFP-AWARD:") &&
    proposalDetails?.awardApprovedAt
  ) {
    return proposalDetails.awardApprovedAt;
  }
  return entry.createdAt;
}

function commercialActivityLabel(
  entry: CommercialLedgerEntry,
  proposalDetails: CommercialProposalDetails | undefined,
): string {
  if (entry.entryType === "SUPPLIER_QUOTE" && proposalDetails?.respondedAt) {
    return "Received";
  }
  if (
    entry.entryType === "COMMITMENT" &&
    entry.reference?.startsWith("RFP-AWARD:") &&
    proposalDetails?.awardApprovedAt
  ) {
    return "Award approved";
  }
  return "Recorded";
}

function quoteRelationshipText(
  entry: CommercialLedgerEntry,
  supplierName: string | undefined,
  proposalStatus: RfpProposal["status"] | undefined,
  supersedingEntry: CommercialLedgerEntry | undefined,
  supersedingSupplierName: string | undefined,
  awarded: boolean,
): string | null {
  if (entry.entryType === "SUPPLIER_QUOTE") {
    if (supersedingEntry) {
      const nextSupplier = supersedingSupplierName
        ? `${supersedingSupplierName}'s`
        : "a later";
      return `Replaced by ${nextSupplier} quote for ${formatMoney(
        supersedingEntry.amount,
        supersedingEntry.currency,
      )}.`;
    }
    if (awarded) {
      return "Selected for award; the related commitment is shown as its own record.";
    }
    if (proposalStatus === "RECOMMENDED") {
      return "Recommended for award; Lead Planner approval is still pending.";
    }
    if (proposalStatus === "UNDER_REVIEW") return "Proposal is under review.";
    if (proposalStatus === "RECEIVED")
      return "Proposal received; not yet reviewed.";
    if (proposalStatus === "REJECTED") return "This proposal was not selected.";
    return supplierName ? `Quote submitted by ${supplierName}.` : null;
  }

  if (
    entry.entryType === "COMMITMENT" &&
    entry.reference?.startsWith("RFP-AWARD:")
  ) {
    return supplierName
      ? `Formal award commitment for ${supplierName}'s selected quote.`
      : "Formal commitment for the awarded supplier quote.";
  }

  return null;
}

function displayCommercialReference(reference: string | null): string {
  if (!reference) return "No reference";
  return reference.replace(
    /:([\da-f]{8})-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i,
    ":$1…",
  );
}

/**
 * The Service Workspace — one external service's whole life on one page, on the
 * same restrained shell the other Coordination pages use: a compact service
 * summary, the chosen sourcing route, delivery actions, and commercial history.
 */
export function ServiceWorkspaceView() {
  const viewerTime = useViewerDateTimeContext();
  const params = useParams<{
    readonly eventId?: string;
    readonly serviceId?: string;
  }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const serviceId =
    typeof params.serviceId === "string" ? params.serviceId : undefined;

  const registerContext = useSearchParams().get("register");
  const [decision, setDecision] = useState<ServiceDecision | null>(null);
  const commercial = useCoordinationCommercialWorkspace(eventId);
  const procurement = useProcurementWorkspace(eventId);
  const authorization = useEventAuthorization(eventId);
  const actor =
    authorization.data && !authorization.isError
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
        }
      : null;
  const createRfp = useCreateProcurementRfpMutation(eventId);
  const updateRfp = useUpdateProcurementRfpMutation(eventId);
  const extendDeadline = useExtendProcurementRfpDeadlineMutation(eventId);
  const shortlistVendor = useShortlistRfpVendorMutation(eventId);
  const removeShortlistedVendor =
    useRemoveShortlistedRfpVendorMutation(eventId);
  const issueRfp = useIssueProcurementRfpMutation(eventId);
  const inviteRfpCandidate = useInviteRfpCandidateMutation(eventId);
  const revokeRfpCandidateInvitation =
    useRevokeRfpCandidateInvitationMutation(eventId);
  const recordProposal = useRecordRfpProposalMutation(eventId);
  const recommendProposal = useRecommendRfpProposalMutation(eventId);
  const awardProposal = useAwardRfpProposalMutation(eventId);
  const returnRecommendation = useReturnRfpRecommendationMutation(eventId);
  const transitionEngagement = useTransitionPackageEngagementMutation(eventId);
  const chooseRoute = useChoosePackageEngagementRouteMutation(eventId);
  const confirmArrangement =
    useConfirmPackageEngagementArrangementMutation(eventId);
  const submitDirectBooking = useSubmitDirectBookingMutation(eventId);
  const decideDirectBooking = useDecideDirectBookingMutation(eventId);
  const confirmDirectBooking = useConfirmDirectBookingMutation(eventId);
  const acceptServiceCompletion =
    useAcceptPackageServiceCompletionMutation(eventId);
  const team = useEventTeamMembers(eventId ?? "");
  const { data: session } = useSession();

  const [createRfpOpen, setCreateRfpOpen] = useState(false);
  const [extendDeadlineOpen, setExtendDeadlineOpen] = useState(false);
  const [shortlistOpen, setShortlistOpen] = useState(false);
  const [proposalCandidate, setProposalCandidate] =
    useState<RfpCandidate | null>(null);
  const [editServiceOpen, setEditServiceOpen] = useState(false);
  const [sourcingRecordOpen, setSourcingRecordOpen] = useState(false);
  const [completionAcceptanceOpen, setCompletionAcceptanceOpen] =
    useState(false);
  const [completionNote, setCompletionNote] = useState("");
  const [routeChoice, setRouteChoice] = useState<ServiceSourcingRoute | "">("");
  const [arrangementOpen, setArrangementOpen] = useState(false);
  const [arrangementReference, setArrangementReference] = useState("");
  const [bookingOfferOpen, setBookingOfferOpen] = useState(false);
  const [bookingAgreement, setBookingAgreement] = useState<File | null>(null);

  const currency =
    commercial.data?.budget?.currency ??
    commercial.data?.guardrail?.currency ??
    "GBP";

  // Resolve the engagement and its owning package from the id in the URL. We
  // scan every package (not just active ones) so a link to a since-cancelled
  // service still resolves to a real record rather than a false "not found".
  const resolved = useMemo<{
    readonly deliveryPackage: DeliveryPackage;
    readonly engagement: ServiceEngagement;
  } | null>(() => {
    for (const deliveryPackage of commercial.data?.packages ?? []) {
      const engagement = deliveryPackage.serviceEngagements.find(
        (candidate) => candidate.id === serviceId,
      );
      if (engagement) return { deliveryPackage, engagement };
    }
    return null;
  }, [commercial.data?.packages, serviceId]);

  // The freshest RFP for this service, read straight from procurement data.
  const rfp =
    procurement.data?.rfps.find(
      (item) => item.serviceEngagementId === serviceId,
    ) ?? null;

  const proposalDetailsById = useMemo(() => {
    const details = new Map<string, CommercialProposalDetails>();
    const serviceRfps = (procurement.data?.rfps ?? []).filter(
      (item) => item.serviceEngagementId === serviceId,
    );

    for (const serviceRfp of serviceRfps) {
      const candidateDetailsById = new Map(
        serviceRfp.candidates.map((candidate) => [candidate.id, candidate]),
      );
      for (const proposal of serviceRfp.proposals) {
        const candidate = candidateDetailsById.get(proposal.candidateId);
        details.set(proposal.id, {
          proposal,
          supplierName: candidate?.providerName,
          respondedAt: candidate?.respondedAt ?? null,
          awardApprovedAt: serviceRfp.awardApprovedAt,
        });
      }
    }

    return details;
  }, [procurement.data?.rfps, serviceId]);

  const commercialTrail = useMemo(
    () =>
      (commercial.data?.ledgerEntries ?? [])
        .filter((entry) => entry.serviceEngagementId === serviceId)
        .sort((first, second) => {
          const firstActivityAt = Date.parse(
            commercialActivityAt(first, proposalDetailsById) ?? "",
          );
          const secondActivityAt = Date.parse(
            commercialActivityAt(second, proposalDetailsById) ?? "",
          );
          const firstTimestamp = Number.isNaN(firstActivityAt)
            ? Number.NEGATIVE_INFINITY
            : firstActivityAt;
          const secondTimestamp = Number.isNaN(secondActivityAt)
            ? Number.NEGATIVE_INFINITY
            : secondActivityAt;
          if (firstTimestamp === secondTimestamp) return 0;
          return firstTimestamp > secondTimestamp ? -1 : 1;
        }),
    [commercial.data?.ledgerEntries, proposalDetailsById, serviceId],
  );

  // Resolve package scoped service coordinators to their current team names.
  const serviceCoordinatorOptions = useMemo(
    () =>
      resolved
        ? packageServiceCoordinators(
            resolved.deliveryPackage.packageTeam,
            team.data ?? [],
          )
        : [],
    [resolved, team.data],
  );
  const outputOwnerOptions = useMemo(
    () =>
      resolved
        ? packageExecutionOwners(
            resolved.deliveryPackage.packageTeam,
            team.data ?? [],
          )
        : [],
    [resolved, team.data],
  );
  const packageMemberNameById = useMemo(
    () =>
      new Map(
        (resolved?.deliveryPackage.packageTeam ?? []).map((packageMember) => [
          packageMember.id,
          team.data?.find(
            (eventMember) => eventMember.id === packageMember.teamMemberId,
          )?.name ?? "Former package member",
        ]),
      ),
    [resolved?.deliveryPackage.packageTeam, team.data],
  );

  const currentTeamMemberId = team.isError
    ? null
    : (team.data?.find((member) => member.userId === session?.user.id)?.id ??
      null);
  const currentPackageMemberId =
    resolved?.deliveryPackage.packageTeam.find(
      (member) => member.teamMemberId === currentTeamMemberId,
    )?.id ?? null;
  const canManageSourcing = resolved
    ? canSourceService(
        actor,
        resolved.deliveryPackage,
        resolved.engagement,
        currentTeamMemberId,
      )
    : false;
  const canAcceptServiceCompletion = resolved
    ? canPackage(
        actor,
        resolved.deliveryPackage,
        currentTeamMemberId,
        "ACCEPT_PACKAGE_OUTPUT",
      )
    : false;

  const loading = commercial.isLoading;
  const isError = commercial.isError;

  /** Refetches both queries behind the page after a transient error. */
  const retry = () => {
    void commercial.refetch();
    void procurement.refetch();
  };

  const servicesHref = eventId
    ? servicesRegisterHref(eventId, registerContext)
    : "#";
  const masterPlanHref =
    eventId && resolved
      ? `/events/${eventId}/coordination/master-plan?packageId=${resolved.deliveryPackage.id}`
      : null;
  const packageWorkspaceHref =
    eventId && resolved
      ? `/events/${eventId}/coordination/packages/${resolved.deliveryPackage.id}?tab=outputs&serviceId=${serviceId}`
      : servicesHref;

  const engagement = resolved?.engagement ?? null;
  const deliveryPackage = resolved?.deliveryPackage ?? null;
  const eventStartDate = authorization.data?.startDate ?? null;
  const packageLatestResponseDate = packageReadinessDateLimit(
    deliveryPackage?.targetEndDate,
    eventStartDate,
  );
  const serviceLatestResponseDate = packageReadinessDateLimit(
    engagement?.targetDeliveryDate,
    eventStartDate,
  );
  const latestRfpResponseDate =
    packageLatestResponseDate && serviceLatestResponseDate
      ? packageLatestResponseDate < serviceLatestResponseDate
        ? packageLatestResponseDate
        : serviceLatestResponseDate
      : null;
  const earliestRfpResponseDate = deliveryPackage?.targetStartDate ?? null;
  const rfpResponseWindowIsSet = Boolean(
    earliestRfpResponseDate &&
    latestRfpResponseDate &&
    earliestRfpResponseDate <= latestRfpResponseDate,
  );
  const serviceDeliverables =
    deliveryPackage?.deliverables.filter(
      (deliverable) => deliverable.serviceEngagementId === serviceId,
    ) ?? [];
  const coordinatorName = engagement?.coordinatorPackageMemberId
    ? (packageMemberNameById.get(engagement.coordinatorPackageMemberId) ??
      "Former package member")
    : "Not assigned";
  const isCancelled = engagement?.lifecycleStatus === "CANCELLED";
  const isArchived =
    isCancelled ||
    engagement?.lifecycleStatus === "CLOSED" ||
    deliveryPackage?.lifecycleStatus === "CANCELLED" ||
    deliveryPackage?.lifecycleStatus === "CLOSED";
  const canWorkOnService =
    canManageSourcing &&
    !isArchived &&
    engagement?.lifecycleStatus !== "ACCEPTED";
  const canEditService =
    Boolean(
      deliveryPackage &&
      canPackage(
        actor,
        deliveryPackage,
        currentTeamMemberId,
        "MANAGE_ASSIGNED_DELIVERY",
      ),
    ) &&
    !isArchived &&
    engagement?.lifecycleStatus !== "ACCEPTED" &&
    ["DRAFT", "PLANNED"].includes(deliveryPackage?.lifecycleStatus ?? "");
  const canApproveAward = actor?.role === "LEAD_PLANNER" && !isArchived;
  const canApproveDirectBooking = canApproveAward;
  const registerNeed =
    engagement && deliveryPackage
      ? {
          engagement,
          deliveryPackage,
          rfp,
          sourcingUnavailable: procurement.isLoading || procurement.isError,
        }
      : null;
  const registerPhase = registerNeed ? getRegisterPhase(registerNeed) : null;
  const uncosted = registerNeed ? serviceNeedsEstimate(registerNeed) : false;
  const targetDate = engagement
    ? formatDate(engagement.targetDeliveryDate, viewerTime)
    : null;
  const sourcingComplete = Boolean(
    engagement &&
    ["CONTRACTED", "IN_DELIVERY", "DELIVERED", "ACCEPTED", "CLOSED"].includes(
      engagement.lifecycleStatus,
    ),
  );
  const awardedProposal = rfp?.proposals.find(
    (proposal) => proposal.status === "AWARDED",
  );
  const awardedSupplier = awardedProposal
    ? rfp?.candidates.find(
        (candidate) => candidate.id === awardedProposal.candidateId,
      )
    : rfp?.candidates.find(
        (candidate) => candidate.providerId === engagement?.providerId,
      );
  const awaitingArrangement =
    engagement &&
    [
      "NEED_IDENTIFIED",
      "BRIEF_READY",
      "SOURCING",
      "QUOTES_RECEIVED",
      "RECOMMENDED",
      "AWARD_PENDING",
    ].includes(engagement.lifecycleStatus);
  const directBookingStatus = engagement?.directBookingStatus ?? "NONE";
  const serviceStep = registerNeed ? getRegisterStatusLabel(registerNeed) : "";
  const routeChosen = Boolean(
    engagement && engagement.sourcingRoute !== "UNDECIDED",
  );
  const agreementConfirmed = Boolean(
    engagement &&
    AGREEMENT_CONFIRMED_STATUSES.includes(engagement.lifecycleStatus),
  );
  const deliveryStarted = Boolean(
    engagement &&
    DELIVERY_STARTED_STATUSES.includes(engagement.lifecycleStatus),
  );
  const deliveryComplete = Boolean(
    engagement &&
    DELIVERY_COMPLETE_STATUSES.includes(engagement.lifecycleStatus),
  );
  const completionAccepted = Boolean(
    engagement && ACCEPTED_STATUSES.includes(engagement.lifecycleStatus),
  );
  const serviceProgress = [
    {
      label: "Define need",
      complete:
        routeChosen &&
        !uncosted &&
        Boolean(
          engagement?.coordinatorPackageMemberId &&
          engagement?.targetDeliveryDate,
        ),
    },
    { label: "Secure supplier", complete: agreementConfirmed },
    { label: "Deliver service", complete: deliveryComplete },
    { label: "Accept completion", complete: completionAccepted },
  ] as const;
  const currentProgressIndex = serviceProgress.findIndex(
    (step) => !step.complete,
  );
  const currentTaskTitle = isCancelled
    ? "Service engagement cancelled"
    : isArchived
      ? "Package archived"
      : engagement?.lifecycleStatus === "CONTRACTED"
        ? "Start service delivery"
        : engagement?.lifecycleStatus === "IN_DELIVERY"
          ? "Complete the service handover"
          : engagement?.lifecycleStatus === "DELIVERED"
            ? "Confirm service completion"
            : engagement?.sourcingRoute === "UNDECIDED"
              ? "Choose how this service will be fulfilled"
              : engagement?.sourcingRoute === "RFP" && !rfp
                ? "Prepare the supplier quote request"
                : engagement?.sourcingRoute === "DIRECT_BOOKING" &&
                    awaitingArrangement
                  ? directBookingStatus === "PENDING_APPROVAL"
                    ? "Awaiting Lead Planner approval"
                    : directBookingStatus === "APPROVED"
                      ? "Record the approved booking agreement"
                      : "Submit a documented direct booking"
                  : engagement?.sourcingRoute !== "RFP" && awaitingArrangement
                    ? "Confirm the service arrangement"
                    : serviceStep;
  const isIssuedRfp =
    engagement?.sourcingRoute === "RFP" && rfp?.status === "ISSUED";
  const currentTaskHeading = completionAccepted
    ? "Service completion accepted"
    : registerPhase === "UNAVAILABLE"
      ? "Sourcing status unavailable"
      : registerPhase === "AWAITING_APPROVAL"
        ? "Review supplier approval"
        : registerPhase === "NEEDS_REVISION"
          ? engagement?.sourcingRoute === "RFP"
            ? "Revise the supplier recommendation"
            : "Revise the booking offer"
          : registerPhase === "NEEDS_AGREEMENT"
            ? "Record the supplier agreement"
            : isIssuedRfp
              ? "Review supplier invitations"
              : currentTaskTitle;
  const currentTaskDescription = isCancelled
    ? "This record remains available for reference. No further action can be taken."
    : isArchived
      ? "This service is read-only because its owning package is archived."
      : engagement?.lifecycleStatus === "CONTRACTED"
        ? "The supplier or arrangement is confirmed. Start delivery when work begins."
        : engagement?.lifecycleStatus === "IN_DELIVERY"
          ? serviceDeliverables.length > 0
            ? "Track the agreed handovers in package outputs and keep delivery evidence current."
            : "Use the completion check to record when the service has been delivered."
          : engagement?.lifecycleStatus === "DELIVERED"
            ? "Review the agreed outcome and record that the service has been accepted."
            : engagement?.sourcingRoute === "UNDECIDED"
              ? "Select one route before supplier or booking work begins."
              : engagement?.sourcingRoute === "RFP"
                ? rfp?.status === "DRAFT"
                  ? rfp.candidates.length === 0
                    ? "The quote request is in draft. Supplier invitations have not opened."
                    : "The quote request is ready for final review before invitations open."
                  : "Manage supplier responses, recommendation and Lead Planner approval."
                : engagement?.sourcingRoute === "DIRECT_BOOKING"
                  ? directBookingStatus === "PENDING_APPROVAL"
                    ? "The Lead Planner reviews the provider, amount and offer document before a commitment is made."
                    : directBookingStatus === "APPROVED"
                      ? "Attach the booking confirmation or signed agreement and its reference before delivery starts."
                      : "Name the provider, enter the proposed amount and attach the offer for Lead Planner approval."
                  : "Record the booking or signed agreement that commits this service.";

  const phaseDescription = completionAccepted
    ? "The service has been accepted. Its evidence, supplier decisions and financial history remain available for reference."
    : registerPhase === "AWAITING_APPROVAL"
      ? "The Lead Planner must review the proposed supplier commitment. Agreement confirmation follows approval."
      : registerPhase === "NEEDS_REVISION"
        ? "Review the Lead Planner’s reason, revise the internal submission and send it for approval again."
        : registerPhase === "NEEDS_AGREEMENT"
          ? "The supplier commitment is approved. Record the required agreement evidence before delivery starts."
          : registerPhase === "UNAVAILABLE"
            ? "Known service details remain readable. Reload supplier progress before continuing sourcing work."
            : currentTaskDescription;

  const startServiceDelivery = () => {
    if (!deliveryPackage || !engagement) return;
    transitionEngagement.mutate(
      {
        packageId: deliveryPackage.id,
        engagementId: engagement.id,
        status: "IN_DELIVERY",
      },
      {
        onSuccess: () => feedback.success("Service delivery started"),
        onError: (error) =>
          feedback.error(error, "Unable to start service delivery."),
      },
    );
  };

  const markServiceDelivered = () => {
    if (!deliveryPackage || !engagement) return;
    transitionEngagement.mutate(
      {
        packageId: deliveryPackage.id,
        engagementId: engagement.id,
        status: "DELIVERED",
      },
      {
        onSuccess: () => feedback.success("Service marked delivered"),
        onError: (error) =>
          feedback.error(error, "Unable to mark the service delivered."),
      },
    );
  };

  const reviewBookingDecision = (approved: boolean) => {
    if (!engagement || !deliveryPackage) return;
    setDecision({
      title: approved
        ? "Approve direct booking commitment"
        : "Return booking for revision",
      description: approved
        ? "Review the offer before approving the financial commitment. The agreement must still be recorded before delivery starts."
        : "Explain what the coordinator must revise before resubmitting this booking.",
      confirmLabel: approved ? "Approve commitment" : "Return for revision",
      successTitle: approved
        ? "Booking commitment approved"
        : "Booking returned for revision",
      successDescription: approved
        ? "The commitment is recorded and the coordinator has been notified. They can now record the booking agreement."
        : "The coordinator has been notified with your reason. They can revise and resubmit the offer.",
      requiresReason: !approved,
      facts: [
        {
          label: "Provider",
          value: engagement.directBookingProviderName ?? "Not recorded",
        },
        {
          label: "Proposed amount",
          value: formatMoney(engagement.directBookingAmount, currency),
        },
        {
          label: "Offer",
          value: engagement.directBookingOfferDocumentId ? (
            <Link
              className={cn("text-primary underline")}
              href={`/events/${eventId}/documents/${engagement.directBookingOfferDocumentId}`}
              target="_blank"
            >
              Open offer document
            </Link>
          ) : (
            "Not available"
          ),
        },
      ],
      execute: async (reason) => {
        try {
          await decideDirectBooking.mutateAsync({
            packageId: deliveryPackage.id,
            engagementId: engagement.id,
            approved,
            reason,
          });
        } catch (error) {
          feedback.error(error, "Unable to save the booking decision.");
          throw error;
        }
      },
    });
  };

  const reviewRfpAction = (
    kind: "ISSUE" | "RECOMMEND" | "AWARD",
    rfpId: string,
    proposalId?: string,
  ) => {
    if (!rfp || !engagement) return;
    const proposal = rfp.proposals.find((item) => item.id === proposalId);
    const supplier = rfp.candidates.find(
      (item) => item.id === proposal?.candidateId,
    );
    const isIssue = kind === "ISSUE";
    const isAward = kind === "AWARD";
    setDecision({
      title: isIssue
        ? "Open supplier invitations"
        : isAward
          ? "Approve supplier award"
          : "Send supplier recommendation for approval",
      description: isIssue
        ? "Confirm the scope and response deadline. Issuing protects this request’s scope; each supplier invitation is sent separately."
        : isAward
          ? "Approve the financial commitment for the recommended supplier. Agreement confirmation remains a separate step before delivery."
          : "Send your preferred supplier and quote to the Lead Planner for a financial decision. This records forecast evidence without awarding the service.",
      confirmLabel: isIssue
        ? "Open for invitations"
        : isAward
          ? "Approve supplier award"
          : "Send for approval",
      successTitle: isIssue
        ? "Supplier invitations opened"
        : isAward
          ? "Supplier award approved"
          : "Recommendation sent for approval",
      successDescription: isIssue
        ? "The request is issued. Review each supplier’s recipient and send their invitation; no emails were sent by issuing."
        : isAward
          ? "The commitment is recorded and the sourcing owners have been notified. Record the agreement before starting delivery."
          : "The Lead Planner has been notified. The service is now awaiting their decision.",
      factsColumns: isIssue ? 1 : 2,
      facts: [
        { label: "Service", value: engagement.name },
        ...(supplier
          ? [{ label: "Supplier", value: supplier.providerName }]
          : []),
        ...(proposal
          ? [
              {
                label: "Quote",
                value: formatMoney(proposal.proposedAmount, proposal.currency),
              },
            ]
          : [
              {
                label: "Suppliers shortlisted",
                value: String(rfp.candidates.length),
              },
            ]),
        ...(isIssue
          ? [
              { label: "Scope", value: rfp.scope },
              {
                label: "Response deadline",
                value:
                  formatDate(rfp.responseDeadline, viewerTime) ?? "Not set",
              },
            ]
          : []),
      ],
      ...(isAward && canWorkOnService
        ? {
            continueLabel: "Record agreement",
            onContinue: () => setArrangementOpen(true),
          }
        : {}),
      execute: async () => {
        try {
          if (kind === "ISSUE") await issueRfp.mutateAsync(rfpId);
          else if (kind === "AWARD" && proposalId)
            await awardProposal.mutateAsync({ rfpId, proposalId });
          else if (proposalId)
            await recommendProposal.mutateAsync({ rfpId, proposalId });
          else throw new Error("Select a supplier proposal before continuing.");
        } catch (error) {
          feedback.error(
            error,
            "Unable to complete the supplier action. Refresh the service if its state has changed.",
          );
          throw error;
        }
      },
    });
  };

  return (
    <DesignShell
      active="coordination"
      breadcrumbContext={{
        pageLabel: engagement?.name ?? "Service",
        parentPackage: deliveryPackage
          ? { id: deliveryPackage.id, label: deliveryPackage.name }
          : undefined,
      }}
    >
      {() => (
        <PageContainer as="section" className={cn("pb-16 pt-6")}>
          {loading ? (
            <div className={cn("flex flex-col gap-6")}>
              <LoadingSkeleton className={cn("h-10 w-2/3 rounded-lg")} />
              <LoadingSkeleton className={cn("h-5 w-full max-w-xl rounded-md")} />
              <LoadingSkeleton className={cn("mt-2 h-28 w-full rounded-xl")} />
              <LoadingSkeleton className={cn("mt-4 h-64 w-full rounded-xl")} />
            </div>
          ) : isError ? (
            <>
              <PageHeader
                description="We could not load this service just now."
                eyebrow="Coordination · Service"
                title="Service workspace"
              />
              <InlineNotice
                className={cn("mt-6")}
                tone="danger"
                title={<>This service could not be loaded</>}
              >
                <div className={cn("flex flex-wrap items-center gap-3")}>
                  <span>
                    We could not retrieve the workspace for this service.
                  </span>
                  <ActionButton
                    type="button"
                    onClick={retry}
                    size="sm"
                    variant="outline"
                  >
                    Try again
                  </ActionButton>
                </div>
              </InlineNotice>
            </>
          ) : !resolved || !engagement || !deliveryPackage ? (
            <EmptyState
              className={cn("mt-4 bg-surface border border-border")}
              icon={<Icon name="SearchNormal" size={20} />}
              title="Service not found"
              description="This service no longer exists, or it belongs to a different event. Head back to the Services register to pick another."
              actions={
                <ActionButton
                  type="button"
                  href={servicesHref}
                  variant="primary"
                >
                  Back to Services
                </ActionButton>
              }
            />
          ) : (
            <>
              <PageHeader
                description={engagement.brief}
                title={engagement.name}
                actions={
                  canEditService ? (
                    <ActionButton
                      type="button"
                      icon={<Icon name="Edit" size={16} />}
                      isLeftIconVisible
                      onClick={() => setEditServiceOpen(true)}
                      variant="outline"
                    >
                      Edit service
                    </ActionButton>
                  ) : null
                }
              />

              <div className={cn("mt-4 flex flex-wrap gap-3")}>
                <ActionButton
                  href={servicesHref}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  Back to Services
                </ActionButton>
                <ActionButton
                  href={packageWorkspaceHref}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  Open owning package
                </ActionButton>
              </div>
              {rfp?.status === "EVALUATION" &&
              rfp.recommendationReturnReason ? (
                <InlineNotice
                  className={cn("mt-5")}
                  title="The Lead Planner requested a revised recommendation"
                  tone="warning"
                >
                  {rfp.recommendationReturnReason}
                </InlineNotice>
              ) : null}
              {rfp?.status === "RECOMMENDED" && canApproveAward ? (
                <InlineNotice
                  className={cn("mt-5")}
                  title="A supplier recommendation is awaiting your decision"
                  tone="info"
                  actions={
                    <ActionButton
                      onClick={() =>
                        setDecision({
                          title: "Return supplier recommendation",
                          description:
                            "Return the internal recommendation to the service coordinator. This does not reject or change the supplier’s quote.",
                          confirmLabel: "Return for revision",
                          successTitle: "Recommendation returned",
                          successDescription:
                            "The coordinator and Package Lead have been notified. Supplier quotes and the issued scope remain unchanged.",
                          requiresReason: true,
                          execute: async (reason) => {
                            try {
                              await returnRecommendation.mutateAsync({
                                rfpId: rfp.id,
                                reason,
                              });
                            } catch (error) {
                              feedback.error(
                                error,
                                "Unable to return the recommendation.",
                              );
                              throw error;
                            }
                          },
                        })
                      }
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      Return for revision
                    </ActionButton>
                  }
                >
                  Review the proposal below before approving the commitment, or
                  return the recommendation with a reason.
                </InlineNotice>
              ) : null}
              <div className={cn("mt-7 grid items-start gap-6 lg:grid-cols-4")}>
                <div
                  className={cn("flex min-w-0 flex-col gap-6 lg:col-span-3")}
                >
                  <ContentPanel
                    aria-labelledby="service-current-task"
                    className={cn("gap-0 overflow-hidden p-0 py-0")}
                  >
                    <ContentPanelHeader className={cn("gap-2 px-5 py-5 sm:px-6")}>
                      <ContentPanelTitle
                        className={cn("flex items-center gap-2 text-base")}
                        id="service-current-task"
                      >
                        <Icon name="TaskSquare" size={18} />
                        {currentTaskHeading}
                      </ContentPanelTitle>
                      <ContentPanelDescription>{phaseDescription}</ContentPanelDescription>
                    </ContentPanelHeader>

                    <ContentPanelBody
                      className={cn(
                        "flex flex-col gap-4 px-5 pb-5 sm:px-6 sm:pb-6",
                      )}
                    >
                      {isArchived ? (
                        <InlineNotice
                          tone="warning"
                          title={
                            <>
                              {isCancelled
                                ? "This service engagement was cancelled"
                                : "This package is archived"}
                            </>
                          }
                        >
                          The service record and its history remain available,
                          but sourcing and delivery actions are read-only.
                        </InlineNotice>
                      ) : engagement.sourcingRoute === "UNDECIDED" ? (
                        canWorkOnService ? (
                          <FormControl>
                            <FormControlLabel htmlFor="service-fulfilment-route">
                              Fulfilment route
                            </FormControlLabel>
                            <SelectControl
                              onValueChange={(value) =>
                                setRouteChoice(value as ServiceSourcingRoute)
                              }
                              value={routeChoice}
                            >
                              <SelectControlTrigger
                                className={cn("w-full max-w-md")}
                                id="service-fulfilment-route"
                              >
                                <SelectControlValue placeholder="Choose a fulfilment route" />
                              </SelectControlTrigger>
                              <SelectControlContent>
                                <SelectControlGroup>
                                  <SelectControlItem value="RFP">
                                    Supplier quotes
                                  </SelectControlItem>
                                  <SelectControlItem value="DIRECT_BOOKING">
                                    Direct booking
                                  </SelectControlItem>
                                  <SelectControlItem
                                    disabled
                                    value="OTHER_ARRANGEMENT"
                                  >
                                    Other arrangement (unavailable)
                                  </SelectControlItem>
                                </SelectControlGroup>
                              </SelectControlContent>
                            </SelectControl>
                            <p
                              className={cn(
                                "m-0 text-sm text-foreground-muted",
                              )}
                            >
                              {routeChoice === "RFP"
                                ? "Compare supplier proposals before the Lead Planner approves the commitment."
                                : routeChoice === "DIRECT_BOOKING"
                                  ? "Use when the supplier or venue is already known and the agreement can be recorded directly."
                                  : "Choose Supplier quotes or Direct booking. Other arrangement is unavailable because it does not store supporting documents."}
                            </p>
                            <div className={cn("mt-3")}>
                              <ActionButton
                                type="button"
                                isDisabled={
                                  chooseRoute.isPending || !routeChoice
                                }
                                isLoading={chooseRoute.isPending}
                                onClick={() =>
                                  chooseRoute.mutate(
                                    {
                                      packageId: deliveryPackage.id,
                                      engagementId: engagement.id,
                                      route:
                                        routeChoice as ServiceSourcingRoute,
                                    },
                                    {
                                      onSuccess: () => {
                                        if (routeChoice === "RFP")
                                          setCreateRfpOpen(true);
                                        if (routeChoice === "DIRECT_BOOKING")
                                          setBookingOfferOpen(true);
                                        setRouteChoice("");
                                        feedback.success(
                                          "Sourcing route saved",
                                        );
                                      },
                                      onError: (error) =>
                                        feedback.error(
                                          error,
                                          "Unable to save the sourcing route.",
                                        ),
                                    },
                                  )
                                }
                                variant="primary"
                              >
                                Save sourcing route
                              </ActionButton>
                            </div>
                          </FormControl>
                        ) : (
                          <p
                            className={cn("m-0 text-sm text-foreground-muted")}
                          >
                            The Package Lead or service coordinator must choose
                            how this service will be fulfilled.
                          </p>
                        )
                      ) : engagement.sourcingRoute === "RFP" &&
                        procurement.isLoading ? (
                        <LoadingSkeleton className={cn("h-32 w-full rounded-lg")} />
                      ) : engagement.sourcingRoute === "RFP" &&
                        procurement.isError ? (
                        <InlineNotice
                          tone="danger"
                          title={<>Supplier sourcing is unavailable</>}
                        >
                          <div
                            className={cn("flex flex-wrap items-center gap-3")}
                          >
                            <span>
                              The service brief and commercial record are still
                              available.
                            </span>
                            <ActionButton
                              type="button"
                              onClick={() => void procurement.refetch()}
                              size="sm"
                              variant="outline"
                            >
                              Retry sourcing
                            </ActionButton>
                          </div>
                        </InlineNotice>
                      ) : engagement.sourcingRoute === "DIRECT_BOOKING" ? (
                        <div
                          className={cn(
                            "flex flex-col gap-5 rounded-lg bg-surface-subtle p-4 sm:p-5",
                          )}
                        >
                          <div
                            className={cn(
                              "flex flex-wrap items-start justify-between gap-3",
                            )}
                          >
                            <div>
                              <p
                                className={cn(
                                  "m-0 text-sm font-semibold text-foreground",
                                )}
                              >
                                Direct booking
                              </p>
                              <p
                                className={cn(
                                  "m-0 mt-1 text-sm text-foreground-muted",
                                )}
                              >
                                {engagement.directBookingProviderName ??
                                  "The provider and offer have not been submitted."}
                              </p>
                            </div>
                            <StatusPill
                              variant={
                                directBookingStatus === "APPROVED"
                                  ? "success"
                                  : directBookingStatus === "REJECTED"
                                    ? "danger"
                                    : "secondary"
                              }
                            >
                              {engagement.directBookingAgreementDocumentId
                                ? "Booking confirmed"
                                : directBookingStatus === "PENDING_APPROVAL"
                                  ? "Awaiting approval"
                                  : directBookingStatus === "APPROVED"
                                    ? "Approved"
                                    : directBookingStatus === "REJECTED"
                                      ? "Needs revision"
                                      : "Not submitted"}
                            </StatusPill>
                          </div>

                          {engagement.directBookingOfferDocumentId ? (
                            <div
                              className={cn(
                                "flex flex-wrap items-center gap-x-5 gap-y-2 text-sm",
                              )}
                            >
                              <span
                                className={cn("font-medium text-foreground")}
                              >
                                Proposed amount:{" "}
                                <NumericText>
                                  {formatMoney(
                                    engagement.directBookingAmount,
                                    currency,
                                  )}
                                </NumericText>
                              </span>
                              <Link
                                className={cn(
                                  "inline-flex items-center gap-1.5 font-medium text-foreground underline-offset-4 hover:underline",
                                )}
                                href={`/events/${eventId}/documents/${engagement.directBookingOfferDocumentId}`}
                              >
                                <Icon name="DocumentText" size={16} />
                                View provider offer
                              </Link>
                            </div>
                          ) : null}
                          {engagement.directBookingDecisionReason ? (
                            <InlineNotice
                              tone="danger"
                              title={<>Booking returned for revision</>}
                            >
                              {engagement.directBookingDecisionReason}
                            </InlineNotice>
                          ) : null}

                          {awaitingArrangement &&
                          (directBookingStatus === "NONE" ||
                            directBookingStatus === "REJECTED") &&
                          canWorkOnService ? (
                            <ActionButton
                              onClick={() => setBookingOfferOpen(true)}
                              type="button"
                            >
                              {directBookingStatus === "REJECTED"
                                ? "Revise booking offer"
                                : "Prepare booking offer"}
                            </ActionButton>
                          ) : null}

                          {awaitingArrangement &&
                          directBookingStatus === "PENDING_APPROVAL" &&
                          canApproveDirectBooking ? (
                            <div className={cn("flex flex-wrap gap-3")}>
                              <ActionButton
                                onClick={() => reviewBookingDecision(true)}
                                type="button"
                              >
                                Review and approve commitment
                              </ActionButton>
                              <ActionButton
                                onClick={() => reviewBookingDecision(false)}
                                type="button"
                                variant="outline"
                              >
                                Return for revision
                              </ActionButton>
                            </div>
                          ) : null}

                          {awaitingArrangement &&
                          directBookingStatus === "APPROVED" &&
                          canWorkOnService ? (
                            <div className={cn("flex max-w-xl flex-col gap-4")}>
                              <FormControl>
                                <FormControlLabel htmlFor="booking-agreement-reference">
                                  Booking or signed agreement reference
                                </FormControlLabel>
                                <TextInput
                                  id="booking-agreement-reference"
                                  maxLength={255}
                                  onChange={(event) =>
                                    setArrangementReference(event.target.value)
                                  }
                                  value={arrangementReference}
                                />
                              </FormControl>
                              <FormControl>
                                <FormControlLabel htmlFor="booking-agreement">
                                  Booking confirmation or signed agreement (PDF,
                                  up to 20 MB)
                                </FormControlLabel>
                                <TextInput
                                  accept="application/pdf,.pdf"
                                  id="booking-agreement"
                                  onChange={(event) =>
                                    setBookingAgreement(
                                      event.target.files?.[0] ?? null,
                                    )
                                  }
                                  type="file"
                                />
                              </FormControl>
                              <div>
                                <ActionButton
                                  type="button"
                                  isDisabled={
                                    confirmDirectBooking.isPending ||
                                    !arrangementReference.trim() ||
                                    !bookingAgreement
                                  }
                                  isLoading={confirmDirectBooking.isPending}
                                  onClick={() => {
                                    if (!bookingAgreement) return;
                                    confirmDirectBooking.mutate(
                                      {
                                        packageId: deliveryPackage.id,
                                        engagementId: engagement.id,
                                        reference: arrangementReference.trim(),
                                        agreement: bookingAgreement,
                                      },
                                      {
                                        onSuccess: () => {
                                          setArrangementReference("");
                                          setBookingAgreement(null);
                                          feedback.success(
                                            "Booking agreement recorded",
                                          );
                                        },
                                        onError: (error) =>
                                          feedback.error(
                                            error,
                                            "Unable to save the agreement. Your entries are still here.",
                                          ),
                                      },
                                    );
                                  }}
                                  variant="primary"
                                >
                                  Confirm booking
                                </ActionButton>
                              </div>
                            </div>
                          ) : null}

                          {engagement.fulfilmentReference ? (
                            <div
                              className={cn(
                                "flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-foreground",
                              )}
                            >
                              <span>
                                Reference: {engagement.fulfilmentReference}
                              </span>
                              {engagement.directBookingAgreementDocumentId ? (
                                <Link
                                  className={cn(
                                    "inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline",
                                  )}
                                  href={`/events/${eventId}/documents/${engagement.directBookingAgreementDocumentId}`}
                                >
                                  <Icon name="DocumentText" size={16} />
                                  View booking agreement
                                </Link>
                              ) : (
                                <span className={cn("text-foreground-muted")}>
                                  Historical booking: no agreement file is
                                  linked
                                </span>
                              )}
                            </div>
                          ) : null}
                        </div>
                      ) : engagement.sourcingRoute !== "RFP" ? (
                        <div
                          className={cn(
                            "flex flex-col gap-4 rounded-lg bg-surface-subtle p-4",
                          )}
                        >
                          <div
                            className={cn(
                              "flex flex-wrap items-start justify-between gap-3",
                            )}
                          >
                            <div>
                              <p
                                className={cn(
                                  "m-0 text-sm font-semibold text-foreground",
                                )}
                              >
                                {sourcingRouteLabel(engagement.sourcingRoute)}
                              </p>
                              <p
                                className={cn(
                                  "m-0 mt-1 text-sm text-foreground-muted",
                                )}
                              >
                                {engagement.fulfilmentReference
                                  ? "Reference: " +
                                    engagement.fulfilmentReference
                                  : "A booking or signed agreement reference has not been recorded yet."}
                              </p>
                            </div>
                            {engagement.fulfilmentReference ? (
                              <StatusPill variant="success">
                                Arrangement confirmed
                              </StatusPill>
                            ) : null}
                          </div>
                          {canWorkOnService &&
                          PRE_AWARD_ENGAGEMENT_STATUSES.includes(
                            engagement.lifecycleStatus,
                          ) ? (
                            <div>
                              <ActionButton
                                type="button"
                                onClick={() => setArrangementOpen(true)}
                                variant="primary"
                              >
                                Confirm arrangement
                              </ActionButton>
                            </div>
                          ) : null}
                        </div>
                      ) : sourcingComplete ? (
                        <div
                          className={cn(
                            "flex flex-col gap-4 rounded-lg bg-surface-subtle p-4",
                          )}
                        >
                          <div
                            className={cn(
                              "flex flex-wrap items-start justify-between gap-5",
                            )}
                          >
                            <div className={cn("min-w-0")}>
                              <p
                                className={cn(
                                  "m-0 text-xs font-medium text-foreground-muted",
                                )}
                              >
                                Selected supplier
                              </p>
                              <p
                                className={cn(
                                  "m-0 mt-1 text-base font-semibold text-foreground",
                                )}
                              >
                                {awardedSupplier?.providerName ??
                                  "Supplier selected"}
                              </p>
                              <p
                                className={cn(
                                  "m-0 mt-2 flex items-center gap-2 text-sm text-foreground",
                                )}
                              >
                                <Icon
                                  className={cn("text-success")}
                                  name="TickCircle"
                                  size={16}
                                />
                                {
                                  ENGAGEMENT_STATUS_LABELS[
                                    engagement.lifecycleStatus
                                  ]
                                }
                              </p>
                              {rfp?.awardApprovedAt ? (
                                <p
                                  className={cn(
                                    "m-0 mt-2 text-xs text-foreground-muted",
                                  )}
                                >
                                  Award approved by{" "}
                                  {team.data?.find(
                                    (member) =>
                                      member.userId === rfp.awardApprovedBy,
                                  )?.name ?? "Lead Planner"}
                                  {formatDate(rfp.awardApprovedAt, viewerTime)
                                    ? " · " +
                                      formatDate(
                                        rfp.awardApprovedAt,
                                        viewerTime,
                                      )
                                    : ""}
                                </p>
                              ) : rfp?.status === "AWARDED" ? (
                                <p
                                  className={cn(
                                    "m-0 mt-2 text-xs text-foreground-muted",
                                  )}
                                >
                                  Historical award · approver not recorded
                                </p>
                              ) : null}
                            </div>
                            <div className={cn("sm:text-right")}>
                              <p
                                className={cn(
                                  "m-0 text-xs font-medium text-foreground-muted",
                                )}
                              >
                                Agreed quote
                              </p>
                              <p
                                className={cn(
                                  "m-0 mt-1 text-base font-semibold text-foreground",
                                )}
                              >
                                <NumericText>
                                  {awardedProposal
                                    ? formatMoney(
                                        awardedProposal.proposedAmount,
                                        awardedProposal.currency,
                                      )
                                    : "Not recorded"}
                                </NumericText>
                              </p>
                            </div>
                          </div>
                          {rfp ? (
                            <div>
                              <ActionButton
                                type="button"
                                icon={<Icon name="DocumentText" size={16} />}
                                isLeftIconVisible
                                onClick={() => setSourcingRecordOpen(true)}
                                size="sm"
                                variant="outline"
                              >
                                View sourcing record
                              </ActionButton>
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <div className={cn("flex flex-col gap-4")}>
                          {uncosted ? (
                            <InlineNotice
                              tone="info"
                              title={<>Add a working service estimate</>}
                            >
                              <div
                                className={cn(
                                  "flex flex-wrap items-center justify-between gap-3",
                                )}
                              >
                                <span>
                                  The estimate gives the Lead Planner a budget
                                  reference when proposals are compared.
                                </span>
                                {canEditService ? (
                                  <ActionButton
                                    type="button"
                                    onClick={() => setEditServiceOpen(true)}
                                    size="sm"
                                    variant="outline"
                                  >
                                    Add estimate
                                  </ActionButton>
                                ) : null}
                              </div>
                            </InlineNotice>
                          ) : null}
                          <RfpWorkingPanel
                            canManage={canWorkOnService}
                            canApproveAward={canApproveAward}
                            currency={currency}
                            need={resolved}
                            pending={{
                              issue: issueRfp.isPending,
                              invite: inviteRfpCandidate.isPending,
                              revoke: revokeRfpCandidateInvitation.isPending,
                              recommend: recommendProposal.isPending,
                              award: awardProposal.isPending,
                              contract: confirmArrangement.isPending,
                            }}
                            showIdentity={false}
                            showScope={false}
                            showStatusHeading={false}
                            proposalReviewMode="dialog"
                            onAward={(rfpId, proposalId) =>
                              reviewRfpAction("AWARD", rfpId, proposalId)
                            }
                            onConfirmContract={() => setArrangementOpen(true)}
                            onIssueRfp={(rfpId) =>
                              reviewRfpAction("ISSUE", rfpId)
                            }
                            onInviteCandidate={(candidate, recipientEmail) =>
                              inviteRfpCandidate
                                .mutateAsync({
                                  rfpId: rfp!.id,
                                  candidateId: candidate.id,
                                  recipientEmail,
                                })
                                .then(() => {
                                  feedback.success("Supplier invitation sent");
                                })
                                .catch((error) => {
                                  void procurement.refetch();
                                  feedback.error(
                                    error,
                                    "Invitation delivery could not be confirmed.",
                                  );
                                  throw error;
                                })
                            }
                            onRevokeCandidate={(candidate) =>
                              revokeRfpCandidateInvitation
                                .mutateAsync({
                                  rfpId: rfp!.id,
                                  candidateId: candidate.id,
                                })
                                .then(() => {
                                  feedback.success(
                                    "Supplier invitation revoked",
                                  );
                                })
                                .catch((error) => {
                                  feedback.error(
                                    error,
                                    "Unable to revoke the invitation.",
                                  );
                                  throw error;
                                })
                            }
                            onExtendDeadline={() => setExtendDeadlineOpen(true)}
                            onPrepareRfp={() => setCreateRfpOpen(true)}
                            onEditRfp={() => setCreateRfpOpen(true)}
                            onRecommend={(rfpId, proposalId) =>
                              reviewRfpAction("RECOMMEND", rfpId, proposalId)
                            }
                            onRecordProposal={(candidate) =>
                              setProposalCandidate(candidate)
                            }
                            onShortlist={() => setShortlistOpen(true)}
                            rfp={rfp}
                          />
                        </div>
                      )}

                      {canWorkOnService &&
                      engagement.lifecycleStatus === "CONTRACTED" ? (
                        <div>
                          <ActionButton
                            type="button"
                            isDisabled={transitionEngagement.isPending}
                            isLoading={transitionEngagement.isPending}
                            onClick={startServiceDelivery}
                            variant="primary"
                          >
                            Start service delivery
                          </ActionButton>
                        </div>
                      ) : null}

                      {canWorkOnService &&
                      engagement.lifecycleStatus === "IN_DELIVERY" &&
                      engagement.completionCheck &&
                      serviceDeliverables.length === 0 ? (
                        <div>
                          <ActionButton
                            type="button"
                            isDisabled={transitionEngagement.isPending}
                            isLoading={transitionEngagement.isPending}
                            onClick={markServiceDelivered}
                            variant="primary"
                          >
                            Mark service delivered
                          </ActionButton>
                        </div>
                      ) : null}

                      {engagement.lifecycleStatus === "DELIVERED" &&
                      serviceDeliverables.length === 0 &&
                      canAcceptServiceCompletion ? (
                        <div>
                          <ActionButton
                            type="button"
                            onClick={() => setCompletionAcceptanceOpen(true)}
                            variant="primary"
                          >
                            Confirm service completion
                          </ActionButton>
                        </div>
                      ) : null}
                    </ContentPanelBody>
                  </ContentPanel>

                  <ContentPanel
                    aria-labelledby="service-deliverables-heading"
                    className={cn("gap-0 p-0 py-0")}
                  >
                    <ContentPanelHeader className={cn("gap-2 px-5 py-5 sm:px-6")}>
                      <ContentPanelTitle
                        className={cn("flex items-center gap-2 text-base")}
                        id="service-deliverables-heading"
                      >
                        <Icon name="ClipboardText" size={18} />
                        Service outcomes
                      </ContentPanelTitle>
                      <ContentPanelDescription>
                        The evidence and acceptance conditions used to confirm
                        this service is complete.
                      </ContentPanelDescription>
                      <ContentPanelAction
                        className={cn(
                          "col-start-1 row-start-3 mt-2 justify-self-start sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:mt-0 sm:justify-self-end",
                        )}
                      >
                        <ActionButton
                          type="button"
                          href={packageWorkspaceHref}
                          size="sm"
                          variant="outline"
                        >
                          Open package outputs
                        </ActionButton>
                      </ContentPanelAction>
                    </ContentPanelHeader>
                    <ContentPanelBody
                      className={cn(
                        "flex flex-col gap-4 px-5 pb-5 sm:px-6 sm:pb-6",
                      )}
                    >
                      {engagement.completionCheck ? (
                        <div className={cn("rounded-lg bg-surface-subtle p-4")}>
                          <p
                            className={cn(
                              "m-0 text-xs font-medium text-foreground-muted",
                            )}
                          >
                            Completion check
                          </p>
                          <p
                            className={cn(
                              "m-0 mt-2 whitespace-pre-wrap text-sm text-foreground",
                            )}
                          >
                            {engagement.completionCheck}
                          </p>
                        </div>
                      ) : null}

                      {serviceDeliverables.length === 0 ? (
                        <div
                          className={cn(
                            "flex items-start gap-3 rounded-lg bg-surface-subtle p-4",
                          )}
                        >
                          <Icon
                            className={cn("mt-0.5 text-foreground-muted")}
                            name="DocumentText"
                            size={16}
                          />
                          <div>
                            <p
                              className={cn(
                                "m-0 text-sm font-medium text-foreground",
                              )}
                            >
                              {engagement.completionCheck
                                ? "No separate handover required"
                                : "No service outcome recorded"}
                            </p>
                            <p
                              className={cn(
                                "m-0 mt-1 text-sm text-foreground-muted",
                              )}
                            >
                              {engagement.completionCheck
                                ? "The completion check above is the acceptance evidence for this service."
                                : "Add an output or a completion check before the package is submitted for approval."}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className={cn("flex flex-col gap-5")}>
                          {serviceDeliverables.map((deliverable) => (
                            <article
                              className={cn(
                                "rounded-lg bg-surface-subtle p-4 sm:p-5",
                              )}
                              key={deliverable.id}
                            >
                              <div
                                className={cn(
                                  "flex items-start justify-between gap-4",
                                )}
                              >
                                <div className={cn("min-w-0 max-w-xl")}>
                                  <h3
                                    className={cn(
                                      "m-0 text-sm font-semibold text-foreground",
                                    )}
                                  >
                                    {deliverable.name}
                                  </h3>
                                  {deliverable.description ? (
                                    <p
                                      className={cn(
                                        "m-0 mt-2 text-sm text-foreground-muted",
                                      )}
                                    >
                                      {deliverable.description}
                                    </p>
                                  ) : null}
                                </div>
                                <StatusPill
                                  className={cn("shrink-0")}
                                  variant="secondary"
                                >
                                  {
                                    DELIVERABLE_STATUS_LABELS[
                                      deliverable.status
                                    ]
                                  }
                                </StatusPill>
                              </div>

                              <div className={cn("mt-5 max-w-xl")}>
                                <p
                                  className={cn(
                                    "m-0 text-xs font-medium text-foreground-muted",
                                  )}
                                >
                                  Acceptance criteria
                                </p>
                                <p
                                  className={cn(
                                    "m-0 mt-1 text-sm leading-6 text-foreground",
                                  )}
                                >
                                  {deliverable.acceptanceCriteria}
                                </p>
                              </div>

                              <dl
                                className={cn(
                                  "m-0 mt-5 flex flex-wrap gap-x-10 gap-y-4",
                                )}
                              >
                                <div>
                                  <dt
                                    className={cn(
                                      "flex items-center gap-1.5 text-xs font-medium text-foreground-muted",
                                    )}
                                  >
                                    <Icon name="User" size={13} />
                                    Owner
                                  </dt>
                                  <dd
                                    className={cn(
                                      "m-0 mt-1 text-sm font-medium text-foreground",
                                    )}
                                  >
                                    {deliverable.ownerPackageMemberId
                                      ? (packageMemberNameById.get(
                                          deliverable.ownerPackageMemberId,
                                        ) ?? "Former package member")
                                      : "Not assigned"}
                                  </dd>
                                </div>
                                <div>
                                  <dt
                                    className={cn(
                                      "flex items-center gap-1.5 text-xs font-medium text-foreground-muted",
                                    )}
                                  >
                                    <Icon name="Calendar" size={13} />
                                    Due date
                                  </dt>
                                  <dd
                                    className={cn(
                                      "m-0 mt-1 text-sm font-medium text-foreground",
                                    )}
                                  >
                                    <NumericText>
                                      {formatDate(
                                        deliverable.dueDate,
                                        viewerTime,
                                      ) ?? "Not set"}
                                    </NumericText>
                                  </dd>
                                </div>
                              </dl>
                            </article>
                          ))}
                        </div>
                      )}
                    </ContentPanelBody>
                  </ContentPanel>

                  <ContentPanel
                    aria-labelledby="service-commercial-trail"
                    className={cn("gap-0 p-0 py-0")}
                  >
                    <ContentPanelHeader className={cn("gap-2 px-5 py-5 sm:px-6")}>
                      <ContentPanelTitle
                        className={cn("flex items-center gap-2 text-base")}
                        id="service-commercial-trail"
                      >
                        <Icon name="WalletMoney" size={18} />
                        Commercial record
                      </ContentPanelTitle>
                      <ContentPanelDescription>
                        Supplier quotes, award commitments and other financial
                        records for this service, newest first.
                      </ContentPanelDescription>
                      <ContentPanelAction
                        className={cn(
                          "col-start-1 row-start-3 mt-2 justify-self-start sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:mt-0 sm:justify-self-end",
                        )}
                      >
                        <ActionButton
                          type="button"
                          href={"/events/" + eventId + "/budget"}
                          size="sm"
                          variant="outline"
                        >
                          View event budget
                        </ActionButton>
                      </ContentPanelAction>
                    </ContentPanelHeader>
                    <ContentPanelBody className={cn("px-5 pb-5 sm:px-6 sm:pb-6")}>
                      {commercialTrail.length === 0 ? (
                        <div
                          className={cn(
                            "flex items-start gap-3 rounded-lg bg-surface-subtle p-4",
                          )}
                        >
                          <Icon
                            className={cn("mt-0.5 text-foreground-muted")}
                            name="DocumentText"
                            size={16}
                          />
                          <div>
                            <p
                              className={cn(
                                "m-0 text-sm font-medium text-foreground",
                              )}
                            >
                              No commercial entries yet
                            </p>
                            <p
                              className={cn(
                                "m-0 mt-1 text-sm text-foreground-muted",
                              )}
                            >
                              Financial activity will appear here when a quote,
                              commitment, invoice or payment is recorded.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <ol
                          className={cn(
                            "m-0 flex list-none flex-col gap-3 p-0",
                          )}
                        >
                          {commercialTrail.map((entry) => {
                            const proposalId =
                              proposalIdFromCommercialReference(
                                entry.reference,
                              );
                            const proposalDetails = proposalId
                              ? proposalDetailsById.get(proposalId)
                              : undefined;
                            const supplierName = proposalDetails?.supplierName;
                            const supersedingEntry = commercialTrail.find(
                              (candidate) =>
                                candidate.supersedesEntryId === entry.id,
                            );
                            const supersedingProposalId =
                              proposalIdFromCommercialReference(
                                supersedingEntry?.reference ?? null,
                              );
                            const supersedingSupplierName =
                              supersedingProposalId
                                ? proposalDetailsById.get(supersedingProposalId)
                                    ?.supplierName
                                : undefined;
                            const awarded = commercialTrail.some(
                              (candidate) =>
                                candidate.entryType === "COMMITMENT" &&
                                candidate.parentEntryId === entry.id,
                            );
                            const status = commercialEntryStatus(
                              entry,
                              proposalDetails?.proposal.status,
                              Boolean(supersedingEntry),
                            );
                            const relationshipText = quoteRelationshipText(
                              entry,
                              supplierName,
                              proposalDetails?.proposal.status,
                              supersedingEntry,
                              supersedingSupplierName,
                              awarded,
                            );
                            const label =
                              entry.entryType === "SUPPLIER_QUOTE" &&
                              supplierName
                                ? `Vendor quote · ${supplierName}`
                                : entry.entryType === "COMMITMENT" &&
                                    entry.reference?.startsWith("RFP-AWARD:") &&
                                    supplierName
                                  ? `Award commitment · ${supplierName}`
                                  : commercialEntryLabel(entry);
                            const activityAt = commercialActivityAt(
                              entry,
                              proposalDetailsById,
                            );
                            const activityLabel = commercialActivityLabel(
                              entry,
                              proposalDetails,
                            );
                            const activityTimestamp = formatActivityTimestamp(
                              activityAt,
                              viewerTime,
                            );
                            const activityDate = formatDate(
                              activityAt,
                              viewerTime,
                            );
                            const effectiveDate = formatDate(
                              entry.effectiveDate,
                              viewerTime,
                            );

                            return (
                              <li
                                className={cn(
                                  "grid gap-3 rounded-lg bg-surface-subtle p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center",
                                )}
                                key={entry.id}
                              >
                                <div className={cn("min-w-0")}>
                                  <div
                                    className={cn(
                                      "flex flex-wrap items-center gap-2",
                                    )}
                                  >
                                    <span
                                      className={cn(
                                        "text-sm font-semibold text-foreground",
                                      )}
                                    >
                                      {label}
                                    </span>
                                    <StatusPill variant={status.variant}>
                                      {status.label}
                                    </StatusPill>
                                  </div>
                                  {relationshipText ? (
                                    <p
                                      className={cn(
                                        "m-0 mt-1 text-sm text-foreground-muted",
                                      )}
                                    >
                                      {relationshipText}
                                    </p>
                                  ) : null}
                                  <p
                                    aria-label={
                                      entry.reference
                                        ? "Reference " + entry.reference
                                        : "No reference"
                                    }
                                    className={cn(
                                      "m-0 mt-1 max-w-full truncate font-mono text-xs text-foreground-muted",
                                    )}
                                    title={entry.reference ?? undefined}
                                  >
                                    {displayCommercialReference(
                                      entry.reference,
                                    )}
                                  </p>
                                </div>
                                <div className={cn("sm:text-right")}>
                                  <p
                                    className={cn(
                                      "m-0 text-sm font-semibold tabular-nums text-foreground",
                                    )}
                                  >
                                    {entry.amount == null ? (
                                      <span
                                        className={cn("text-foreground-muted")}
                                      >
                                        Amount not recorded
                                      </span>
                                    ) : (
                                      <NumericText>
                                        {formatMoney(
                                          entry.amount,
                                          entry.currency,
                                        )}
                                      </NumericText>
                                    )}
                                  </p>
                                  <p
                                    className={cn(
                                      "m-0 mt-1 text-xs text-foreground-muted",
                                    )}
                                  >
                                    {activityTimestamp ? (
                                      <>
                                        {activityLabel}{" "}
                                        <time
                                          dateTime={activityAt ?? undefined}
                                        >
                                          <NumericText>
                                            {activityTimestamp}
                                          </NumericText>
                                        </time>
                                      </>
                                    ) : (
                                      <NumericText>
                                        {effectiveDate ??
                                          activityDate ??
                                          "Date not recorded"}
                                      </NumericText>
                                    )}
                                  </p>
                                  {effectiveDate &&
                                  activityDate !== effectiveDate ? (
                                    <p
                                      className={cn(
                                        "m-0 mt-1 text-xs text-foreground-muted",
                                      )}
                                    >
                                      Effective {effectiveDate}
                                    </p>
                                  ) : null}
                                </div>
                              </li>
                            );
                          })}
                        </ol>
                      )}
                    </ContentPanelBody>
                  </ContentPanel>
                </div>

                <aside
                  aria-label="Service context"
                  className={cn(
                    "flex min-w-0 flex-col gap-4 lg:sticky lg:top-6 lg:col-span-1",
                  )}
                >
                  <ContentPanel className={cn("gap-0 p-0 py-0")}>
                    <ContentPanelHeader className={cn("gap-2 px-4 py-4")}>
                      <ContentPanelTitle className={cn("flex items-center gap-2")}>
                        <Icon name="Briefcase" size={17} />
                        Service details
                      </ContentPanelTitle>
                    </ContentPanelHeader>
                    <ContentPanelBody className={cn("px-4 pb-5")}>
                      <div className={cn("mb-5")}>
                        <p
                          className={cn(
                            "m-0 flex items-center gap-1.5 text-xs font-medium text-foreground-muted",
                          )}
                        >
                          <Icon name="RecordCircle" size={13} />
                          Current status
                        </p>
                        <StatusPill
                          className={cn("mt-1")}
                          variant={
                            isCancelled
                              ? "danger"
                              : completionAccepted
                                ? "success"
                                : "secondary"
                          }
                        >
                          {serviceStep}
                        </StatusPill>
                      </div>
                      <dl
                        className={cn(
                          "m-0 flex flex-col gap-4 rounded-md bg-surface-subtle p-4",
                        )}
                      >
                        <div className={cn("grid grid-cols-12 gap-x-1.5")}>
                          <span
                            aria-hidden="true"
                            className={cn(
                              "col-start-1 row-start-1 flex items-center",
                            )}
                          >
                            <Icon name="Briefcase" size={13} />
                          </span>
                          <dt
                            className={cn(
                              "col-span-11 col-start-2 row-start-1 flex items-center text-xs font-medium text-foreground-muted",
                            )}
                          >
                            Owning package
                          </dt>
                          <dd
                            className={cn(
                              "col-span-11 col-start-2 row-start-2 m-0 mt-1 text-sm font-medium text-foreground",
                            )}
                          >
                            {masterPlanHref ? (
                              <Link
                                className={cn(
                                  "underline-offset-4 hover:underline",
                                )}
                                href={masterPlanHref}
                              >
                                {deliveryPackage.name}
                              </Link>
                            ) : (
                              deliveryPackage.name
                            )}
                          </dd>
                        </div>
                        <div className={cn("grid grid-cols-12 gap-x-1.5")}>
                          <span
                            aria-hidden="true"
                            className={cn(
                              "col-start-1 row-start-1 flex items-center",
                            )}
                          >
                            <Icon name="WalletMoney" size={13} />
                          </span>
                          <dt
                            className={cn(
                              "col-span-11 col-start-2 row-start-1 flex items-center text-xs font-medium text-foreground-muted",
                            )}
                          >
                            Service estimate
                          </dt>
                          <dd
                            className={cn(
                              "col-span-11 col-start-2 row-start-2 m-0 mt-1 text-sm font-medium",
                              uncosted ? "text-danger" : "text-foreground",
                            )}
                          >
                            <NumericText>
                              {uncosted
                                ? "Needs estimate"
                                : formatMoney(
                                    engagement.estimatedAmount,
                                    currency,
                                  )}
                            </NumericText>
                          </dd>
                        </div>
                        <div className={cn("grid grid-cols-12 gap-x-1.5")}>
                          <span
                            aria-hidden="true"
                            className={cn(
                              "col-start-1 row-start-1 flex items-center",
                            )}
                          >
                            <Icon name="Calendar" size={13} />
                          </span>
                          <dt
                            className={cn(
                              "col-span-11 col-start-2 row-start-1 flex items-center text-xs font-medium text-foreground-muted",
                            )}
                          >
                            Service ready by
                          </dt>
                          <dd
                            className={cn(
                              "col-span-11 col-start-2 row-start-2 m-0 mt-1 text-sm font-medium text-foreground",
                            )}
                          >
                            <NumericText>{targetDate ?? "Not set"}</NumericText>
                          </dd>
                        </div>
                        <div className={cn("grid grid-cols-12 gap-x-1.5")}>
                          <span
                            aria-hidden="true"
                            className={cn(
                              "col-start-1 row-start-1 flex items-center",
                            )}
                          >
                            <Icon name="Calendar" size={13} />
                          </span>
                          <dt
                            className={cn(
                              "col-span-11 col-start-2 row-start-1 flex items-center text-xs font-medium text-foreground-muted",
                            )}
                          >
                            Event coverage
                          </dt>
                          <dd
                            className={cn(
                              "col-span-11 col-start-2 row-start-2 m-0 mt-1 text-sm font-medium text-foreground",
                            )}
                          >
                            {eventCoverageLabel(engagement.scheduleWindow)}
                          </dd>
                        </div>
                        <div className={cn("grid grid-cols-12 gap-x-1.5")}>
                          <span
                            aria-hidden="true"
                            className={cn(
                              "col-start-1 row-start-1 flex items-center",
                            )}
                          >
                            <Icon name="User" size={13} />
                          </span>
                          <dt
                            className={cn(
                              "col-span-11 col-start-2 row-start-1 flex items-center text-xs font-medium text-foreground-muted",
                            )}
                          >
                            Service coordinator
                          </dt>
                          <dd
                            className={cn(
                              "col-span-11 col-start-2 row-start-2 m-0 mt-1 text-sm font-medium text-foreground",
                            )}
                          >
                            {coordinatorName}
                          </dd>
                        </div>
                        <div className={cn("grid grid-cols-12 gap-x-1.5")}>
                          <span
                            aria-hidden="true"
                            className={cn(
                              "col-start-1 row-start-1 flex items-center",
                            )}
                          >
                            <Icon name="Diagram" size={13} />
                          </span>
                          <dt
                            className={cn(
                              "col-span-11 col-start-2 row-start-1 flex items-center text-xs font-medium text-foreground-muted",
                            )}
                          >
                            Fulfilment route
                          </dt>
                          <dd
                            className={cn(
                              "col-span-11 col-start-2 row-start-2 m-0 mt-1 text-sm font-medium text-foreground",
                            )}
                          >
                            {sourcingRouteLabel(engagement.sourcingRoute)}
                          </dd>
                        </div>
                      </dl>
                    </ContentPanelBody>
                  </ContentPanel>

                  <ContentPanel className={cn("gap-0 p-0 py-0")}>
                    <ContentPanelHeader className={cn("gap-2 px-4 py-4")}>
                      <ContentPanelTitle className={cn("flex items-center gap-2")}>
                        <Icon name="TickCircle" size={17} />
                        Service progress
                      </ContentPanelTitle>
                      <ContentPanelDescription>
                        From fulfilment decision to accepted delivery.
                      </ContentPanelDescription>
                    </ContentPanelHeader>
                    <ContentPanelBody className={cn("px-3 pb-3")}>
                      <ol
                        className={cn("m-0 flex list-none flex-col gap-1 p-0")}
                      >
                        {serviceProgress.map((step, index) => {
                          const isCurrent =
                            !step.complete && index === currentProgressIndex;
                          const stateLabel = step.complete
                            ? "Complete"
                            : isCurrent && index === 2 && deliveryStarted
                              ? "In progress"
                              : isCurrent
                                ? "Current"
                                : "Waiting";
                          return (
                            <li
                              className={cn(
                                "flex items-center gap-2 rounded-md px-2 py-2.5",
                                isCurrent && "bg-surface-subtle",
                              )}
                              key={step.label}
                            >
                              <span
                                className={cn(
                                  "flex size-7 shrink-0 items-center justify-center rounded-full",
                                  step.complete
                                    ? "bg-success/10 text-success"
                                    : isCurrent
                                      ? "bg-primary text-primary-foreground"
                                      : "bg-surface-subtle text-foreground-muted",
                                )}
                              >
                                <Icon
                                  name={
                                    step.complete
                                      ? "TickCircle"
                                      : "RecordCircle"
                                  }
                                  size={16}
                                />
                              </span>
                              <span className={cn("min-w-0")}>
                                <span
                                  className={cn(
                                    "block text-sm font-medium text-foreground",
                                  )}
                                >
                                  {step.label}
                                </span>
                                <span
                                  className={cn(
                                    "mt-0.5 block text-xs",
                                    step.complete
                                      ? "text-success"
                                      : isCurrent
                                        ? "text-foreground"
                                        : "text-foreground-muted",
                                  )}
                                >
                                  {stateLabel}
                                </span>
                              </span>
                            </li>
                          );
                        })}
                      </ol>
                    </ContentPanelBody>
                  </ContentPanel>
                </aside>
              </div>

              {rfp && sourcingComplete ? (
                <AppDialog
                  className={cn("sm:max-w-2xl")}
                  description={
                    "Supplier shortlist and quote history for " +
                    engagement.name +
                    "."
                  }
                  open={sourcingRecordOpen}
                  title="Sourcing record"
                  onOpenChange={setSourcingRecordOpen}
                >
                  <RfpWorkingPanel
                    canManage={false}
                    canApproveAward={false}
                    currency={currency}
                    need={resolved}
                    pending={{
                      issue: issueRfp.isPending,
                      invite: inviteRfpCandidate.isPending,
                      revoke: revokeRfpCandidateInvitation.isPending,
                      recommend: recommendProposal.isPending,
                      award: awardProposal.isPending,
                      contract: confirmArrangement.isPending,
                    }}
                    showIdentity={false}
                    showScope={false}
                    onAward={(rfpId, proposalId) =>
                      awardProposal.mutate({ rfpId, proposalId })
                    }
                    onConfirmContract={() => setArrangementOpen(true)}
                    onIssueRfp={(rfpId) => issueRfp.mutate(rfpId)}
                    onInviteCandidate={(candidate, recipientEmail) =>
                      inviteRfpCandidate
                        .mutateAsync({
                          rfpId: rfp.id,
                          candidateId: candidate.id,
                          recipientEmail,
                        })
                        .then(() => undefined)
                    }
                    onRevokeCandidate={(candidate) =>
                      revokeRfpCandidateInvitation
                        .mutateAsync({
                          rfpId: rfp.id,
                          candidateId: candidate.id,
                        })
                        .then(() => undefined)
                    }
                    onExtendDeadline={() => setExtendDeadlineOpen(true)}
                    onPrepareRfp={() => setCreateRfpOpen(true)}
                    onEditRfp={() => setCreateRfpOpen(true)}
                    onRecommend={(rfpId, proposalId) =>
                      recommendProposal.mutate({ rfpId, proposalId })
                    }
                    onRecordProposal={setProposalCandidate}
                    onShortlist={() => setShortlistOpen(true)}
                    rfp={rfp}
                  />
                </AppDialog>
              ) : null}

              {bookingOfferOpen ? (
                <DirectBookingOfferDialog
                  currency={currency}
                  initialAmount={engagement.directBookingAmount}
                  initialProvider={engagement.directBookingProviderName}
                  onClose={() => setBookingOfferOpen(false)}
                  onSubmit={async (input) => {
                    try {
                      await submitDirectBooking.mutateAsync({
                        packageId: deliveryPackage.id,
                        engagementId: engagement.id,
                        ...input,
                      });
                    } catch (error) {
                      feedback.error(
                        error,
                        "Unable to submit the booking. Your entries are still here.",
                      );
                      throw error;
                    }
                  }}
                  serviceName={engagement.name}
                />
              ) : null}
              {decision ? (
                <ServiceDecisionDialog
                  decision={decision}
                  onClose={() => setDecision(null)}
                />
              ) : null}
              <EditProviderServiceDialog
                coordinators={serviceCoordinatorOptions}
                currentPackageMemberId={currentPackageMemberId}
                deliverables={deliveryPackage.deliverables}
                engagement={
                  editServiceOpen && canEditService ? engagement : null
                }
                eventId={eventId ?? ""}
                eventStartDate={authorization.data?.startDate ?? null}
                ownerOptions={outputOwnerOptions}
                packageId={deliveryPackage.id}
                packagePreparationStartDate={deliveryPackage.targetStartDate}
                packageReadyByDate={deliveryPackage.targetEndDate}
                onOpenChange={setEditServiceOpen}
              />

              <AppDialog
                className={cn("sm:max-w-lg")}
                description={
                  engagement.sourcingRoute === "OTHER_ARRANGEMENT"
                    ? "Record a reference that identifies this arrangement. This route does not store an agreement file."
                    : "Record the booking confirmation or signed agreement reference used for this service."
                }
                footer={
                  <div className={cn("flex justify-end gap-2")}>
                    <ActionButton
                      type="button"
                      onClick={() => setArrangementOpen(false)}
                      variant="ghost"
                    >
                      Cancel
                    </ActionButton>
                    <ActionButton
                      type="button"
                      isDisabled={
                        confirmArrangement.isPending ||
                        !arrangementReference.trim()
                      }
                      isLoading={confirmArrangement.isPending}
                      onClick={() =>
                        confirmArrangement.mutate(
                          {
                            packageId: deliveryPackage.id,
                            engagementId: engagement.id,
                            reference: arrangementReference.trim(),
                          },
                          {
                            onSuccess: () => {
                              setArrangementOpen(false);
                              setArrangementReference("");
                              feedback.success("Service arrangement confirmed");
                            },
                            onError: (error) =>
                              feedback.error(
                                error,
                                "Unable to confirm the service arrangement.",
                              ),
                          },
                        )
                      }
                      variant="primary"
                    >
                      Confirm arrangement
                    </ActionButton>
                  </div>
                }
                open={arrangementOpen && canWorkOnService}
                title="Confirm service arrangement"
                onOpenChange={setArrangementOpen}
              >
                <FormControl>
                  <FormControlLabel htmlFor="service-arrangement-reference">
                    {engagement.sourcingRoute === "OTHER_ARRANGEMENT"
                      ? "Arrangement reference"
                      : "Booking or signed agreement reference"}
                  </FormControlLabel>
                  <TextInput
                    id="service-arrangement-reference"
                    value={arrangementReference}
                    onChange={(event) =>
                      setArrangementReference(event.target.value)
                    }
                  />
                </FormControl>
              </AppDialog>

              <AppDialog
                className={cn("sm:max-w-lg")}
                description="Record what you checked when confirming this service is complete."
                footer={
                  <div className={cn("flex justify-end gap-2")}>
                    <ActionButton
                      type="button"
                      variant="ghost"
                      onClick={() => setCompletionAcceptanceOpen(false)}
                    >
                      Cancel
                    </ActionButton>
                    <ActionButton
                      type="button"
                      isDisabled={
                        acceptServiceCompletion.isPending ||
                        !completionNote.trim()
                      }
                      isLoading={acceptServiceCompletion.isPending}
                      onClick={() => {
                        if (!deliveryPackage || !engagement) return;
                        acceptServiceCompletion.mutate(
                          {
                            packageId: deliveryPackage.id,
                            engagementId: engagement.id,
                            completionNote: completionNote.trim(),
                          },
                          {
                            onSuccess: () => {
                              setCompletionAcceptanceOpen(false);
                              setCompletionNote("");
                              feedback.success("Service completion confirmed");
                            },
                            onError: (error) =>
                              feedback.error(
                                error,
                                "Unable to confirm service completion.",
                              ),
                          },
                        );
                      }}
                    >
                      Confirm completion
                    </ActionButton>
                  </div>
                }
                open={completionAcceptanceOpen}
                title="Confirm service completion"
                onOpenChange={setCompletionAcceptanceOpen}
              >
                <FormControl>
                  <FormControlLabel htmlFor="service-completion-note">
                    How was the completion check met?
                  </FormControlLabel>
                  <TextAreaInput
                    id="service-completion-note"
                    value={completionNote}
                    onChange={(event) => setCompletionNote(event.target.value)}
                  />
                </FormControl>
              </AppDialog>

              {canWorkOnService && engagement.sourcingRoute === "RFP" ? (
                <CreateRfpDialog
                  isPending={rfp ? updateRfp.isPending : createRfp.isPending}
                  maximumResponseDate={
                    rfpResponseWindowIsSet ? latestRfpResponseDate : null
                  }
                  minimumResponseDate={
                    rfpResponseWindowIsSet ? earliestRfpResponseDate : null
                  }
                  open={createRfpOpen}
                  rfp={rfp?.status === "DRAFT" ? rfp : null}
                  serviceBrief={engagement.brief}
                  serviceName={engagement.name}
                  onOpenChange={setCreateRfpOpen}
                  onSubmit={(input) => {
                    if (rfp?.status === "DRAFT") {
                      updateRfp.mutate(
                        { rfpId: rfp.id, ...input },
                        {
                          onSuccess: () => {
                            setCreateRfpOpen(false);
                            feedback.success("RFP draft updated");
                          },
                          onError: (error) =>
                            feedback.error(
                              error,
                              "Unable to update the RFP draft.",
                            ),
                        },
                      );
                      return;
                    }
                    createRfp.mutate(
                      {
                        packageId: deliveryPackage.id,
                        engagementId: engagement.id,
                        ...input,
                      },
                      {
                        onSuccess: () => {
                          setCreateRfpOpen(false);
                          setShortlistOpen(true);
                          feedback.success("RFP draft created");
                        },
                        onError: (error) =>
                          feedback.error(
                            error,
                            "Unable to create the RFP draft.",
                          ),
                      },
                    );
                  }}
                />
              ) : null}

              {rfp ? (
                <ShortlistRfpVendorDialog
                  open={shortlistOpen}
                  serviceName={engagement.name}
                  shortlistedProviderIds={rfp.candidates.map(
                    (candidate) => candidate.providerId,
                  )}
                  removableProviderIds={rfp.candidates
                    .filter((candidate) => candidate.status === "SHORTLISTED")
                    .map((candidate) => candidate.providerId)}
                  onOpenChange={setShortlistOpen}
                  onShortlist={(providerId) =>
                    shortlistVendor.mutateAsync({
                      rfpId: rfp.id,
                      providerId,
                    })
                  }
                  onRemove={async (providerId) => {
                    const candidate = rfp.candidates.find(
                      (item) => item.providerId === providerId,
                    );
                    if (!candidate) {
                      throw new Error(
                        "This supplier is no longer on the shortlist.",
                      );
                    }
                    await removeShortlistedVendor.mutateAsync({
                      rfpId: rfp.id,
                      candidateId: candidate.id,
                    });
                  }}
                />
              ) : null}

              {rfp ? (
                <ExtendRfpDeadlineDialog
                  open={extendDeadlineOpen}
                  pending={extendDeadline.isPending}
                  rfp={rfp}
                  maximumResponseDate={
                    rfpResponseWindowIsSet ? latestRfpResponseDate : null
                  }
                  minimumResponseDate={
                    rfpResponseWindowIsSet ? earliestRfpResponseDate : null
                  }
                  onOpenChange={setExtendDeadlineOpen}
                  onSubmit={(responseDeadline) =>
                    extendDeadline.mutate(
                      { rfpId: rfp.id, responseDeadline },
                      {
                        onSuccess: () => {
                          setExtendDeadlineOpen(false);
                          feedback.success("RFP deadline extended");
                        },
                        onError: (error) =>
                          feedback.error(
                            error,
                            "Unable to extend the RFP deadline.",
                          ),
                      },
                    )
                  }
                />
              ) : null}

              {rfp && proposalCandidate ? (
                <RecordRfpProposalDialog
                  defaultCurrency={currency}
                  isPending={recordProposal.isPending}
                  open
                  vendorName={proposalCandidate.providerName}
                  onOpenChange={(next) => {
                    if (!next) setProposalCandidate(null);
                  }}
                  onSubmit={(input) =>
                    recordProposal.mutate(
                      {
                        rfpId: rfp.id,
                        candidateId: proposalCandidate.id,
                        ...input,
                      },
                      {
                        onSuccess: () => {
                          setProposalCandidate(null);
                          feedback.success("Supplier proposal recorded");
                        },
                        onError: (error) =>
                          feedback.error(
                            error,
                            "Unable to record the supplier proposal.",
                          ),
                      },
                    )
                  }
                />
              ) : null}
            </>
          )}
        </PageContainer>
      )}
    </DesignShell>
  );
}
