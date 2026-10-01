"use client";

import { EmptyState } from "@eventorch/ui/components/empty-state";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eventorch/ui/components/alert";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Badge } from "@eventorch/ui/components/badge";
import { Field, FieldLabel } from "@eventorch/ui/components/field";
import { Textarea } from "@eventorch/ui/components/textarea";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  useAwardRfpProposalMutation,
  useAcceptPackageServiceCompletionMutation,
  useCoordinationCommercialWorkspace,
  useCreateProcurementRfpMutation,
  useUpdateProcurementRfpMutation,
  useExtendProcurementRfpDeadlineMutation,
  useIssueProcurementRfpMutation,
  useInviteRfpCandidateMutation,
  useRevokeRfpCandidateInvitationMutation,
  useProcurementWorkspace,
  useRecommendRfpProposalMutation,
  useRecordRfpProposalMutation,
  useShortlistRfpVendorMutation,
  useTransitionPackageEngagementMutation,
} from "../../hooks/use-corporate-plan";
import {
  useEventAuthorization,
  useEventTeamMembers,
} from "../../hooks/use-planner-event";
import { useSession } from "@/lib/session";
import { feedback } from "@/lib/tools/feedback";
import { canPackage, canSourceService } from "../../lib/event-authorization";
import type { CommercialLedgerEntry } from "../../types/coordination-commercial";
import type {
  DeliveryPackage,
  ServiceEngagement,
} from "../../types/coordination-commercial";
import type { RfpCandidate } from "../../types/procurement";
import { DesignShell } from "../dashboards/shared/design-shell";
import {
  DELIVERABLE_STATUS_LABELS,
  ENGAGEMENT_STATUS_LABELS,
} from "./planner-language";
import { CreateRfpDialog } from "./rfp-builder/create-rfp-dialog";
import { ExtendRfpDeadlineDialog } from "./rfp-builder/extend-rfp-deadline-dialog";
import { EditProviderServiceDialog } from "./edit-provider-service-dialog";
import { RecordRfpProposalDialog } from "./rfp-builder/record-rfp-proposal-dialog";
import { RfpWorkingPanel } from "./rfp-builder/rfp-working-panel";
import { ShortlistRfpVendorDialog } from "./rfp-builder/shortlist-rfp-vendor-dialog";
import {
  packageExecutionOwners,
  packageServiceCoordinators,
} from "./package-team-options";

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

/** Turns an ISO date into a short human month/day/year, or null if absent. */
function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

const COMMERCIAL_ENTRY_LABELS: Readonly<Record<string, string>> = {
  SUPPLIER_QUOTE: "Vendor quote",
  COMMITMENT: "Approved commitment",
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

function commercialEntryLabel(entry: CommercialLedgerEntry): string {
  return COMMERCIAL_ENTRY_LABELS[entry.entryType] ?? entry.entryType;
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
 * summary, the current sourcing decision and commercial history. It re-composes
 * existing data and reuses sourcing mutations without changing their contracts.
 */
export function ServiceWorkspaceView() {
  const params = useParams<{
    readonly eventId?: string;
    readonly serviceId?: string;
  }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const serviceId =
    typeof params.serviceId === "string" ? params.serviceId : undefined;

  const commercial = useCoordinationCommercialWorkspace(eventId);
  const procurement = useProcurementWorkspace(eventId);
  const authorization = useEventAuthorization(eventId);
  const actor = authorization.data
    ? {
        role: authorization.data.myEventRole,
        permissions: authorization.data.myPermissions,
      }
    : null;
  const createRfp = useCreateProcurementRfpMutation(eventId);
  const updateRfp = useUpdateProcurementRfpMutation(eventId);
  const extendDeadline = useExtendProcurementRfpDeadlineMutation(eventId);
  const shortlistVendor = useShortlistRfpVendorMutation(eventId);
  const issueRfp = useIssueProcurementRfpMutation(eventId);
  const inviteRfpCandidate = useInviteRfpCandidateMutation(eventId);
  const revokeRfpCandidateInvitation =
    useRevokeRfpCandidateInvitationMutation(eventId);
  const recordProposal = useRecordRfpProposalMutation(eventId);
  const recommendProposal = useRecommendRfpProposalMutation(eventId);
  const awardProposal = useAwardRfpProposalMutation(eventId);
  const transitionEngagement = useTransitionPackageEngagementMutation(eventId);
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

  const commercialTrail = useMemo(
    () =>
      (commercial.data?.ledgerEntries ?? []).filter(
        (entry) => entry.serviceEngagementId === serviceId,
      ),
    [commercial.data?.ledgerEntries, serviceId],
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

  const currentTeamMemberId =
    team.data?.find((member) => member.userId === session?.user.id)?.id ?? null;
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

  const loading = commercial.isLoading || procurement.isLoading;
  const isError = commercial.isError || procurement.isError;

  /** Refetches both queries behind the page after a transient error. */
  const retry = () => {
    void commercial.refetch();
    void procurement.refetch();
  };

  const servicesHref = eventId
    ? `/events/${eventId}/coordination/services`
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
  const serviceDeliverables =
    deliveryPackage?.deliverables.filter(
      (deliverable) => deliverable.serviceEngagementId === serviceId,
    ) ?? [];
  const coordinatorName = engagement?.coordinatorPackageMemberId
    ? (packageMemberNameById.get(engagement.coordinatorPackageMemberId) ??
      "Former package member")
    : "Not assigned";
  const isCancelled = engagement?.lifecycleStatus === "CANCELLED";
  const allowsNoCost = deliveryPackage
    ? ["SPONSORED", "IN_KIND", "INTERNAL_RESOURCE"].includes(
        deliveryPackage.budgetTreatment,
      )
    : false;
  const uncosted = Boolean(
    engagement &&
    (engagement.estimatedAmount === null ||
      (engagement.estimatedAmount <= 0 && !allowsNoCost)),
  );
  const targetDate = engagement
    ? formatDate(engagement.targetDeliveryDate)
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
        <PageContainer as="section" className="pb-16 pt-6">
          {loading ? (
            <div className={cn("space-y-6")}>
              <Skeleton className={cn("h-10 w-2/3 rounded-lg")} />
              <Skeleton className={cn("h-5 w-full max-w-xl rounded-md")} />
              <Skeleton className={cn("mt-2 h-28 w-full rounded-xl")} />
              <Skeleton className={cn("mt-4 h-64 w-full rounded-xl")} />
            </div>
          ) : isError ? (
            <>
              <PageHeader
                description="We could not load this service just now."
                eyebrow="Coordination · Service"
                title="Service workspace"
              />
              <Alert className={cn("mt-6")} variant="destructive">
                <Icon name="Warning2" size={16} />
                <AlertTitle>This service could not be loaded</AlertTitle>
                <AlertDescription>
                  <div className={cn("flex flex-wrap items-center gap-3")}>
                    <span>
                      We could not retrieve the workspace for this service.
                    </span>
                    <MainButton onClick={retry} size="sm" variant="outline">
                      Try again
                    </MainButton>
                  </div>
                </AlertDescription>
              </Alert>
            </>
          ) : !resolved || !engagement || !deliveryPackage ? (
            <EmptyState
              className={cn("mt-4 bg-surface border border-border")}
              icon={<Icon name="SearchNormal" size={20} />}
              title="Service not found"
              description="This service no longer exists, or it belongs to a different event. Head back to the Services register to pick another."
              actions={
                <MainButton href={servicesHref} variant="primary">
                  Back to Services
                </MainButton>
              }
            />
          ) : (
            <>
              <PageHeader
                description={engagement.brief}
                title={engagement.name}
                actions={
                  canManageSourcing ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {engagement.lifecycleStatus === "CONTRACTED" ? (
                        <MainButton
                          isDisabled={transitionEngagement.isPending}
                          isLoading={transitionEngagement.isPending}
                          onClick={() =>
                            transitionEngagement.mutate(
                              {
                                packageId: deliveryPackage.id,
                                engagementId: engagement.id,
                                status: "IN_DELIVERY",
                              },
                              {
                                onError: (error) =>
                                  feedback.error(
                                    error,
                                    "Unable to start service delivery.",
                                  ),
                              },
                            )
                          }
                          variant="primary"
                        >
                          Start service delivery
                        </MainButton>
                      ) : null}
                      {engagement.lifecycleStatus === "IN_DELIVERY" &&
                      engagement.completionCheck &&
                      serviceDeliverables.length === 0 ? (
                        <MainButton
                          isDisabled={transitionEngagement.isPending}
                          isLoading={transitionEngagement.isPending}
                          onClick={() =>
                            transitionEngagement.mutate(
                              {
                                packageId: deliveryPackage.id,
                                engagementId: engagement.id,
                                status: "DELIVERED",
                              },
                              {
                                onError: (error) =>
                                  feedback.error(
                                    error,
                                    "Unable to mark the service delivered.",
                                  ),
                              },
                            )
                          }
                          variant="outline"
                        >
                          Mark service delivered
                        </MainButton>
                      ) : null}
                      <MainButton
                        icon={<Icon name="Edit" size={16} />}
                        isLeftIconVisible
                        onClick={() => setEditServiceOpen(true)}
                        variant="outline"
                      >
                        Edit service
                      </MainButton>
                    </div>
                  ) : null
                }
              />

              {/* Facts panel: what this belongs to, what it costs, when it is
                  due, and where it stands — one quiet subtle surface, no borders,
                  the same grammar as Master Plan's commercial control. */}
              <section
                className={cn(
                  "mt-6 rounded-lg border border-border bg-surface px-4 py-4 sm:px-5",
                )}
              >
                <div className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-3 xl:grid-cols-5">
                  <div>
                    <p className="m-0 text-xs font-medium text-foreground-muted">
                      Owning package
                    </p>
                    <p className="m-0 mt-1 break-words text-sm font-medium">
                      {masterPlanHref ? (
                        <Link
                          className="text-foreground underline-offset-4 hover:underline"
                          href={masterPlanHref}
                        >
                          {deliveryPackage.name}
                        </Link>
                      ) : (
                        deliveryPackage.name
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="m-0 text-xs font-medium text-foreground-muted">
                      Service estimate
                    </p>
                    <p
                      className={cn(
                        "m-0 mt-1 text-sm font-medium",
                        uncosted ? "text-danger" : "text-foreground",
                      )}
                    >
                      <NumericText>
                        {uncosted
                          ? "Needs estimate"
                          : formatMoney(engagement.estimatedAmount, currency)}
                      </NumericText>
                    </p>
                  </div>
                  <div>
                    <p className="m-0 text-xs font-medium text-foreground-muted">
                      Target delivery
                    </p>
                    <p className="m-0 mt-1 text-sm font-medium text-foreground">
                      <NumericText>{targetDate ?? "Not set"}</NumericText>
                    </p>
                  </div>
                  <div>
                    <p className="m-0 text-xs font-medium text-foreground-muted">
                      Service coordinator
                    </p>
                    <p className="m-0 mt-1 break-words text-sm font-medium text-foreground">
                      {coordinatorName}
                    </p>
                  </div>
                  <div>
                    <p className="m-0 text-xs font-medium text-foreground-muted">
                      Service status
                    </p>
                    <div className="mt-1">
                      <Badge
                        variant={
                          isCancelled
                            ? "danger"
                            : uncosted
                              ? "warning"
                              : "secondary"
                        }
                      >
                        {ENGAGEMENT_STATUS_LABELS[engagement.lifecycleStatus]}
                      </Badge>
                    </div>
                  </div>
                </div>
              </section>

              <section
                aria-labelledby="service-deliverables-heading"
                className={cn("mt-8")}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2
                      className="m-0 text-lg font-semibold text-foreground"
                      id="service-deliverables-heading"
                    >
                      Service outcomes
                    </h2>
                    <p className="m-0 mt-1 text-sm text-foreground-muted">
                      What this service must hand over, or how the team will
                      confirm the service is complete.
                    </p>
                  </div>
                  <MainButton
                    href={packageWorkspaceHref}
                    size="sm"
                    variant="outline"
                  >
                    Open package outputs
                  </MainButton>
                </div>
                {engagement.completionCheck ? (
                  <div className="mt-4 rounded-lg border border-border bg-surface-subtle p-4">
                    <h3 className="m-0 text-sm font-semibold text-foreground">
                      Service-level completion check
                    </h3>
                    <p className="mb-0 mt-2 whitespace-pre-wrap text-sm text-foreground-muted">
                      {engagement.completionCheck}
                    </p>
                    {engagement.lifecycleStatus === "DELIVERED" &&
                    serviceDeliverables.length === 0 &&
                    canAcceptServiceCompletion ? (
                      <MainButton
                        className="mt-3"
                        onClick={() => setCompletionAcceptanceOpen(true)}
                        variant="primary"
                      >
                        Confirm service completion
                      </MainButton>
                    ) : null}
                  </div>
                ) : null}
                {serviceDeliverables.length === 0 ? (
                  <p className="mt-4 text-sm text-foreground-muted">
                    {engagement.completionCheck
                      ? "No separate handover is expected. The service completion check above will be used to confirm the work is complete."
                      : "No handover has been added for this service yet. Add one or record a service completion check before submitting the package for approval."}
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {serviceDeliverables.map((deliverable) => (
                      <article
                        className="rounded-lg border border-border bg-surface p-4"
                        key={deliverable.id}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="m-0 text-sm font-semibold text-foreground">
                              {deliverable.name}
                            </h3>
                            {deliverable.description ? (
                              <p className="m-0 mt-1 text-sm text-foreground-muted">
                                {deliverable.description}
                              </p>
                            ) : null}
                          </div>
                          <Badge variant="secondary">
                            {DELIVERABLE_STATUS_LABELS[deliverable.status]}
                          </Badge>
                        </div>
                        <p className="mb-0 mt-3 text-sm font-medium text-foreground">
                          Accepted when
                        </p>
                        <p className="mb-0 mt-1 text-sm text-foreground-muted">
                          {deliverable.acceptanceCriteria}
                        </p>
                        <p className="mb-0 mt-2 text-xs text-foreground-muted">
                          Due {formatDate(deliverable.dueDate) ?? "date not set"}
                          {deliverable.ownerPackageMemberId
                            ? ` · Owner: ${packageMemberNameById.get(deliverable.ownerPackageMemberId) ?? "Former package member"}`
                            : " · Owner not assigned"}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              {isCancelled ? (
                <>
                  <Alert className={cn("mt-8")}>
                    <Icon name="Warning2" size={16} />
                    <AlertTitle>
                      This service engagement was cancelled
                    </AlertTitle>
                    <AlertDescription>
                      It is kept for reference. Sourcing and delivery actions
                      are no longer available for a cancelled engagement.
                    </AlertDescription>
                  </Alert>
                </>
              ) : (
                <>
                  {/* Sourcing (the large chunk) beside the lifecycle checklist,
                      so the live work leads and the journey rides alongside it
                      as a slim reference. */}
                  <div className="mt-8">
                    <section
                      aria-labelledby="service-sourcing-heading"
                      className="min-w-0"
                    >
                      <div className="mb-4">
                        <h2
                          className="m-0 text-lg font-semibold text-foreground"
                          id="service-sourcing-heading"
                        >
                          Supplier sourcing
                        </h2>
                        <p className="m-0 mt-1 text-sm text-foreground-muted">
                          Quote requests, supplier responses and award decisions
                          for this service.
                        </p>
                      </div>
                      {sourcingComplete ? (
                        <div className="rounded-lg border border-border bg-surface p-5 sm:p-6">
                          <div className="flex flex-wrap items-start justify-between gap-5">
                            <div className="min-w-0">
                              <p className="m-0 text-xs font-medium text-foreground-muted">
                                Selected supplier
                              </p>
                              <h3 className="m-0 mt-1 text-lg font-semibold text-foreground">
                                {awardedSupplier?.providerName ??
                                  "Supplier selected"}
                              </h3>
                              <p className="m-0 mt-3 flex items-center gap-2 text-sm text-foreground">
                                <Icon
                                  className="text-success"
                                  name="TickCircle"
                                  size={16}
                                />
                                {
                                  ENGAGEMENT_STATUS_LABELS[
                                    engagement.lifecycleStatus
                                  ]
                                }
                              </p>
                            </div>
                            <div className="sm:text-right">
                              <p className="m-0 text-xs font-medium text-foreground-muted">
                                Agreed quote
                              </p>
                              <p className="m-0 mt-1 text-lg font-semibold text-foreground">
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
                            <>
                              <MainButton
                                className="mt-5"
                                icon={<Icon name="DocumentText" size={16} />}
                                isLeftIconVisible
                                onClick={() => setSourcingRecordOpen(true)}
                                size="sm"
                                variant="outline"
                              >
                                View shortlist and quote record
                              </MainButton>
                              <AppDialog
                                className="sm:max-w-2xl"
                                description={`Supplier shortlist and quote history for ${engagement.name}.`}
                                open={sourcingRecordOpen}
                                title="Sourcing record"
                                onOpenChange={setSourcingRecordOpen}
                              >
                                <RfpWorkingPanel
                                  canManage={false}
                                  currency={currency}
                                  need={resolved}
                                  pending={{
                                    issue: issueRfp.isPending,
                                    invite: inviteRfpCandidate.isPending,
                                    revoke:
                                      revokeRfpCandidateInvitation.isPending,
                                    recommend: recommendProposal.isPending,
                                    award: awardProposal.isPending,
                                    contract: transitionEngagement.isPending,
                                  }}
                                  showIdentity={false}
                                  showScope={false}
                                  onAward={(rfpId, proposalId) =>
                                    awardProposal.mutate({ rfpId, proposalId })
                                  }
                                  onConfirmContract={() =>
                                    transitionEngagement.mutate({
                                      packageId: deliveryPackage.id,
                                      engagementId: engagement.id,
                                      status: "CONTRACTED",
                                    })
                                  }
                                  onIssueRfp={(rfpId) => issueRfp.mutate(rfpId)}
                                  onInviteCandidate={(
                                    candidate,
                                    recipientEmail,
                                  ) =>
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
                                  onExtendDeadline={() =>
                                    setExtendDeadlineOpen(true)
                                  }
                                  onPrepareRfp={() => setCreateRfpOpen(true)}
                                  onEditRfp={() => setCreateRfpOpen(true)}
                                  onRecommend={(rfpId, proposalId) =>
                                    recommendProposal.mutate({
                                      rfpId,
                                      proposalId,
                                    })
                                  }
                                  onRecordProposal={setProposalCandidate}
                                  onShortlist={() => setShortlistOpen(true)}
                                  rfp={rfp}
                                />
                              </AppDialog>
                            </>
                          ) : null}
                        </div>
                      ) : uncosted ? (
                        <Alert>
                          <Icon name="WalletMoney" size={16} />
                          <AlertTitle>
                            Estimate the service before sourcing
                          </AlertTitle>
                          <AlertDescription>
                            <div
                              className={cn(
                                "mt-1 flex flex-wrap items-center justify-between gap-3",
                              )}
                            >
                              <span>
                                Record a realistic working estimate so supplier
                                proposals can be assessed against the package
                                budget.
                              </span>
                              {canManageSourcing ? (
                                <MainButton
                                  onClick={() => setEditServiceOpen(true)}
                                  size="sm"
                                  variant="outline"
                                >
                                  Add service estimate
                                </MainButton>
                              ) : null}
                            </div>
                          </AlertDescription>
                        </Alert>
                      ) : (
                        <RfpWorkingPanel
                          canManage={canManageSourcing}
                          currency={currency}
                          need={resolved}
                          pending={{
                            issue: issueRfp.isPending,
                            invite: inviteRfpCandidate.isPending,
                            revoke: revokeRfpCandidateInvitation.isPending,
                            recommend: recommendProposal.isPending,
                            award: awardProposal.isPending,
                            contract: transitionEngagement.isPending,
                          }}
                          showIdentity={false}
                          showScope={false}
                          onAward={(rfpId, proposalId) =>
                            awardProposal.mutate({ rfpId, proposalId })
                          }
                          onConfirmContract={() =>
                            transitionEngagement.mutate({
                              packageId: deliveryPackage.id,
                              engagementId: engagement.id,
                              status: "CONTRACTED",
                            })
                          }
                          onIssueRfp={(rfpId) => issueRfp.mutate(rfpId)}
                          onInviteCandidate={(candidate, recipientEmail) =>
                            inviteRfpCandidate
                              .mutateAsync({
                                rfpId: rfp!.id,
                                candidateId: candidate.id,
                                recipientEmail,
                              })
                              .then(() => undefined)
                          }
                          onRevokeCandidate={(candidate) =>
                            revokeRfpCandidateInvitation
                              .mutateAsync({
                                rfpId: rfp!.id,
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
                          onRecordProposal={(candidate) =>
                            setProposalCandidate(candidate)
                          }
                          onShortlist={() => setShortlistOpen(true)}
                          rfp={rfp}
                        />
                      )}
                    </section>
                  </div>

                  <section
                    aria-labelledby="service-commercial-trail"
                    className="mt-8 rounded-lg border border-border bg-surface p-5 sm:p-6"
                  >
                    <div
                      className={cn(
                        "flex flex-wrap items-start justify-between gap-4",
                      )}
                    >
                      <div>
                        <h2
                          className="m-0 text-lg font-semibold text-foreground"
                          id="service-commercial-trail"
                        >
                          Commercial record
                        </h2>
                        <p className="m-0 mt-1 text-sm text-foreground-muted">
                          Quotes, approvals and payments for this service.
                        </p>
                      </div>
                      <MainButton
                        href={`/events/${eventId}/budget`}
                        size="sm"
                        variant="outline"
                      >
                        View event budget
                      </MainButton>
                    </div>
                    {commercialTrail.length === 0 ? (
                      <div className="mt-5 flex items-start gap-3">
                        <Icon
                          className="mt-0.5 shrink-0 text-foreground-muted"
                          name="DocumentText"
                          size={16}
                        />
                        <div>
                          <p className="m-0 text-sm font-medium text-foreground">
                            No commercial entries yet
                          </p>
                          <p className="m-0 mt-1 text-sm text-foreground-muted">
                            Quotes, commitments, invoices and payments will
                            appear here when recorded.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <ol className="m-0 mt-5 space-y-3 p-0">
                        {commercialTrail.map((entry) => (
                          <li
                            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1"
                            key={entry.id}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <span className="text-sm font-semibold text-foreground">
                                  {commercialEntryLabel(entry)}
                                </span>
                                <Badge
                                  variant={
                                    entry.status === "APPROVED" ||
                                    entry.status === "POSTED"
                                      ? "success"
                                      : entry.status === "PENDING_APPROVAL"
                                        ? "warning"
                                        : "secondary"
                                  }
                                >
                                  {COMMERCIAL_STATUS_LABELS[entry.status] ??
                                    entry.status
                                      .replaceAll("_", " ")
                                      .toLowerCase()}
                                </Badge>
                              </div>
                              <p
                                className="m-0 mt-1 max-w-full truncate font-mono text-xs text-foreground-muted"
                                title={entry.reference ?? undefined}
                                aria-label={
                                  entry.reference
                                    ? `Reference ${entry.reference}`
                                    : "No reference"
                                }
                              >
                                {displayCommercialReference(entry.reference)}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="m-0 text-sm font-semibold tabular-nums text-foreground">
                                {entry.amount == null ? (
                                  <span className="text-foreground-muted">
                                    Amount not recorded
                                  </span>
                                ) : (
                                  <NumericText>
                                    {formatMoney(entry.amount, entry.currency)}
                                  </NumericText>
                                )}
                              </p>
                              <p className="m-0 mt-1 text-xs text-foreground-muted">
                                <NumericText>
                                  {formatDate(entry.effectiveDate) ??
                                    formatDate(entry.createdAt) ??
                                    "Date not recorded"}
                                </NumericText>
                              </p>
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </section>
                </>
              )}

              <EditProviderServiceDialog
                coordinators={serviceCoordinatorOptions}
                currentPackageMemberId={currentPackageMemberId}
                deliverables={deliveryPackage.deliverables}
                engagement={editServiceOpen ? engagement : null}
                eventId={eventId ?? ""}
                ownerOptions={outputOwnerOptions}
                packageId={deliveryPackage.id}
                onOpenChange={setEditServiceOpen}
              />

              <AppDialog
                className="sm:max-w-lg"
                description="Record what you checked when confirming this service is complete."
                footer={
                  <div className="flex justify-end gap-2">
                    <MainButton
                      variant="ghost"
                      onClick={() => setCompletionAcceptanceOpen(false)}
                    >
                      Cancel
                    </MainButton>
                    <MainButton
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
                    </MainButton>
                  </div>
                }
                open={completionAcceptanceOpen}
                title="Confirm service completion"
                onOpenChange={setCompletionAcceptanceOpen}
              >
                <Field>
                  <FieldLabel htmlFor="service-completion-note">
                    How was the completion check met?
                  </FieldLabel>
                  <Textarea
                    id="service-completion-note"
                    value={completionNote}
                    onChange={(event) => setCompletionNote(event.target.value)}
                  />
                </Field>
              </AppDialog>

              {!isCancelled ? (
                <CreateRfpDialog
                  isPending={rfp ? updateRfp.isPending : createRfp.isPending}
                  open={createRfpOpen}
                  rfp={rfp?.status === "DRAFT" ? rfp : null}
                  serviceBrief={engagement.brief}
                  serviceName={engagement.name}
                  onOpenChange={setCreateRfpOpen}
                  onSubmit={(input) => {
                    if (rfp?.status === "DRAFT") {
                      updateRfp.mutate(
                        { rfpId: rfp.id, ...input },
                        { onSuccess: () => setCreateRfpOpen(false) },
                      );
                      return;
                    }
                    createRfp.mutate(
                      {
                        packageId: deliveryPackage.id,
                        engagementId: engagement.id,
                        ...input,
                      },
                      { onSuccess: () => setCreateRfpOpen(false) },
                    );
                  }}
                />
              ) : null}

              {rfp ? (
                <ShortlistRfpVendorDialog
                  isPending={shortlistVendor.isPending}
                  open={shortlistOpen}
                  serviceName={engagement.name}
                  shortlistedProviderIds={rfp.candidates.map(
                    (candidate) => candidate.providerId,
                  )}
                  onOpenChange={setShortlistOpen}
                  onShortlist={(providerId) =>
                    shortlistVendor.mutate({ rfpId: rfp.id, providerId })
                  }
                />
              ) : null}

              {rfp ? (
                <ExtendRfpDeadlineDialog
                  open={extendDeadlineOpen}
                  pending={extendDeadline.isPending}
                  rfp={rfp}
                  onOpenChange={setExtendDeadlineOpen}
                  onSubmit={(responseDeadline) =>
                    extendDeadline.mutate(
                      { rfpId: rfp.id, responseDeadline },
                      { onSuccess: () => setExtendDeadlineOpen(false) },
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
                      { onSuccess: () => setProposalCandidate(null) },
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
