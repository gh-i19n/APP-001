"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eventorch/ui/components/table";
import { useParams } from "next/navigation";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import { useState } from "react";
import {
  useApprovals,
  useSendApprovalMutation,
  useWithdrawApprovalMutation,
} from "../../hooks/use-approvals";
import type { ApprovalResponse, ApprovalStatus } from "../../types/approval";
import { DesignShell } from "../dashboards/shared/design-shell";
import { ConceptSummaryPreviewFromJson } from "../lifecycle/concept-summary-preview";

const STATUS_VARIANTS: Record<
  ApprovalStatus,
  "successOutline" | "warningOutline" | "dangerOutline" | "secondary"
> = {
  DRAFT: "secondary",
  SENT: "warningOutline",
  APPROVED: "successOutline",
  CHANGES_REQUESTED: "warningOutline",
  REJECTED: "dangerOutline",
  WITHDRAWN: "secondary",
  EXPIRED: "dangerOutline",
};

const SUBJECT_LABELS: Record<string, string> = {
  EVENT_PLAN: "Event plan",
  SERVICE: "Service",
  BUDGET: "Budget",
  PROPOSAL: "Proposal",
  PROGRAMME: "Programme",
  CUSTOM: "Custom",
};

function statusLabel(status: ApprovalStatus): string {
  return status.replaceAll("_", " ").toLowerCase();
}

function ApprovalActions({
  eventId,
  approval,
  onError,
}: {
  readonly eventId: string;
  readonly approval: ApprovalResponse;
  readonly onError: (message: string) => void;
}) {
  const send = useSendApprovalMutation(eventId);
  const withdraw = useWithdrawApprovalMutation(eventId);
  const pending = send.isPending || withdraw.isPending;

  if (approval.status === "DRAFT") {
    return (
      <Button
        disabled={pending}
        onClick={() =>
          send.mutate(
            { approvalId: approval.id },
            {
              onError: (error) =>
                onError(getApiErrorMessage(error, "Unable to send.")),
            },
          )
        }
        size="sm"
        type="button"
        variant="outline"
      >
        {send.isPending ? "Sending…" : "Send"}
      </Button>
    );
  }
  if (approval.status === "SENT") {
    return (
      <Button
        disabled={pending}
        onClick={() =>
          withdraw.mutate(approval.id, {
            onError: (error) =>
              onError(getApiErrorMessage(error, "Unable to withdraw.")),
          })
        }
        size="sm"
        type="button"
        variant="ghost"
      >
        {withdraw.isPending ? "Withdrawing…" : "Withdraw"}
      </Button>
    );
  }
  return null;
}

/**
 * Generalized approvals surface for the Control stage: every client-facing
 * approval (plan, service, budget, proposal, programme, custom) with its
 * lifecycle state and send/withdraw actions.
 */
export function ApprovalsView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const approvals = useApprovals(eventId);
  const [error, setError] = useState<string | null>(null);
  const [previewApproval, setPreviewApproval] =
    useState<ApprovalResponse | null>(null);
  const rows = approvals.data ?? [];

  return (
    <DesignShell active="control">
      <div className="animate-[eo-fade-in_180ms_ease-out]">
        <div className="border-b border-rule px-4 pb-5 pt-6 sm:px-6 lg:px-10 lg:pb-6 lg:pt-8">
          <h1 className="m-0 mb-1.5 font-serif text-3xl font-normal tracking-tight text-ink">
            Approvals
          </h1>
          <p className="max-w-2xl text-sm text-ink-4">
            Client-facing decisions across the plan — services, budget,
            proposals, and programme — with one lifecycle.
          </p>
        </div>
        <div className="px-4 pb-10 pt-5 sm:px-6 lg:px-10 lg:pb-14 lg:pt-6">
          {error ? (
            <p className="m-0 mb-3 text-xs text-danger">{error}</p>
          ) : null}
          {approvals.isLoading ? (
            <div className="rounded-xl border border-rule bg-eo-card p-6 text-sm text-ink-4">
              Loading approvals…
            </div>
          ) : rows.length === 0 ? (
            <div className="rounded-xl border border-rule bg-eo-card p-8 text-center">
              <p className="m-0 text-sm font-semibold text-ink">
                No approvals yet
              </p>
              <p className="m-0 mt-1 text-sm text-ink-4">
                Approvals are created from the surfaces they govern — a service
                workspace, the budget, or a proposal.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-rule bg-eo-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Approval</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Recipient</TableHead>
                    <TableHead>Due</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((approval) => (
                    <TableRow key={approval.id}>
                      <TableCell>
                        <span className="block text-sm font-semibold text-ink">
                          {approval.title}
                        </span>
                        {approval.decisionComment ? (
                          <span className="mt-0.5 block max-w-md truncate text-xs text-ink-4">
                            {approval.decisionComment}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-xs text-ink-3">
                        {SUBJECT_LABELS[approval.subjectType] ??
                          approval.subjectType}
                      </TableCell>
                      <TableCell className="text-xs text-ink-3">
                        {approval.recipientName ??
                          approval.recipientEmail ??
                          "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-ink-4">
                        {approval.dueDate ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className="px-2 py-0.5 capitalize"
                          variant={STATUS_VARIANTS[approval.status]}
                        >
                          {statusLabel(approval.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {approval.subjectType === "EVENT_PLAN" &&
                          approval.snapshotJson ? (
                            <Button
                              onClick={() => setPreviewApproval(approval)}
                              size="sm"
                              type="button"
                              variant="ghost"
                            >
                              View summary
                            </Button>
                          ) : null}
                          <ApprovalActions
                            approval={approval}
                            eventId={eventId!}
                            onError={setError}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </div>

      <AppDialog
        className="sm:max-w-5xl"
        onOpenChange={(open) => {
          if (!open) setPreviewApproval(null);
        }}
        open={previewApproval != null}
        title="Concept summary"
      >
        {previewApproval?.snapshotJson ? (
          <ConceptSummaryPreviewFromJson json={previewApproval.snapshotJson} />
        ) : null}
      </AppDialog>
    </DesignShell>
  );
}
