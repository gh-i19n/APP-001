"use client";

import {
  useApprovals,
  useSendApprovalMutation,
  useWithdrawApprovalMutation,
} from "@/features/approvals/hooks/use-approvals";
import { ConceptSummaryPreviewFromJson } from "@/features/event-workspace/components/concept-summary-preview";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import { feedback } from "@/infrastructure/services/feedback";
import type {
  ApprovalResponse,
  ApprovalStatus,
} from "@eventorch/api/contracts/approval";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { Badge } from "@eventorch/ui/primitives/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eventorch/ui/primitives/table";
import { useParams } from "next/navigation";
import { useState } from "react";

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
}: {
  readonly eventId: string;
  readonly approval: ApprovalResponse;
}) {
  const send = useSendApprovalMutation(eventId);
  const withdraw = useWithdrawApprovalMutation(eventId);
  const pending = send.isPending || withdraw.isPending;

  if (approval.status === "DRAFT") {
    return (
      <ActionButton
        isDisabled={pending}
        onClick={() =>
          send.mutate(
            { approvalId: approval.id },
            {
              onSuccess: () => feedback.success("Approval sent"),
              onError: (error) => feedback.error(error, "Unable to send."),
            },
          )
        }
        size="sm"
        type="button"
        variant="outline"
      >
        {send.isPending ? "Sending…" : "Send"}
      </ActionButton>
    );
  }
  if (approval.status === "SENT") {
    return (
      <ActionButton
        isDisabled={pending}
        onClick={() =>
          withdraw.mutate(approval.id, {
            onSuccess: () => feedback.success("Approval withdrawn"),
            onError: (error) => feedback.error(error, "Unable to withdraw."),
          })
        }
        size="sm"
        type="button"
        variant="ghost"
      >
        {withdraw.isPending ? "Withdrawing…" : "Withdraw"}
      </ActionButton>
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
  const [previewApproval, setPreviewApproval] =
    useState<ApprovalResponse | null>(null);
  const rows = approvals.data ?? [];

  return (
    <DesignShell active="control">
      <PageContainer
        as="section"
        className="animate-[eo-fade-in_180ms_ease-out] pb-10 pt-6 lg:pb-14 lg:pt-8"
      >
        <div className="border-b border-border pb-6 lg:pb-6">
          <PageHeader
            eyebrow="Control · Approvals"
            title="Approvals"
            description="Client-facing decisions across the plan — services, budget, proposals, and programme — with one lifecycle."
          />
        </div>
        <div className="pt-5 lg:pt-6">
          {approvals.isLoading ? (
            <div className="rounded-xl border border-border bg-surface p-6 text-sm text-foreground-muted">
              Loading approvals…
            </div>
          ) : rows.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface p-8 text-center">
              <p className="m-0 text-sm font-semibold text-foreground">
                No approvals yet
              </p>
              <p className="m-0 mt-1 text-sm text-foreground-muted">
                Approvals are created from the surfaces they govern — a service
                workspace, the budget, or a proposal.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-surface">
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
                        <span className="block text-sm font-semibold text-foreground">
                          {approval.title}
                        </span>
                        {approval.decisionComment ? (
                          <span className="mt-0.5 block max-w-md truncate text-xs text-foreground-muted">
                            {approval.decisionComment}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-xs text-foreground-muted">
                        {SUBJECT_LABELS[approval.subjectType] ??
                          approval.subjectType}
                      </TableCell>
                      <TableCell className="text-xs text-foreground-muted">
                        {approval.recipientName ??
                          approval.recipientEmail ??
                          "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-foreground-muted">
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
                            <ActionButton
                              onClick={() => setPreviewApproval(approval)}
                              size="sm"
                              type="button"
                              variant="ghost"
                            >
                              View summary
                            </ActionButton>
                          ) : null}
                          <ApprovalActions
                            approval={approval}
                            eventId={eventId!}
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
      </PageContainer>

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
