"use client";

import { useState } from "react";
import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Textarea } from "@eventorch/ui/components/textarea";
import type { ServiceCoordinationProposalDto } from "../../../types/collaboration";
import type { ProposalStatus } from "../../../types/proposal";

const STATUS_LABEL: Record<ProposalStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under review",
  ACCEPTED: "Awarded",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
  EXPIRED: "Expired",
};

const STATUS_VARIANT: Record<
  ProposalStatus,
  "outline" | "info" | "warning" | "success" | "danger"
> = {
  DRAFT: "outline",
  SUBMITTED: "info",
  UNDER_REVIEW: "warning",
  ACCEPTED: "success",
  REJECTED: "danger",
  WITHDRAWN: "outline",
  EXPIRED: "outline",
};

function formatCurrency(amount: number | null, currency: string): string {
  if (amount === null) return "Price on request";
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

interface ProposalCardProperties {
  readonly proposal: ServiceCoordinationProposalDto;
  readonly providerName?: string | null;
  readonly serviceId: string;
  readonly isPending: boolean;
  readonly onMarkUnderReview: (serviceId: string, proposalId: string) => void;
  readonly onAccept: (
    serviceId: string,
    proposalId: string,
    notes?: string,
  ) => void;
  readonly onReject: (
    serviceId: string,
    proposalId: string,
    notes: string,
  ) => void;
}

export function ProposalCard({
  proposal,
  providerName,
  serviceId,
  isPending,
  onMarkUnderReview,
  onAccept,
  onReject,
}: ProposalCardProperties) {
  const [rejecting, setRejecting] = useState(false);
  const [rejectNotes, setRejectNotes] = useState("");
  const status = proposal.status as ProposalStatus;

  return (
    <div className="rounded-xl border border-rule bg-paper p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">{proposal.title}</p>
          <p className="mt-0.5 text-xs text-ink-5">
            {providerName ?? proposal.providerId}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Badge className="text-xs" variant={STATUS_VARIANT[status]}>
            {STATUS_LABEL[status]}
          </Badge>
          <span className="text-sm font-medium tabular-nums text-ink">
            {formatCurrency(proposal.proposedAmount, proposal.currency)}
          </span>
        </div>
      </div>

      {proposal.proposedScope ? (
        <p className="mt-2 text-xs leading-relaxed text-ink-4">
          {proposal.proposedScope}
        </p>
      ) : null}
      {status === "SUBMITTED" && !rejecting ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            disabled={isPending}
            size="sm"
            variant="primary"
            onClick={() => onMarkUnderReview(serviceId, proposal.id)}
          >
            Start review
          </Button>
          <Button
            disabled={isPending}
            size="sm"
            variant="destructiveOutline"
            onClick={() => setRejecting(true)}
          >
            Reject quote
          </Button>
        </div>
      ) : null}

      {status === "UNDER_REVIEW" && !rejecting ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            disabled={isPending}
            size="sm"
            variant="primary"
            onClick={() => onAccept(serviceId, proposal.id)}
          >
            Award vendor
          </Button>
          <Button
            disabled={isPending}
            size="sm"
            variant="destructiveOutline"
            onClick={() => setRejecting(true)}
          >
            Reject quote
          </Button>
        </div>
      ) : null}

      {rejecting ? (
        <div className="mt-3 space-y-2">
          <Textarea
            autoFocus
            className="resize-none bg-eo-card text-xs"
            placeholder="Reason for rejection"
            rows={3}
            value={rejectNotes}
            onChange={(event) => setRejectNotes(event.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={isPending || !rejectNotes.trim()}
              size="sm"
              variant="destructive"
              onClick={() => {
                onReject(serviceId, proposal.id, rejectNotes);
                setRejecting(false);
                setRejectNotes("");
              }}
            >
              Confirm rejection
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setRejecting(false);
                setRejectNotes("");
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {proposal.reviewNotes ? (
        <div className="mt-3 rounded-lg border border-rule bg-eo-card px-3 py-2 text-xs text-ink-4">
          Planner note: {proposal.reviewNotes}
        </div>
      ) : null}
    </div>
  );
}
