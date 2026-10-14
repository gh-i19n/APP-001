"use client";

import { NumericText } from "@eventorch/ui/components/numeric-text";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eventorch/ui/components/alert";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { useMemo, useState } from "react";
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
import { InviteRfpCandidateDialog } from "./invite-rfp-candidate-dialog";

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
  /** Hide the repeated RFP title when the parent workspace already names the stage. */
  readonly showStatusHeading?: boolean;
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
 * `pending`, so both the Vendors procurement queue and the single-service
 * Service Workspace render the exact same panel without duplicating this markup.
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
                        ? "Choose vendors who can meet the scope before opening the quote request."
                        : "Review the draft and shortlisted vendors, then open the request for invitations."}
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
                        <MainButton
                          icon={<Icon name="People" size={14} />}
                          isLeftIconVisible
                          onClick={onShortlist}
                          size="sm"
                          variant="primary"
                        >
                          Shortlist vendors
                        </MainButton>
                      ) : (
                        <MainButton
                          isDisabled={pending.issue}
                          isLoading={pending.issue}
                          onClick={() => onIssueRfp(rfp.id)}
                          size="sm"
                          variant="primary"
                        >
                          Open for invitations
                        </MainButton>
                      )}
                      <MainButton
                        onClick={onEditRfp}
                        size="sm"
                        variant="outline"
                      >
                        Edit RFP
                      </MainButton>
                      {rfp.candidates.length > 0 ? (
                        <MainButton
                          onClick={onShortlist}
                          size="sm"
                          variant="outline"
                        >
                          Manage shortlist
                        </MainButton>
                      ) : null}
                    </div>
                  ) : null}
                </div>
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
            </section>
          ) : null}

          {/* Vendor shortlist. */}
          {rfp.candidates.length > 0 || rfp.status !== "DRAFT" ? (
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
                <div
                  className={cn(
                    "mt-3 divide-y divide-border rounded-xl bg-surface-subtle px-4",
                  )}
                >
                  {rfp.candidates.map((candidate) => (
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
                          {RFP_CANDIDATE_STATUS_LABELS[candidate.status] ??
                            candidate.status}
                        </p>
                        {candidate.invitationOpenedAt ? (
                          <p
                            className={cn(
                              "m-0 mt-0.5 text-xs text-foreground-muted",
                            )}
                          >
                            Quote request link opened
                          </p>
                        ) : null}
                        {(candidate.status === "INVITED" ||
                          candidate.status === "DELIVERY_FAILED") &&
                        candidate.contactEmail ? (
                          <p
                            className={cn(
                              "m-0 mt-0.5 text-xs text-foreground-muted",
                            )}
                          >
                            {candidate.status === "DELIVERY_FAILED"
                              ? "Delivery unconfirmed to"
                              : "Sent to"}{" "}
                            {candidate.contactEmail}
                          </p>
                        ) : null}
                        {candidate.status === "DECLINED" &&
                        candidate.responseNote ? (
                          <p
                            className={cn(
                              "m-0 mt-0.5 text-xs text-foreground-muted",
                            )}
                          >
                            Supplier note: {candidate.responseNote}
                          </p>
                        ) : null}
                      </div>
                      {canManage &&
                      invitationsOpen &&
                      (candidate.status === "SHORTLISTED" ||
                        candidate.status === "REVOKED" ||
                        candidate.status === "DELIVERY_FAILED") ? (
                        <MainButton
                          isDisabled={pending.invite}
                          size="sm"
                          variant="outline"
                          onClick={() => setCandidateToInvite(candidate)}
                        >
                          {candidate.status === "DELIVERY_FAILED"
                            ? "Retry invitation"
                            : "Invite to quote"}
                        </MainButton>
                      ) : null}
                      {canManage &&
                      invitationsOpen &&
                      candidate.status === "INVITED" ? (
                        <div className={cn("flex flex-wrap gap-2")}>
                          <MainButton
                            isDisabled={pending.invite || pending.revoke}
                            size="sm"
                            variant="outline"
                            onClick={() => setCandidateToInvite(candidate)}
                          >
                            Resend request
                          </MainButton>
                          <MainButton
                            isDisabled={pending.invite || pending.revoke}
                            size="sm"
                            variant="ghost"
                            onClick={() => setCandidateToRevoke(candidate)}
                          >
                            Revoke link
                          </MainButton>
                        </div>
                      ) : null}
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
          ) : null}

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
                          {proposal.status === "RECOMMENDED" &&
                          canApproveAward ? (
                            <MainButton
                              isDisabled={pending.award}
                              isLoading={pending.award}
                              onClick={() => onAward(rfp.id, proposal.id)}
                              size="sm"
                              variant="primary"
                            >
                              Approve supplier award
                            </MainButton>
                          ) : null}
                          {proposal.status === "RECOMMENDED" &&
                          !canApproveAward ? (
                            <span className="self-center text-xs text-foreground-muted">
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
          try {
            await onInviteCandidate(candidateToInvite, recipientEmail);
            setCandidateToInvite(null);
          } catch {
            // Keep the recipient and dialog available for a retry.
          }
        }}
      />
      <AppDialog
        className="sm:max-w-md"
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <MainButton
              isDisabled={pending.revoke}
              variant="ghost"
              onClick={() => setCandidateToRevoke(null)}
            >
              Keep access
            </MainButton>
            <MainButton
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
            </MainButton>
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
    </div>
  );
}
