"use client";

import { EmptyState } from "@eventorch/ui/components/empty-state";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@eventorch/ui/components/toggle-group";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  useAwardRfpProposalMutation,
  useCoordinationCommercialWorkspace,
  useCreateProcurementRfpMutation,
  useIssueProcurementRfpMutation,
  useProcurementWorkspace,
  useRecommendRfpProposalMutation,
  useRecordRfpProposalMutation,
  useShortlistRfpVendorMutation,
  useTransitionPackageEngagementMutation,
} from "../../../hooks/use-corporate-plan";
import { useEventAuthorization } from "../../../hooks/use-planner-event";
import { canEventAction } from "../../../lib/event-authorization";
import type {
  DeliveryPackage,
  ServiceEngagement,
} from "../../../types/coordination-commercial";
import type { ProcurementRfp, RfpCandidate } from "../../../types/procurement";
import { DesignShell } from "../../dashboards/shared/design-shell";
import {
  PROCUREMENT_STAGES,
  type ProcurementStageKey,
  RFP_CANDIDATE_STATUS_LABELS,
  RFP_PROPOSAL_STATUS_LABELS,
  RFP_STATUS_LABELS,
  procurementStage,
} from "../planner-language";
import { CreateRfpDialog } from "./create-rfp-dialog";
import { RecordRfpProposalDialog } from "./record-rfp-proposal-dialog";
import { ShortlistRfpVendorDialog } from "./shortlist-rfp-vendor-dialog";

/** Formats a commercial figure with the given currency, no decimals. */
function formatMoney(amount: number | null | undefined, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount ?? 0);
}

// One restrained text colour per procurement stage — no pills. A backlog item
// that still needs an RFP reads quiet; work in market reads primary; proposals
// waiting on the planner's decision read warning; an awarded need reads success.
const STAGE_TONE: Record<ProcurementStageKey, string> = {
  TO_PREPARE: "text-foreground-muted",
  DRAFTING: "text-primary",
  IN_MARKET: "text-primary",
  EVALUATING: "text-warning",
  AWARDED: "text-success",
};

/** One service need paired with its owning package and its RFP (if any yet). */
interface ProcurementNeed {
  readonly deliveryPackage: DeliveryPackage;
  readonly engagement: ServiceEngagement;
  readonly rfp: ProcurementRfp | null;
}

interface ProcurementPositionProps {
  readonly needs: readonly ProcurementNeed[];
}

/**
 * The quiet procurement funnel readout at the top of the worklist — the sibling
 * of the Services register's sourcing-position strip. It states how many service
 * needs there are and where they sit between "still needs an RFP" and "awarded",
 * so the planner sees the whole procurement picture before working one RFP.
 */
function ProcurementPosition({ needs }: ProcurementPositionProps) {
  const countInStage = (key: ProcurementStageKey) =>
    needs.filter((need) => procurementStage(need.rfp?.status) === key).length;

  const figures = [
    { label: "Service needs", value: String(needs.length) },
    { label: "To prepare", value: String(countInStage("TO_PREPARE")) },
    {
      label: "In market",
      value: String(countInStage("DRAFTING") + countInStage("IN_MARKET")),
      tone: STAGE_TONE.IN_MARKET,
    },
    {
      label: "Evaluating",
      value: String(countInStage("EVALUATING")),
      tone: STAGE_TONE.EVALUATING,
    },
    {
      label: "Awarded",
      value: String(countInStage("AWARDED")),
      tone: STAGE_TONE.AWARDED,
    },
  ];

  return (
    <section
      aria-label="Procurement position"
      className={cn(
        "mt-7 rounded-xl bg-surface-subtle px-5 py-5 shadow-xs lg:px-6",
      )}
    >
      <div className={cn("grid grid-cols-2 gap-5 lg:grid-cols-5")}>
        {figures.map((figure) => (
          <div key={figure.label}>
            <p className={cn("m-0 text-xs")}>{figure.label}</p>
            <p
              className={cn(
                "m-0 mt-2 text-xl font-semibold tracking-tight text-foreground",
                figure.tone,
              )}
            >
              <NumericText>{figure.value}</NumericText>
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

interface WorklistItemProps {
  readonly need: ProcurementNeed;
  readonly isActive: boolean;
  readonly onSelect: () => void;
}

/** One selectable service need in the worklist rail, with its quiet stage label. */
function WorklistItem({ need, isActive, onSelect }: WorklistItemProps) {
  const stage = procurementStage(need.rfp?.status);
  const stageLabel = need.rfp
    ? RFP_STATUS_LABELS[need.rfp.status]
    : "No RFP prepared";
  return (
    <button
      className={cn(
        "block w-full rounded-lg border-l-2 border-transparent px-3 py-3 text-left transition-colors",
        isActive
          ? "border-primary bg-primary-subtle"
          : "hover:bg-surface-subtle",
      )}
      onClick={onSelect}
      type="button"
    >
      <span className={cn("block text-sm font-medium text-foreground")}>
        {need.engagement.name}
      </span>
      <span className={cn("mt-1 block text-xs", STAGE_TONE[stage])}>
        {stageLabel}
      </span>
    </button>
  );
}

interface ServiceHeaderProps {
  readonly need: ProcurementNeed;
  readonly currency: string;
}

/** The identity block at the top of the working panel: what is being sourced. */
function ServiceHeader({ need, currency }: ServiceHeaderProps) {
  const uncosted = !need.engagement.estimatedAmount;
  return (
    <div>
      <p className={cn("m-0 text-xs font-semibold uppercase tracking-widest text-primary")}>
        {need.deliveryPackage.name}
      </p>
      <div className={cn("mt-1 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1")}>
        <h2 className={cn("m-0 text-2xl font-semibold tracking-tight text-foreground")}>
          {need.engagement.name}
        </h2>
        <p
          className={cn(
            "m-0 text-sm font-semibold",
            uncosted ? "text-danger" : "text-foreground",
          )}
        >
          <NumericText>
            {formatMoney(need.engagement.estimatedAmount, currency)}
          </NumericText>
          <span className={cn("ml-1 text-xs font-normal", uncosted ? "text-danger" : "text-foreground-muted")}>
            {uncosted ? "needs estimate" : "estimated"}
          </span>
        </p>
      </div>
      <p className={cn("m-0 mt-3 max-w-2xl text-sm leading-relaxed text-foreground-muted")}>
        {need.engagement.brief}
      </p>
    </div>
  );
}

/** Maps a procurement stage to the status band's tone in the working panel. */
function stageBandTone(stage: ProcurementStageKey): "info" | "warn" | "ok" | "neutral" {
  if (stage === "AWARDED") return "ok";
  if (stage === "EVALUATING") return "warn";
  if (stage === "IN_MARKET" || stage === "DRAFTING") return "info";
  return "neutral";
}

/**
 * Run vendor sourcing to a signed award. This is the procurement execution
 * workspace — the action counterpart to the read-only Services register. It
 * shows the whole procurement funnel, lets the planner work one RFP at a time
 * from a package-grouped worklist, and drives each service need from "needs an
 * RFP" through proposals to the award decision.
 */
export function VendorsView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const searchParams = useSearchParams();
  const requestedServiceId = searchParams.get("serviceId");

  const commercial = useCoordinationCommercialWorkspace(eventId);
  const procurement = useProcurementWorkspace(eventId);
  const authorization = useEventAuthorization(eventId);
  const actor = authorization.data
    ? {
        role: authorization.data.myEventRole,
        permissions: authorization.data.myPermissions,
      }
    : null;
  // Sourcing changes commit money and issue obligations to vendors, so every
  // mutation is gated on coordination governance; a read-only viewer sees the
  // worklist and proposals but none of the action controls.
  const canManage = canEventAction(actor, "GOVERN_COORDINATION");

  const createRfp = useCreateProcurementRfpMutation(eventId);
  const shortlistVendor = useShortlistRfpVendorMutation(eventId);
  const issueRfp = useIssueProcurementRfpMutation(eventId);
  const recordProposal = useRecordRfpProposalMutation(eventId);
  const recommendProposal = useRecommendRfpProposalMutation(eventId);
  const awardProposal = useAwardRfpProposalMutation(eventId);
  const transitionEngagement = useTransitionPackageEngagementMutation(eventId);

  const currency =
    commercial.data?.budget?.currency ??
    commercial.data?.guardrail?.currency ??
    "GBP";

  // Every live service need paired with its package and current RFP. Cancelled
  // packages and engagements are excluded — they are not live procurement work.
  const needs = useMemo<ProcurementNeed[]>(() => {
    const rfpByEngagement = new Map(
      (procurement.data?.rfps ?? []).map((rfp) => [rfp.serviceEngagementId, rfp]),
    );
    return (commercial.data?.packages ?? [])
      .filter((item) => item.lifecycleStatus !== "CANCELLED")
      .flatMap((deliveryPackage) =>
        deliveryPackage.serviceEngagements
          .filter((engagement) => engagement.lifecycleStatus !== "CANCELLED")
          .map((engagement) => ({
            deliveryPackage,
            engagement,
            rfp: rfpByEngagement.get(engagement.id) ?? null,
          })),
      );
  }, [commercial.data?.packages, procurement.data?.rfps]);

  const [stageFilter, setStageFilter] = useState<ProcurementStageKey | "ALL">(
    "ALL",
  );
  const [selectedNeedId, setSelectedNeedId] = useState<string | null>(null);
  const [createRfpOpen, setCreateRfpOpen] = useState(false);
  const [shortlistOpen, setShortlistOpen] = useState(false);
  const [proposalCandidate, setProposalCandidate] =
    useState<RfpCandidate | null>(null);
  const appliedServiceIdRef = useRef<string | null>(null);

  // Auto-select a need arrived at via a `?serviceId=` deep link (the Source
  // action on the Services register), once per distinct id after the packages
  // load, without ever overriding a manual selection made afterwards.
  useEffect(() => {
    if (!requestedServiceId) return;
    if (appliedServiceIdRef.current === requestedServiceId) return;
    if (needs.some((need) => need.engagement.id === requestedServiceId)) {
      setSelectedNeedId(requestedServiceId);
      appliedServiceIdRef.current = requestedServiceId;
    }
  }, [requestedServiceId, needs]);

  // Only offer filter chips for stages that actually contain work.
  const presentStages = useMemo(
    () =>
      PROCUREMENT_STAGES.filter((stage) =>
        needs.some((need) => procurementStage(need.rfp?.status) === stage.key),
      ),
    [needs],
  );

  const visibleNeeds =
    stageFilter === "ALL"
      ? needs
      : needs.filter(
          (need) => procurementStage(need.rfp?.status) === stageFilter,
        );

  // Group the visible needs under their package, preserving package order.
  const groups = useMemo(() => {
    const byPackage = new Map<string, ProcurementNeed[]>();
    for (const need of visibleNeeds) {
      const bucket = byPackage.get(need.deliveryPackage.id) ?? [];
      bucket.push(need);
      byPackage.set(need.deliveryPackage.id, bucket);
    }
    const order: { deliveryPackage: DeliveryPackage; needs: ProcurementNeed[] }[] =
      [];
    for (const need of visibleNeeds) {
      if (order.some((g) => g.deliveryPackage.id === need.deliveryPackage.id))
        continue;
      order.push({
        deliveryPackage: need.deliveryPackage,
        needs: byPackage.get(need.deliveryPackage.id) ?? [],
      });
    }
    return order;
  }, [visibleNeeds]);

  // The selected need falls back to the first visible one so the panel is never
  // empty while needs exist. The RFP is read from the freshest procurement data.
  const selectedNeed =
    needs.find((need) => need.engagement.id === selectedNeedId) ??
    visibleNeeds[0] ??
    needs[0] ??
    null;
  const selectedRfp =
    procurement.data?.rfps.find(
      (rfp) => rfp.serviceEngagementId === selectedNeed?.engagement.id,
    ) ?? null;
  const candidateById = useMemo(
    () =>
      new Map(
        (selectedRfp?.candidates ?? []).map((candidate) => [
          candidate.id,
          candidate,
        ]),
      ),
    [selectedRfp?.candidates],
  );

  const loading = commercial.isLoading || procurement.isLoading;
  const isError = commercial.isError || procurement.isError;
  const hasNeeds = needs.length > 0;

  /** Refetches both queries behind the page after a transient error. */
  const retry = () => {
    void commercial.refetch();
    void procurement.refetch();
  };

  return (
    <DesignShell active="coordination">
      {() => (
        <section
          className={cn(
            "mx-auto max-w-7xl px-4 pb-12 pt-8 sm:px-6 lg:px-10 lg:pb-16",
          )}
        >
          <PageHeader
            display
            description="Prepare an RFP from each service need, shortlist and invite vendors, compare proposals, and record the award — one auditable decision at a time."
            eyebrow="Coordination · Vendors"
            title="Run vendor sourcing to a signed award"
          />

          {isError ? (
            <InlineNotice
              className={cn("mt-6")}
              icon={<Icon name="AlertCircle" size={16} />}
              title="Vendor sourcing could not be loaded"
              tone="risk"
            >
              <div
                className={cn(
                  "mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted",
                )}
              >
                <span>We could not retrieve the procurement workspace.</span>
                <MainButton onClick={retry} size="sm" variant="outline">
                  Try again
                </MainButton>
              </div>
            </InlineNotice>
          ) : null}

          {loading ? (
            <div className={cn("mt-7")}>
              <Skeleton className={cn("h-28 w-full rounded-xl")} />
              <div className={cn("mt-8 grid gap-6 lg:grid-cols-[20rem_1fr]")}>
                <Skeleton className={cn("h-64 w-full rounded-xl")} />
                <Skeleton className={cn("h-64 w-full rounded-xl")} />
              </div>
            </div>
          ) : null}

          {!loading && !isError && !hasNeeds ? (
            <EmptyState
              className={cn("mt-6 bg-surface shadow-xs")}
              icon={<Icon name="People" size={20} />}
              title="No services need vendors yet"
              description="Vendor sourcing starts from a package's external service need. Add provider work to a delivery package on the Master Plan, then prepare its RFP here."
              actions={
                eventId ? (
                  <MainButton
                    href={`/events/${eventId}/coordination/master-plan`}
                    variant="primary"
                  >
                    Go to Master Plan
                  </MainButton>
                ) : undefined
              }
            />
          ) : null}

          {!loading && !isError && hasNeeds ? (
            <>
              <ProcurementPosition needs={needs} />

              {presentStages.length > 1 ? (
                <div className={cn("mt-8")}>
                  <ToggleGroup
                    aria-label="Filter service needs by procurement stage"
                    onValueChange={(next) => {
                      if (next)
                        setStageFilter(next as ProcurementStageKey | "ALL");
                    }}
                    size="sm"
                    type="single"
                    value={stageFilter}
                    variant="outline"
                  >
                    <ToggleGroupItem value="ALL">All</ToggleGroupItem>
                    {presentStages.map((stage) => (
                      <ToggleGroupItem key={stage.key} value={stage.key}>
                        {stage.label}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </div>
              ) : null}

              <div
                className={cn(
                  "mt-6 flex flex-col gap-6 lg:grid lg:grid-cols-[20rem_1fr] lg:items-start",
                )}
              >
                {/* Worklist rail. On mobile it drops below the working panel so a
                    tapped service's work is seen first, not after 15 rows. */}
                <aside className={cn("order-2 lg:order-1")}>
                  <p
                    className={cn(
                      "px-1 text-xs font-semibold uppercase tracking-widest text-foreground-muted",
                    )}
                  >
                    Service needs
                  </p>
                  {groups.length === 0 ? (
                    <p className={cn("mt-3 px-1 text-sm text-foreground-muted")}>
                      No service needs at this stage.
                    </p>
                  ) : (
                    <div className={cn("mt-3 space-y-5")}>
                      {groups.map((group) => (
                        <div key={group.deliveryPackage.id}>
                          <p
                            className={cn(
                              "px-3 text-xs font-medium text-foreground-muted",
                            )}
                          >
                            {group.deliveryPackage.name}
                          </p>
                          <div className={cn("mt-1 space-y-1")}>
                            {group.needs.map((need) => (
                              <WorklistItem
                                isActive={
                                  need.engagement.id ===
                                  selectedNeed?.engagement.id
                                }
                                key={need.engagement.id}
                                need={need}
                                onSelect={() =>
                                  setSelectedNeedId(need.engagement.id)
                                }
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </aside>

                {/* Working panel for the selected service need. */}
                <main
                  className={cn(
                    "order-1 min-w-0 rounded-xl bg-surface p-5 shadow-xs sm:p-6 lg:order-2",
                  )}
                >
                  {!selectedNeed ? (
                    <EmptyState
                      icon={<Icon name="FileText" size={20} />}
                      title="Select a service need"
                      description="Choose a service from the worklist to prepare or review its RFP."
                    />
                  ) : (
                    <div className={cn("space-y-6")}>
                      <ServiceHeader currency={currency} need={selectedNeed} />

                      {!selectedRfp ? (
                        // No RFP yet — the first procurement decision.
                        <InlineNotice
                          icon={<Icon name="FileText" size={16} />}
                          title="Start with the service brief"
                          tone="info"
                        >
                          <div className={cn("mt-1 space-y-3")}>
                            <p
                              className={cn(
                                "m-0 max-w-2xl text-sm leading-relaxed text-foreground-muted",
                              )}
                            >
                              Prepare the requested scope, proposal deadline, and
                              evaluation criteria. Vendors are shortlisted only
                              after the RFP has been reviewed.
                            </p>
                            {canManage ? (
                              <MainButton
                                icon={<Icon name="Plus" size={14} />}
                                isLeftIconVisible
                                onClick={() => setCreateRfpOpen(true)}
                                variant="primary"
                              >
                                Prepare RFP
                              </MainButton>
                            ) : (
                              <p className={cn("m-0 text-xs text-foreground-muted")}>
                                You can view sourcing but not change it.
                              </p>
                            )}
                          </div>
                        </InlineNotice>
                      ) : (
                        <>
                          {/* RFP status band + the stage's headline action. */}
                          <InlineNotice
                            icon={<Icon name="Briefcase" size={16} />}
                            title={RFP_STATUS_LABELS[selectedRfp.status]}
                            tone={stageBandTone(
                              procurementStage(selectedRfp.status),
                            )}
                          >
                            <div
                              className={cn(
                                "mt-1 flex flex-wrap items-center gap-x-4 gap-y-2",
                              )}
                            >
                              <p
                                className={cn(
                                  "m-0 max-w-2xl text-sm leading-relaxed text-foreground-muted",
                                )}
                              >
                                {selectedRfp.scope}
                              </p>
                              {canManage &&
                              selectedRfp.status === "DRAFT" ? (
                                <div className={cn("flex flex-wrap gap-2")}>
                                  <MainButton
                                    onClick={() => setShortlistOpen(true)}
                                    size="sm"
                                    variant="outline"
                                  >
                                    Shortlist vendors
                                  </MainButton>
                                  <MainButton
                                    isDisabled={
                                      issueRfp.isPending ||
                                      selectedRfp.candidates.length === 0
                                    }
                                    isLoading={issueRfp.isPending}
                                    onClick={() =>
                                      issueRfp.mutate(selectedRfp.id)
                                    }
                                    size="sm"
                                    variant="primary"
                                  >
                                    Issue RFP
                                  </MainButton>
                                </div>
                              ) : null}
                              {canManage &&
                              selectedRfp.status === "AWARDED" &&
                              selectedNeed.engagement.lifecycleStatus ===
                                "AWARDED" ? (
                                <MainButton
                                  isDisabled={transitionEngagement.isPending}
                                  isLoading={transitionEngagement.isPending}
                                  onClick={() =>
                                    transitionEngagement.mutate({
                                      packageId: selectedNeed.deliveryPackage.id,
                                      engagementId: selectedNeed.engagement.id,
                                      status: "CONTRACTED",
                                    })
                                  }
                                  size="sm"
                                  variant="primary"
                                >
                                  Confirm contract signed
                                </MainButton>
                              ) : null}
                            </div>
                          </InlineNotice>

                          {/* Vendor shortlist. */}
                          <section>
                            <div
                              className={cn(
                                "flex items-center justify-between gap-3",
                              )}
                            >
                              <h3
                                className={cn(
                                  "m-0 text-sm font-semibold text-foreground",
                                )}
                              >
                                Vendor shortlist
                              </h3>
                              <span
                                className={cn("text-xs text-foreground-muted")}
                              >
                                <NumericText>
                                  {`${selectedRfp.candidates.length} shortlisted`}
                                </NumericText>
                              </span>
                            </div>
                            {selectedRfp.candidates.length === 0 ? (
                              <p
                                className={cn(
                                  "mt-2 text-sm text-foreground-muted",
                                )}
                              >
                                No vendors shortlisted yet.
                              </p>
                            ) : (
                              <div
                                className={cn(
                                  "mt-3 divide-y divide-border rounded-xl bg-surface-subtle px-4",
                                )}
                              >
                                {selectedRfp.candidates.map((candidate) => (
                                  <div
                                    className={cn(
                                      "flex flex-wrap items-center justify-between gap-3 py-3",
                                    )}
                                    key={candidate.id}
                                  >
                                    <div className={cn("min-w-0")}>
                                      <p
                                        className={cn(
                                          "m-0 text-sm font-medium text-foreground",
                                        )}
                                      >
                                        {candidate.providerName}
                                      </p>
                                      <p
                                        className={cn(
                                          "m-0 mt-0.5 text-xs text-foreground-muted",
                                        )}
                                      >
                                        {RFP_CANDIDATE_STATUS_LABELS[
                                          candidate.status
                                        ] ?? candidate.status}
                                      </p>
                                    </div>
                                    {canManage &&
                                    candidate.status === "INVITED" ? (
                                      <MainButton
                                        onClick={() =>
                                          setProposalCandidate(candidate)
                                        }
                                        size="sm"
                                        variant="outline"
                                      >
                                        Record proposal
                                      </MainButton>
                                    ) : null}
                                  </div>
                                ))}
                              </div>
                            )}
                          </section>

                          {/* Proposal comparison + the award decision. */}
                          {selectedRfp.proposals.length > 0 ? (
                            <section>
                              <div
                                className={cn(
                                  "flex items-center justify-between gap-3",
                                )}
                              >
                                <h3
                                  className={cn(
                                    "m-0 text-sm font-semibold text-foreground",
                                  )}
                                >
                                  Proposal comparison
                                </h3>
                                <span
                                  className={cn(
                                    "text-xs text-foreground-muted",
                                  )}
                                >
                                  <NumericText>
                                    {`${selectedRfp.proposals.length} received`}
                                  </NumericText>
                                </span>
                              </div>
                              <div className={cn("mt-3 space-y-3")}>
                                {selectedRfp.proposals.map((proposal) => {
                                  const vendor = candidateById.get(
                                    proposal.candidateId,
                                  );
                                  const selected =
                                    proposal.status === "RECOMMENDED" ||
                                    proposal.status === "AWARDED";
                                  return (
                                    <div
                                      className={cn(
                                        "rounded-xl bg-surface-subtle p-4 shadow-xs",
                                        proposal.status === "AWARDED" &&
                                          "ring-1 ring-success",
                                      )}
                                      key={proposal.id}
                                    >
                                      <div
                                        className={cn(
                                          "flex flex-wrap items-start justify-between gap-3",
                                        )}
                                      >
                                        <div className={cn("min-w-0")}>
                                          <p
                                            className={cn(
                                              "m-0 text-sm font-semibold text-foreground",
                                            )}
                                          >
                                            {vendor?.providerName ??
                                              "Vendor proposal"}
                                          </p>
                                          <p
                                            className={cn(
                                              "m-0 mt-1 text-lg font-semibold text-foreground",
                                            )}
                                          >
                                            <NumericText>
                                              {formatMoney(
                                                proposal.proposedAmount,
                                                proposal.currency,
                                              )}
                                            </NumericText>
                                          </p>
                                        </div>
                                        <span
                                          className={cn(
                                            "text-xs font-medium",
                                            selected
                                              ? "text-success"
                                              : "text-foreground-muted",
                                          )}
                                        >
                                          {RFP_PROPOSAL_STATUS_LABELS[
                                            proposal.status
                                          ] ?? proposal.status}
                                        </span>
                                      </div>
                                      <p
                                        className={cn(
                                          "m-0 mt-3 text-sm leading-relaxed text-foreground-muted",
                                        )}
                                      >
                                        {proposal.deliverySummary}
                                      </p>
                                      {canManage ? (
                                        <div
                                          className={cn(
                                            "mt-4 flex justify-end gap-2",
                                          )}
                                        >
                                          {proposal.status !== "RECOMMENDED" &&
                                          proposal.status !== "AWARDED" ? (
                                            <MainButton
                                              isDisabled={
                                                recommendProposal.isPending
                                              }
                                              isLoading={
                                                recommendProposal.isPending
                                              }
                                              onClick={() =>
                                                recommendProposal.mutate({
                                                  rfpId: selectedRfp.id,
                                                  proposalId: proposal.id,
                                                })
                                              }
                                              size="sm"
                                              variant="outline"
                                            >
                                              Recommend vendor
                                            </MainButton>
                                          ) : null}
                                          {proposal.status === "RECOMMENDED" ? (
                                            <MainButton
                                              isDisabled={
                                                awardProposal.isPending
                                              }
                                              isLoading={awardProposal.isPending}
                                              onClick={() =>
                                                awardProposal.mutate({
                                                  rfpId: selectedRfp.id,
                                                  proposalId: proposal.id,
                                                })
                                              }
                                              size="sm"
                                              variant="primary"
                                            >
                                              Award vendor
                                            </MainButton>
                                          ) : null}
                                        </div>
                                      ) : null}
                                    </div>
                                  );
                                })}
                              </div>
                            </section>
                          ) : null}
                        </>
                      )}
                    </div>
                  )}
                </main>
              </div>
            </>
          ) : null}

          {selectedNeed ? (
            <CreateRfpDialog
              isPending={createRfp.isPending}
              open={createRfpOpen}
              serviceBrief={selectedNeed.engagement.brief}
              serviceName={selectedNeed.engagement.name}
              onOpenChange={setCreateRfpOpen}
              onSubmit={(input) =>
                createRfp.mutate(
                  {
                    packageId: selectedNeed.deliveryPackage.id,
                    engagementId: selectedNeed.engagement.id,
                    ...input,
                  },
                  { onSuccess: () => setCreateRfpOpen(false) },
                )
              }
            />
          ) : null}

          {selectedRfp ? (
            <ShortlistRfpVendorDialog
              isPending={shortlistVendor.isPending}
              open={shortlistOpen}
              shortlistedProviderIds={selectedRfp.candidates.map(
                (candidate) => candidate.providerId,
              )}
              onOpenChange={setShortlistOpen}
              onShortlist={(providerId) =>
                shortlistVendor.mutate({
                  rfpId: selectedRfp.id,
                  providerId,
                })
              }
            />
          ) : null}

          {selectedRfp && proposalCandidate ? (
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
                    rfpId: selectedRfp.id,
                    candidateId: proposalCandidate.id,
                    ...input,
                  },
                  { onSuccess: () => setProposalCandidate(null) },
                )
              }
            />
          ) : null}
        </section>
      )}
    </DesignShell>
  );
}
