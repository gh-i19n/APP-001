"use client";

import { NumericText } from "@eventorch/ui/components/numeric-text";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eventorch/ui/components/alert";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { useMemo } from "react";
import type {
  DeliveryPackage,
  ServiceEngagement,
} from "../../../types/coordination-commercial";
import type { ProcurementRfp, RfpCandidate } from "../../../types/procurement";
import {
  RFP_CANDIDATE_STATUS_LABELS,
  RFP_PROPOSAL_STATUS_LABELS,
  RFP_STATUS_LABELS,
} from "../planner-language";
import { ServiceIdentityHeader } from "./service-identity-header";

/** Formats a commercial figure with the given currency, no decimals. */
function formatMoney(amount: number | null | undefined, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount ?? 0);
}

export interface RfpWorkingPanelProps {
  /** The selected service need — the external work being sourced. */
  readonly need: {
    readonly engagement: ServiceEngagement;
    readonly deliveryPackage: DeliveryPackage;
  };
  /** The RFP for this need, or `null` if none has been prepared yet. */
  readonly rfp: ProcurementRfp | null;
  /** Currency for money display, resolved from the commercial workspace. */
  readonly currency: string;
  /** Whether the viewer holds `GOVERN_COORDINATION` — gates every action. */
  readonly canManage: boolean;
  /**
   * Whether to render the service identity block at the top of the panel.
   * Defaults to `true` (the Vendors worklist relies on it); the Service
   * Workspace passes `false` because its page header already shows identity.
   */
  readonly showIdentity?: boolean;
  /**
   * Whether to repeat the RFP scope line inside the status band. Defaults to
   * `true` (Vendors has no other place for it); the Service Workspace passes
   * `false` because its page header already shows the brief, so printing the
   * scope again here would just duplicate it.
   */
  readonly showScope?: boolean;
  /** Open the "prepare RFP" dialog (owned by the caller). */
  readonly onPrepareRfp: () => void;
  /** Open the editable RFP draft form (owned by the caller). */
  readonly onEditRfp: () => void;
  /** Open the "shortlist vendors" dialog (owned by the caller). */
  readonly onShortlist: () => void;
  /** Open the recovery dialog for an RFP whose response deadline has passed. */
  readonly onExtendDeadline: () => void;
  /** Open the "record proposal" dialog for a shortlisted candidate. */
  readonly onRecordProposal: (candidate: RfpCandidate) => void;
  /** Issue the drafted RFP to its shortlist. */
  readonly onIssueRfp: (rfpId: string) => void;
  /** Mark a received proposal as the recommended one. */
  readonly onRecommend: (rfpId: string, proposalId: string) => void;
  /** Award the recommended proposal. */
  readonly onAward: (rfpId: string, proposalId: string) => void;
  /** Confirm the signed contract, advancing the engagement to contracted. */
  readonly onConfirmContract: () => void;
  /** Per-action loading flags, so each button shows its own spinner. */
  readonly pending: {
    readonly issue: boolean;
    readonly recommend: boolean;
    readonly award: boolean;
    readonly contract: boolean;
  };
}

/**
 * The per-service sourcing working panel — the single source of truth for the
 * RFP UI. Given one service need and its RFP, it renders the whole sourcing
 * story: identity header, RFP status band with the stage's headline action,
 * the vendor shortlist, and the proposal comparison with the award decision.
 *
 * It is a pure, props-only component with no page context of its own: it raises
 * every intent through `on*` callbacks and reads per-action spinners from
 * `pending`, so both the Vendors procurement queue and the single-service
 * Service Workspace render the exact same panel without duplicating this markup.
 */
export function RfpWorkingPanel({
  need,
  rfp,
  currency,
  canManage,
  showIdentity = true,
  showScope = true,
  onPrepareRfp,
  onEditRfp,
  onShortlist,
  onExtendDeadline,
  onRecordProposal,
  onIssueRfp,
  onRecommend,
  onAward,
  onConfirmContract,
  pending,
}: RfpWorkingPanelProps) {
  // Index this RFP's candidates by id so each proposal can name its vendor.
  const candidateById = useMemo(
    () =>
      new Map((rfp?.candidates ?? []).map((candidate) => [candidate.id, candidate])),
    [rfp?.candidates],
  );

  return (
    <div className={cn("space-y-6")}>
      {showIdentity ? (
        <ServiceIdentityHeader
          currency={currency}
          deliveryPackage={need.deliveryPackage}
          engagement={need.engagement}
        />
      ) : null}

      {!rfp ? (
        // No RFP yet — the first procurement decision.
        <section
          aria-labelledby="rfp-start-heading"
          className={cn("rounded-xl border border-border bg-surface-subtle p-4 sm:p-5")}
        >
          <div className={cn("flex items-start gap-3")}>
            <Icon className={cn("mt-0.5 shrink-0 text-primary")} name="DocumentText" size={18} />
            <div className={cn("min-w-0 space-y-3")}>
              <h3 className={cn("m-0 text-sm font-semibold text-foreground")} id="rfp-start-heading">
                Start with the service brief
              </h3>
            <p className={cn("m-0 mb-4 max-w-2xl text-sm leading-relaxed font-light")}>
              Prepare the requested scope, proposal deadline, and evaluation criteria.
              Vendors are shortlisted only after the RFP has been reviewed.
            </p>
            {canManage ? (
              <MainButton
                icon={<Icon name="Add" size={14} />}
                isLeftIconVisible
                onClick={onPrepareRfp}
                variant="primary"
                size="sm"
              >
                Prepare RFP
              </MainButton>
            ) : (
              <p className={cn("m-0 text-xs text-foreground-muted")}>
                You can view sourcing but not change it.
              </p>
            )}
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* RFP status band + the stage's headline action. */}
          <section
            aria-labelledby="rfp-status-heading"
            className={cn("rounded-xl border border-border bg-surface-subtle p-4 sm:p-5")}
          >
            <div className={cn("flex items-start gap-3")}>
              <Icon className={cn("mt-0.5 shrink-0 text-primary")} name="Briefcase" size={18} />
              <div className={cn("min-w-0 space-y-3")}>
                <h3 className={cn("m-0 text-sm font-semibold text-foreground")} id="rfp-status-heading">
                  {RFP_STATUS_LABELS[rfp.status]}
                </h3>
              {showScope ? (
                <p className={cn("m-0 max-w-2xl text-sm leading-relaxed text-foreground-muted")}>
                  {rfp.scope}
                </p>
              ) : null}
              {rfp.responseDeadlineMissed ? (
                <Alert className={cn("border-danger/30 bg-danger-subtle")}>
                  <Icon name="Warning2" size={16} />
                  <AlertTitle>No supplier responses</AlertTitle>
                  <AlertDescription>
                    <span className={cn("block")}>
                      The response deadline passed without a proposal. Add more
                      vendors or extend the response window before escalating
                      the sourcing risk.
                    </span>
                    {canManage ? (
                      <div className={cn("mt-3 flex flex-wrap gap-2")}>
                        <MainButton
                          onClick={onShortlist}
                          size="sm"
                          variant="outline"
                        >
                          Add vendors
                        </MainButton>
                        <MainButton
                          onClick={onExtendDeadline}
                          size="sm"
                          variant="outline"
                        >
                          Extend deadline
                        </MainButton>
                      </div>
                    ) : null}
                  </AlertDescription>
                </Alert>
              ) : null}
              {canManage && rfp.status === "DRAFT" ? (
                <div className={cn("flex flex-wrap gap-2")}>
                  <MainButton onClick={onEditRfp} size="sm" variant="outline">
                    Edit RFP
                  </MainButton>
                  <MainButton onClick={onShortlist} size="sm" variant="outline">
                    Shortlist vendors
                  </MainButton>
                  <MainButton
                    isDisabled={pending.issue || rfp.candidates.length === 0}
                    isLoading={pending.issue}
                    onClick={() => onIssueRfp(rfp.id)}
                    size="sm"
                    variant="primary"
                  >
                    Issue RFP
                  </MainButton>
                </div>
              ) : null}
              {canManage &&
              rfp.status === "AWARDED" &&
              need.engagement.lifecycleStatus === "AWARDED" ? (
                <MainButton
                  isDisabled={pending.contract}
                  isLoading={pending.contract}
                  onClick={onConfirmContract}
                  size="sm"
                  variant="primary"
                >
                  Confirm contract signed
                </MainButton>
              ) : null}
              </div>
            </div>
          </section>

          {/* Vendor shortlist. */}
          <section>
            <div className={cn("flex items-center justify-between gap-3")}>
              <h3 className={cn("m-0 text-sm font-semibold text-foreground")}>
                Vendor shortlist
              </h3>
              <span className={cn("text-xs text-foreground-muted")}>
                <NumericText>{`${rfp.candidates.length} shortlisted`}</NumericText>
              </span>
            </div>
            {rfp.candidates.length === 0 ? (
              <p className={cn("mt-2 text-sm text-foreground-muted")}>
                No vendors shortlisted yet.
              </p>
            ) : (
              <div className={cn("mt-3 divide-y divide-border rounded-xl bg-surface-subtle px-4")}>
                {rfp.candidates.map((candidate) => (
                  <div
                    className={cn("flex flex-wrap items-center justify-between gap-3 py-3")}
                    key={candidate.id}
                  >
                    <div className={cn("min-w-0")}>
                      <p className={cn("m-0 text-sm font-medium text-foreground")}>
                        {candidate.providerName}
                      </p>
                      <p className={cn("m-0 mt-0.5 text-xs text-foreground-muted")}>
                        {RFP_CANDIDATE_STATUS_LABELS[candidate.status] ?? candidate.status}
                      </p>
                    </div>
                    {canManage && candidate.status === "INVITED" ? (
                      <MainButton
                        onClick={() => onRecordProposal(candidate)}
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
          {rfp.proposals.length > 0 ? (
            <section>
              <div className={cn("flex items-center justify-between gap-3")}>
                <h3 className={cn("m-0 text-sm font-semibold text-foreground")}>
                  Proposal comparison
                </h3>
                <span className={cn("text-xs text-foreground-muted")}>
                  <NumericText>{`${rfp.proposals.length} received`}</NumericText>
                </span>
              </div>
              <div className={cn("mt-3 space-y-3")}>
                {rfp.proposals.map((proposal) => {
                  const vendor = candidateById.get(proposal.candidateId);
                  const selected =
                    proposal.status === "RECOMMENDED" || proposal.status === "AWARDED";
                  return (
                    <div
                      className={cn(
                        "rounded-xl bg-surface-subtle p-4 border border-border",
                        proposal.status === "AWARDED" && "ring-1 ring-success",
                      )}
                      key={proposal.id}
                    >
                      <div className={cn("flex flex-wrap items-start justify-between gap-3")}>
                        <div className={cn("min-w-0")}>
                          <p className={cn("m-0 text-sm font-semibold text-foreground")}>
                            {vendor?.providerName ?? "Vendor proposal"}
                          </p>
                          <p className={cn("m-0 mt-1 text-lg font-semibold text-foreground")}>
                            <NumericText>
                              {formatMoney(proposal.proposedAmount, proposal.currency)}
                            </NumericText>
                          </p>
                        </div>
                        <span
                          className={cn(
                            "text-xs font-medium",
                            selected ? "text-success" : "text-foreground-muted",
                          )}
                        >
                          {RFP_PROPOSAL_STATUS_LABELS[proposal.status] ?? proposal.status}
                        </span>
                      </div>
                      <p className={cn("m-0 mt-3 text-sm leading-relaxed text-foreground-muted")}>
                        {proposal.deliverySummary}
                      </p>
                      {canManage ? (
                        <div className={cn("mt-4 flex justify-end gap-2")}>
                          {proposal.status !== "RECOMMENDED" &&
                          proposal.status !== "AWARDED" ? (
                            <MainButton
                              isDisabled={pending.recommend}
                              isLoading={pending.recommend}
                              onClick={() => onRecommend(rfp.id, proposal.id)}
                              size="sm"
                              variant="outline"
                            >
                              Recommend vendor
                            </MainButton>
                          ) : null}
                          {proposal.status === "RECOMMENDED" ? (
                            <MainButton
                              isDisabled={pending.award}
                              isLoading={pending.award}
                              onClick={() => onAward(rfp.id, proposal.id)}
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
  );
}
