"use client";

import { useState } from "react";
import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import type { ProposalResponse, ProposalStatus } from "../../../types/proposal";

const STATUS_LABEL: Record<ProposalStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under Review",
  ACCEPTED: "Accepted",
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
  if (amount === null) return "—";
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

interface ProposalCardProperties {
  readonly proposal: ProposalResponse;
  readonly serviceId: string;
  readonly reviewerId: string;
  readonly isPending: boolean;
  readonly onSubmit: (serviceId: string, proposalId: string) => void;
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
  readonly onWithdraw: (serviceId: string, proposalId: string) => void;
}

export function ProposalCard({
  proposal,
  serviceId,
  isPending,
  onSubmit,
  onAccept,
  onReject,
  onWithdraw,
}: ProposalCardProperties) {
  const [rejecting, setRejecting] = useState(false);
  const [rejectNotes, setRejectNotes] = useState("");

  const {
    id,
    title,
    providerId,
    proposedAmount,
    currency,
    status,
    proposedScope,
  } = proposal;

  return (
    <div className="rounded-xl border border-rule bg-paper p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">{title}</p>
          <p className="mt-0.5 text-xs text-ink-5">Provider: {providerId}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Badge className="text-xs" variant={STATUS_VARIANT[status]}>
            {STATUS_LABEL[status]}
          </Badge>
          <span className="text-sm font-medium tabular-nums text-ink">
            {formatCurrency(proposedAmount, currency)}
          </span>
        </div>
      </div>

      {proposedScope ? (
        <p className="mt-2 text-xs leading-relaxed text-ink-4 line-clamp-2">
          {proposedScope}
        </p>
      ) : null}

      {/* State-transition actions */}
      {status === "DRAFT" && (
        <div className="mt-3 flex gap-2">
          <Button
            disabled={isPending}
            size="sm"
            variant="primary"
            onClick={() => onSubmit(serviceId, id)}
          >
            Submit
          </Button>
          <Button
            disabled={isPending}
            size="sm"
            variant="ghost"
            onClick={() => onWithdraw(serviceId, id)}
          >
            Withdraw
          </Button>
        </div>
      )}

      {status === "SUBMITTED" && (
        <div className="mt-3 flex gap-2">
          <Button
            disabled={isPending}
            size="sm"
            variant="primary"
            onClick={() => onSubmit(serviceId, id)}
          >
            Mark Under Review
          </Button>
          <Button
            disabled={isPending}
            size="sm"
            variant="ghost"
            onClick={() => onWithdraw(serviceId, id)}
          >
            Withdraw
          </Button>
        </div>
      )}

      {status === "UNDER_REVIEW" && !rejecting && (
        <div className="mt-3 flex gap-2">
          <Button
            disabled={isPending}
            size="sm"
            variant="primary"
            onClick={() => onAccept(serviceId, id)}
          >
            Accept
          </Button>
          <Button
            disabled={isPending}
            size="sm"
            variant="destructiveOutline"
            onClick={() => setRejecting(true)}
          >
            Reject
          </Button>
        </div>
      )}

      {status === "UNDER_REVIEW" && rejecting && (
        <div className="mt-3 space-y-2">
          <textarea
            autoFocus
            className="w-full rounded-lg border border-rule bg-eo-card px-3 py-2 text-xs text-ink placeholder:text-ink-5 focus:border-accent focus:outline-none"
            placeholder="Rejection notes (optional)"
            rows={2}
            value={rejectNotes}
            onChange={(e) => setRejectNotes(e.target.value)}
          />
          <div className="flex gap-2">
            <Button
              disabled={isPending}
              size="sm"
              variant="destructive"
              onClick={() => {
                onReject(serviceId, id, rejectNotes);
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
      )}

      {status === "ACCEPTED" && (
        <div className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-success/10 px-2.5 py-1 text-xs font-medium text-success">
          Accepted
          {proposal.reviewedAt
            ? ` · ${new Date(proposal.reviewedAt).toLocaleDateString("en-GB")}`
            : ""}
        </div>
      )}
    </div>
  );
}
