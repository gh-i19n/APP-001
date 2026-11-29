"use client";

import {
  RFP_PROPOSAL_STATUS_LABELS,
  RFP_STATUS_LABELS,
} from "@/features/delivery-packages/utilities/planner-language";
import { InviteRfpCandidateDialog } from "@/features/procurement/components/rfp-builder/invite-rfp-candidate-dialog";
import { ServiceIdentityHeader } from "@/features/procurement/components/rfp-builder/service-identity-header";
import type {
  DeliveryPackage,
  ServiceEngagement,
} from "@eventorch/api/contracts/coordination-commercial";
import type {
  ProcurementRfp,
  RfpCandidate,
  RfpProposal,
} from "@eventorch/api/contracts/procurement";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { cn } from "@eventorch/ui/lib/utils";
import { formatViewerCalendarDate } from "@eventorch/ui/lib/utils/date-time";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  ActionMenuRoot,
  ActionMenuContent,
  ActionMenuItem,
  ActionMenuTrigger,
} from "@eventorch/ui/components/menu-composition";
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

function candidateStatusLabel(
  status: RfpCandidate["status"],
  proposalStatus?: RfpProposal["status"],
): string {
  if (status === "RESPONDED" && proposalStatus) {
    return RFP_PROPOSAL_STATUS_LABELS[proposalStatus] ?? "Proposal received";
  }

  switch (status) {
    case "SHORTLISTED":
      return "Not invited";
    case "INVITED":
      return "Awaiting response";
    case "DELIVERY_FAILED":
      return "Email delivery unconfirmed";
    case "REVOKED":
      return "Invitation revoked";
    case "DECLINED":
      return "Declined";
    case "RESPONDED":
      return "Proposal received";
  }
}

function candidateStatusVariant(
  status: RfpCandidate["status"],
  proposalStatus?: RfpProposal["status"],
): "info" | "warning" | "success" | "secondary" | "danger" {
  if (status === "RESPONDED" && proposalStatus) {
    switch (proposalStatus) {
      case "RECEIVED":
      case "AWARDED":
        return "success";
      case "UNDER_REVIEW":
        return "info";
      case "RECOMMENDED":
        return "warning";
      case "REJECTED":
        return "secondary";
    }
  }

  switch (status) {
    case "INVITED":
      return "info";
    case "DELIVERY_FAILED":
      return "warning";
    case "RESPONDED":
      return "success";
    case "DECLINED":
      return "danger";
    case "SHORTLISTED":
    case "REVOKED":
      return "secondary";
  }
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
  /** Whether the viewer can manage sourcing for this service. */
  readonly canManage: boolean;
  /** Financial approval is reserved for the event Lead Planner. */
  readonly canApproveAward: boolean;
  /**
   * Whether to render the service identity block at the top of the panel.
   * Defaults to `true` for standalone records; the Service
   * Workspace passes `false` because its page header already shows identity.
   */
  readonly showIdentity?: boolean;
  /**
   * Whether to repeat the RFP scope line inside the status band. Defaults to
   * `true` for record history; the Service Workspace passes
   * `false` because its page header already shows the brief, so printing the
   * scope again here would just duplicate it.
   */
  readonly showScope?: boolean;
  /** Hide the repeated RFP title when the parent workspace already names the stage. */
  readonly showStatusHeading?: boolean;
  /** Move proposal details and decisions into a modal opened from its shortlist row. */
  readonly proposalReviewMode?: "inline" | "dialog";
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
  /** Send a reviewed request to one shortlisted supplier. */
  readonly onInviteCandidate: (
    candidate: RfpCandidate,
    recipientEmail: string,
  ) => Promise<void>;
  /** Revoke a supplier's active, unanswered invitation link. */
  readonly onRevokeCandidate: (candidate: RfpCandidate) => Promise<void>;
  /** Mark a received proposal as the recommended one. */
  readonly onRecommend: (rfpId: string, proposalId: string) => void;
  /** Award the recommended proposal. */
  readonly onAward: (rfpId: string, proposalId: string) => void;
  /** Confirm the signed contract, advancing the engagement to contracted. */
  readonly onConfirmContract: () => void;
  /** Per-action loading flags, so each button shows its own spinner. */
  readonly pending: {
    readonly issue: boolean;
    readonly invite: boolean;
    readonly revoke: boolean;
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
 * `pending`, so active sourcing and read-only service history render the same panel.
 */
export function RfpWorkingPanel({
  need,
  rfp,
  currency,
  canManage,
  canApproveAward,
  showIdentity = true,
  showScope = true,
  showStatusHeading = true,
  proposalReviewMode = "inline",
  onPrepareRfp,
  onEditRfp,
  onShortlist,
  onExtendDeadline,
  onRecordProposal,
  onIssueRfp,
  onInviteCandidate,
  onRevokeCandidate,
  onRecommend,
  onAward,
  onConfirmContract,
  pending,
}: RfpWorkingPanelProps) {
  const [candidateToInvite, setCandidateToInvite] =
    useState<RfpCandidate | null>(null);
  const [candidateToRevoke, setCandidateToRevoke] =
    useState<RfpCandidate | null>(null);
  const [proposalToReviewId, setProposalToReviewId] = useState<string | null>(
    null,
  );
  const canRecommend =
    canManage &&
    Boolean(
      rfp &&
      ["RESPONSES_RECEIVED", "EVALUATION", "RECOMMENDED"].includes(rfp.status),
    );
  const invitationsOpen =
    rfp?.status === "ISSUED" || rfp?.status === "RESPONSES_RECEIVED";
  // Index this RFP's candidates by id so each proposal can name its vendor.
  const candidateById = useMemo(
    () =>
      new Map(
        (rfp?.candidates ?? []).map((candidate) => [candidate.id, candidate]),
      ),
    [rfp?.candidates],
  );
  const proposalByCandidateId = useMemo(
    () =>
      new Map(
        (rfp?.proposals ?? []).map((proposal) => [
          proposal.candidateId,
          proposal,
        ]),
      ),
    [rfp?.proposals],
  );
  const proposalToReview =
    rfp?.proposals.find((proposal) => proposal.id === proposalToReviewId) ??
    null;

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
          aria-label={
            showStatusHeading ? undefined : "Prepare the quote request"
          }
          aria-labelledby={showStatusHeading ? "rfp-start-heading" : undefined}
          className={cn(
            showStatusHeading &&
              "rounded-lg border border-border bg-surface p-5 sm:p-6",
          )}
        >
          <div className={cn("flex items-start gap-3")}>
            <Icon
              className={cn("mt-0.5 shrink-0 text-primary")}
              name="DocumentText"
              size={18}
            />
            <div className={cn("min-w-0 space-y-3")}>
              {showStatusHeading ? (
                <h3
                  className={cn("m-0 text-sm font-semibold text-foreground")}
                  id="rfp-start-heading"
                >
                  No quote request yet
                </h3>
              ) : null}
              <p
                className={cn(
                  "m-0 max-w-2xl text-sm leading-6 text-foreground-muted",
                )}
              >
                Set the scope and review criteria, then choose suppliers to
                invite.
              </p>
              {canManage ? (
                <ActionButton
                  type="button"
                  icon={<Icon name="Add" size={14} />}
                  isLeftIconVisible
                  onClick={onPrepareRfp}
                  variant="primary"
                  size="sm"
                >
                  Prepare RFP
                </ActionButton>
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
          {showStatusHeading ||
          showScope ||
          rfp.status === "DRAFT" ||
          rfp.responseDeadlineMissed ||
          (canManage &&
            rfp.status === "AWARDED" &&
            need.engagement.lifecycleStatus === "AWARDED") ? (
            <section
              aria-label={
                showStatusHeading ? undefined : "RFP status and next action"
              }
              aria-labelledby={
                showStatusHeading ? "rfp-status-heading" : undefined
              }
              className={cn("min-w-0 space-y-4")}
            >
              {showStatusHeading ? (
                <div className={cn("flex items-center gap-2")}>
                  <Icon name="Briefcase" size={18} />
                  <h3
                    className={cn("m-0 text-sm font-semibold text-foreground")}
                    id="rfp-status-heading"
                  >
                    {RFP_STATUS_LABELS[rfp.status]}
                  </h3>
                </div>
              ) : null}
              {showScope ? (
                <p
                  className={cn(
                    "m-0 max-w-2xl text-sm leading-relaxed text-foreground-muted",
                  )}
                >
                  {rfp.scope}
                </p>
              ) : null}
              {rfp.status === "DRAFT" ? (
                <div
                  className={cn(
                    "flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between",
                  )}
                >
                  <div className={cn("min-w-0 max-w-lg")}>
                    <p
                      className={cn(
                        "m-0 text-sm font-semibold text-foreground",
                      )}
                    >
                      {rfp.candidates.length === 0
                        ? "Build the vendor shortlist"
                        : "Ready to open invitations"}
                    </p>
                    <p
                      className={cn(
                        "m-0 mt-1 text-sm leading-relaxed text-foreground-muted",
                      )}
                    >
                      {rfp.candidates.length === 0
                        ? "Choose suppliers who can meet the scope before opening the quote request."
                        : "Review the draft and shortlisted suppliers, then open the request for invitations."}
                    </p>
                    {!canManage ? (
                      <p
                        className={cn("m-0 mt-2 text-xs text-foreground-muted")}
                      >
                        You can view this RFP but cannot change it.
                      </p>
                    ) : null}
                  </div>
                  {canManage ? (
                    <div
                      className={cn(
                        "flex shrink-0 flex-wrap gap-2 sm:justify-end",
                      )}
                    >
                      {rfp.candidates.length === 0 ? (
                        <ActionButton
                          type="button"
                          icon={<Icon name="People" size={14} />}
                          isLeftIconVisible
                          onClick={onShortlist}
                          size="sm"
                          variant="primary"
                        >
                          Shortlist suppliers
                        </ActionButton>
                      ) : (
                        <ActionButton
                          type="button"
                          isDisabled={pending.issue}
                          isLoading={pending.issue}
                          onClick={() => onIssueRfp(rfp.id)}
                          size="sm"
                          variant="primary"
                        >
                          Open for invitations
                        </ActionButton>
                      )}
                      {rfp.candidates.length > 0 ? (
                        <ActionMenuRoot>
                          <ActionMenuTrigger asChild>
                            <ActionButton
                              type="button"
                              ariaLabel="More RFP actions"
                              className={cn("size-8 text-foreground-muted")}
                              icon={<Icon name="MoreHorizontal" size={16} />}
                              isIconOnly
                              size="icon"
                              variant="outline"
                            />
                          </ActionMenuTrigger>
                          <ActionMenuContent align="end">
                            <ActionMenuItem onSelect={onEditRfp}>
                              <Icon name="Edit" size={16} />
                              Edit RFP
                            </ActionMenuItem>
                            <ActionMenuItem onSelect={onShortlist}>
                              <Icon name="People" size={16} />
                              Manage shortlist
                            </ActionMenuItem>
                          </ActionMenuContent>
                        </ActionMenuRoot>
                      ) : (
                        <ActionButton
                          type="button"
                          onClick={onEditRfp}
                          size="sm"
                          variant="outline"
                        >
                          Edit RFP
                        </ActionButton>
                      )}
                    </div>
                  ) : null}
                </div>
              ) : null}
              {rfp.responseDeadlineMissed ? (
                <InlineNotice tone="danger" title={<>No supplier responses</>}>
                  <span className={cn("block")}>
                    The response deadline passed without a proposal. Add more
                    suppliers or extend the response window before escalating
                    the sourcing risk.
                  </span>
                  {canManage ? (
                    <div className={cn("mt-3 flex flex-wrap gap-2")}>
                      <ActionButton
                        type="button"
                        onClick={onShortlist}
                        size="sm"
                        variant="outline"
                      >
                        Add suppliers
                      </ActionButton>
                      <ActionButton
                        type="button"
                        onClick={onExtendDeadline}
                        size="sm"
                        variant="outline"
                      >
                        Extend deadline
                      </ActionButton>
                    </div>
                  ) : null}
                </InlineNotice>
              ) : null}
              {rfp.responseDeadlineState === "EVENT_TIMEZONE_REQUIRED" ? (
                <InlineNotice
                  tone="info"
                  title={<>Deadline status unavailable</>}
                >
                  Set the event timezone before this response deadline can be
                  evaluated. The deadline is not treated as overdue while the
                  timezone is unknown.
                </InlineNotice>
              ) : null}
              {canManage &&
              rfp.status === "AWARDED" &&
              need.engagement.lifecycleStatus === "AWARDED" ? (
                <ActionButton
                  type="button"
                  isDisabled={pending.contract}
                  isLoading={pending.contract}
                  onClick={onConfirmContract}
                  size="sm"
                  variant="primary"
                >
                  Confirm contract signed
                </ActionButton>
              ) : null}
            </section>
          ) : null}

          {/* Suppliers. */}
          {rfp.candidates.length > 0 || rfp.status !== "DRAFT" ? (
            <section>
              <div className={cn("flex items-center justify-between gap-3")}>
                <h3 className={cn("m-0 text-sm font-semibold text-foreground")}>
                  Suppliers
                </h3>
                <span className={cn("text-xs text-foreground-muted")}>
                  <NumericText>{`${rfp.candidates.length} supplier${rfp.candidates.length === 1 ? "" : "s"}`}</NumericText>
                </span>
              </div>
              {rfp.candidates.length === 0 ? (
                <p className={cn("mt-2 text-sm text-foreground-muted")}>
                  No suppliers shortlisted yet.
                </p>
              ) : (
                <div className={cn("mt-3 space-y-2")}>
                  {rfp.candidates.map((candidate) => {
                    const canInviteCandidate =
                      invitationsOpen &&
                      (candidate.status === "SHORTLISTED" ||
                        candidate.status === "REVOKED" ||
                        candidate.status === "DELIVERY_FAILED");
                    const isInvited = candidate.status === "INVITED";
                    const candidateProposal = proposalByCandidateId.get(
                      candidate.id,
                    );
                    const statusLabel = candidateStatusLabel(
                      candidate.status,
                      candidateProposal?.status,
                    );
                    const statusVariant = candidateStatusVariant(
                      candidate.status,
                      candidateProposal?.status,
                    );
                    const canReviewProposal =
                      proposalReviewMode === "dialog" &&
                      candidateProposal !== undefined;
                    const hasActions =
                      canReviewProposal ||
                      (canManage && (canInviteCandidate || isInvited));

                    return (
                      <div
                        className={cn(
                          "flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4",
                        )}
                        key={candidate.id}
                      >
                        <div className={cn("min-w-0 sm:flex-1")}>
                          <div
                            className={cn(
                              "flex flex-wrap items-center gap-x-2 gap-y-1",
                            )}
                          >
                            <p
                              className={cn(
                                "m-0 w-full max-w-full break-words text-sm font-medium text-foreground sm:w-56 sm:shrink-0",
                              )}
                            >
                              {candidate.providerName}
                            </p>
                            <StatusPill
                              className={cn("h-6 text-sm")}
                              variant={statusVariant}
                            >
                              {statusLabel}
                            </StatusPill>
                          </div>
                          {(candidate.status === "INVITED" ||
                            candidate.status === "DELIVERY_FAILED") &&
                          candidate.contactEmail ? (
                            <div
                              className={cn(
                                "mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm leading-5 text-foreground-muted",
                              )}
                            >
                              <p className={cn("m-0 break-words")}>
                                {candidate.status === "DELIVERY_FAILED"
                                  ? "Recipient:"
                                  : "Sent to"}{" "}
                                <span className={cn("text-foreground")}>
                                  {candidate.contactEmail}
                                </span>
                              </p>
                              {candidate.invitationOpenedAt ? (
                                <span>Quote request link opened</span>
                              ) : null}
                            </div>
                          ) : null}
                          {candidate.status === "DECLINED" &&
                          candidate.responseNote ? (
                            <p
                              className={cn(
                                "m-0 mt-2 break-words text-sm leading-5 text-foreground-muted",
                              )}
                            >
                              <span
                                className={cn("font-medium text-foreground")}
                              >
                                Supplier note:
                              </span>{" "}
                              {candidate.responseNote}
                            </p>
                          ) : null}
                        </div>
                        {hasActions ? (
                          <div
                            className={cn(
                              "flex shrink-0 flex-wrap items-center gap-2 sm:justify-end",
                            )}
                          >
                            {canReviewProposal && candidateProposal ? (
                              <ActionButton
                                type="button"
                                onClick={() =>
                                  setProposalToReviewId(candidateProposal.id)
                                }
                                size="sm"
                                variant="outline"
                              >
                                Review proposal
                              </ActionButton>
                            ) : null}
                            {canInviteCandidate ? (
                              <ActionButton
                                type="button"
                                isDisabled={pending.invite}
                                size="sm"
                                variant="outline"
                                onClick={() => setCandidateToInvite(candidate)}
                              >
                                {candidate.status === "DELIVERY_FAILED"
                                  ? "Retry invitation"
                                  : "Invite to quote"}
                              </ActionButton>
                            ) : null}
                            {isInvited ? (
                              <ActionMenuRoot>
                                <ActionMenuTrigger asChild>
                                  <ActionButton
                                    type="button"
                                    ariaLabel={`Actions for ${candidate.providerName}`}
                                    className={cn(
                                      "size-8 text-foreground-muted",
                                    )}
                                    icon={
                                      <Icon name="MoreHorizontal" size={16} />
                                    }
                                    isIconOnly
                                    size="icon"
                                    variant="ghost"
                                  />
                                </ActionMenuTrigger>
                                <ActionMenuContent align="end">
                                  {invitationsOpen ? (
                                    <>
                                      <ActionMenuItem
                                        disabled={
                                          pending.invite || pending.revoke
                                        }
                                        onSelect={() =>
                                          setCandidateToInvite(candidate)
                                        }
                                      >
                                        <Icon name="RefreshCw" size={16} />
                                        Resend request
                                      </ActionMenuItem>
                                    </>
                                  ) : null}
                                  <ActionMenuItem
                                    onSelect={() => onRecordProposal(candidate)}
                                  >
                                    <Icon name="FileText" size={16} />
                                    Record proposal
                                  </ActionMenuItem>
                                  {invitationsOpen ? (
                                    <ActionMenuItem
                                      disabled={
                                        pending.invite || pending.revoke
                                      }
                                      onSelect={() =>
                                        setCandidateToRevoke(candidate)
                                      }
                                      variant="destructive"
                                    >
                                      <Icon name="XCircle" size={16} />
                                      Revoke link
                                    </ActionMenuItem>
                                  ) : null}
                                </ActionMenuContent>
                              </ActionMenuRoot>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ) : null}

          {/* Proposal comparison + the award decision. */}
          {proposalReviewMode === "inline" && rfp.proposals.length > 0 ? (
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
                    proposal.status === "RECOMMENDED" ||
                    proposal.status === "AWARDED";
                  return (
                    <div
                      className={cn(
                        "rounded-xl bg-surface-subtle p-4 border border-border",
                        proposal.status === "AWARDED" && "ring-1 ring-success",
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
                            {vendor?.providerName ?? "Vendor proposal"}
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
                            selected ? "text-success" : "text-foreground-muted",
                          )}
                        >
                          {RFP_PROPOSAL_STATUS_LABELS[proposal.status] ??
                            proposal.status}
                        </span>
                      </div>
                      <p
                        className={cn(
                          "m-0 mt-3 text-sm leading-relaxed text-foreground-muted",
                        )}
                      >
                        {proposal.deliverySummary}
                      </p>
                      {canRecommend ? (
                        <div className={cn("mt-4 flex justify-end gap-2")}>
                          {proposal.status !== "RECOMMENDED" &&
                          proposal.status !== "AWARDED" ? (
                            <ActionButton
                              type="button"
                              isDisabled={pending.recommend}
                              isLoading={pending.recommend}
                              onClick={() => onRecommend(rfp.id, proposal.id)}
                              size="sm"
                              variant="outline"
                            >
                              Recommend supplier
                            </ActionButton>
                          ) : null}
                          {proposal.status === "RECOMMENDED" &&
                          canApproveAward ? (
                            <ActionButton
                              type="button"
                              isDisabled={pending.award}
                              isLoading={pending.award}
                              onClick={() => onAward(rfp.id, proposal.id)}
                              size="sm"
                              variant="primary"
                            >
                              Approve supplier award
                            </ActionButton>
                          ) : null}
                          {proposal.status === "RECOMMENDED" &&
                          !canApproveAward ? (
                            <span
                              className={cn(
                                "self-center text-xs text-foreground-muted",
                              )}
                            >
                              Awaiting Lead Planner approval
                            </span>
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
      <InviteRfpCandidateDialog
        candidate={candidateToInvite}
        isPending={pending.invite}
        open={candidateToInvite !== null}
        rfp={rfp}
        onOpenChange={(open) => {
          if (!open && !pending.invite) setCandidateToInvite(null);
        }}
        onSubmit={async (recipientEmail) => {
          if (!candidateToInvite) return;
          await onInviteCandidate(candidateToInvite, recipientEmail);
        }}
      />
      <AppDialog
        className={cn("sm:max-w-md")}
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <ActionButton
              type="button"
              isDisabled={pending.revoke}
              variant="ghost"
              onClick={() => setCandidateToRevoke(null)}
            >
              Keep access
            </ActionButton>
            <ActionButton
              type="button"
              isDisabled={pending.revoke}
              isLoading={pending.revoke}
              variant="primary"
              onClick={async () => {
                if (!candidateToRevoke) return;
                try {
                  await onRevokeCandidate(candidateToRevoke);
                  setCandidateToRevoke(null);
                } catch {
                  // Keep confirmation open so the user can retry.
                }
              }}
            >
              Revoke link
            </ActionButton>
          </div>
        }
        open={candidateToRevoke !== null}
        title={`Revoke ${candidateToRevoke?.providerName ?? "supplier"}'s link?`}
        onOpenChange={(open) => {
          if (!open && !pending.revoke) setCandidateToRevoke(null);
        }}
      >
        <p className={cn("m-0 text-sm leading-relaxed text-foreground-muted")}>
          This supplier will lose access to the quote request link. You can send
          a new invitation later.
        </p>
      </AppDialog>
      <AppDialog
        className={cn("sm:max-w-2xl")}
        description={
          proposalToReview
            ? `Review ${candidateById.get(proposalToReview.candidateId)?.providerName ?? "supplier"}'s proposal for ${need.engagement.name}.`
            : "Review the supplier's proposal."
        }
        footer={
          proposalToReview ? (
            <div
              className={cn(
                "flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between",
              )}
            >
              <div className={cn("text-sm text-foreground-muted")}>
                {proposalToReview.status === "RECOMMENDED" && !canApproveAward
                  ? "Awaiting Lead Planner approval"
                  : null}
              </div>
              <div className={cn("flex flex-wrap justify-end gap-2")}>
                <ActionButton
                  type="button"
                  onClick={() => setProposalToReviewId(null)}
                  variant="ghost"
                >
                  Close
                </ActionButton>
                {canManage &&
                proposalToReview.status === "RECOMMENDED" &&
                canApproveAward ? (
                  <ActionButton
                    type="button"
                    isDisabled={pending.award}
                    isLoading={pending.award}
                    onClick={() => {
                      setProposalToReviewId(null);
                      onAward(rfp!.id, proposalToReview.id);
                    }}
                    variant="primary"
                  >
                    Approve supplier award
                  </ActionButton>
                ) : canRecommend &&
                  proposalToReview.status !== "RECOMMENDED" &&
                  proposalToReview.status !== "AWARDED" ? (
                  <ActionButton
                    type="button"
                    isDisabled={pending.recommend}
                    isLoading={pending.recommend}
                    onClick={() => {
                      setProposalToReviewId(null);
                      onRecommend(rfp!.id, proposalToReview.id);
                    }}
                    variant="primary"
                  >
                    Recommend supplier
                  </ActionButton>
                ) : null}
              </div>
            </div>
          ) : null
        }
        open={proposalReviewMode === "dialog" && proposalToReview !== null}
        title="Review proposal"
        onOpenChange={(open) => {
          if (!open) setProposalToReviewId(null);
        }}
      >
        {proposalToReview ? (
          <div className={cn("flex flex-col gap-6")}>
            <div
              className={cn("flex flex-wrap items-start justify-between gap-3")}
            >
              <div className={cn("min-w-0")}>
                <p
                  className={cn(
                    "m-0 break-words text-base font-semibold text-foreground",
                  )}
                >
                  {candidateById.get(proposalToReview.candidateId)
                    ?.providerName ?? "Supplier proposal"}
                </p>
                <p className={cn("m-0 mt-1 text-sm text-foreground-muted")}>
                  {rfp?.title ?? need.engagement.name}
                </p>
              </div>
              <StatusPill
                variant={
                  proposalToReview.status === "AWARDED"
                    ? "success"
                    : "secondary"
                }
              >
                {RFP_PROPOSAL_STATUS_LABELS[proposalToReview.status] ??
                  proposalToReview.status}
              </StatusPill>
            </div>

            <dl
              className={cn(
                "m-0 grid gap-4 rounded-lg bg-surface-subtle p-4 sm:grid-cols-2",
              )}
            >
              <div>
                <dt className={cn("text-sm text-foreground-muted")}>
                  Quoted amount
                </dt>
                <dd
                  className={cn(
                    "m-0 mt-1 text-xl font-semibold text-foreground",
                  )}
                >
                  <NumericText>
                    {formatMoney(
                      proposalToReview.proposedAmount,
                      proposalToReview.currency,
                    )}
                  </NumericText>
                </dd>
              </div>
              {proposalToReview.validUntil ? (
                <div>
                  <dt className={cn("text-sm text-foreground-muted")}>
                    Quote valid until
                  </dt>
                  <dd
                    className={cn(
                      "m-0 mt-1 text-sm font-medium text-foreground",
                    )}
                  >
                    {formatViewerCalendarDate(proposalToReview.validUntil) ??
                      proposalToReview.validUntil}
                  </dd>
                </div>
              ) : null}
            </dl>

            <section className={cn("space-y-2")}>
              <h3 className={cn("m-0 text-sm font-semibold text-foreground")}>
                What the supplier will deliver
              </h3>
              <p
                className={cn(
                  "m-0 whitespace-pre-wrap text-sm leading-6 text-foreground-muted",
                )}
              >
                {proposalToReview.deliverySummary}
              </p>
            </section>

            {proposalToReview.terms ? (
              <section className={cn("space-y-2")}>
                <h3 className={cn("m-0 text-sm font-semibold text-foreground")}>
                  Commercial terms
                </h3>
                <p
                  className={cn(
                    "m-0 whitespace-pre-wrap text-sm leading-6 text-foreground-muted",
                  )}
                >
                  {proposalToReview.terms}
                </p>
              </section>
            ) : null}

            <section className={cn("space-y-2")}>
              <h3 className={cn("m-0 text-sm font-semibold text-foreground")}>
                Request scope
              </h3>
              <p
                className={cn(
                  "m-0 whitespace-pre-wrap text-sm leading-6 text-foreground-muted",
                )}
              >
                {rfp?.scope ?? need.engagement.brief}
              </p>
            </section>

            {rfp?.evaluationCriteria ? (
              <section className={cn("space-y-2")}>
                <h3 className={cn("m-0 text-sm font-semibold text-foreground")}>
                  Evaluation criteria
                </h3>
                <p
                  className={cn(
                    "m-0 whitespace-pre-wrap text-sm leading-6 text-foreground-muted",
                  )}
                >
                  {rfp.evaluationCriteria}
                </p>
              </section>
            ) : null}
          </div>
        ) : null}
      </AppDialog>
    </div>
  );
}
