"use client";

import {
  useConceptApprovalSummary,
  useSendConceptApprovalMutation,
  useWithdrawApprovalMutation,
} from "@/features/approvals/hooks/use-approvals";
import {
  ApprovalPipelineStep,
  type ApprovalStepState,
} from "@/features/concept/components/approval-pipeline-step";
import { ReopenConceptDialog } from "@/features/concept/components/reopen-concept-dialog";
import { ClientApprovalRequestFlow } from "@/features/event-workspace/components/client-approval-request-flow";
import {
  ConceptSummaryPreview,
  ConceptSummaryPreviewFromJson,
} from "@/features/event-workspace/components/concept-summary-preview";
import { useReopenConceptMutation } from "@/features/event-workspace/hooks/use-planner-event";
import type { EventClientContact } from "@/features/event-workspace/services/event-client-contact.service";
import { feedback } from "@/infrastructure/services/feedback";
import type {
  ApprovalRecipientDto,
  ApprovalResponse,
  ApprovalStatus,
} from "@eventorch/api/contracts/approval";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { ConfirmDialog } from "@eventorch/ui/components/confirm-dialog";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import {
  InlineNotice,
  InlineNoticeDescription,
} from "@eventorch/ui/components/inline-notice";
import { cn } from "@eventorch/ui/lib/utils";
import type { DateTimeContext } from "@eventorch/ui/lib/utils/date-time";
import { formatViewerDate } from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import { Skeleton } from "@eventorch/ui/primitives/skeleton";
import { useState } from "react";

interface ClientApprovalGateProperties {
  readonly eventId: string;
  readonly stepNumber: number;
  readonly state: ApprovalStepState;
  readonly reviewApproved: boolean;
  readonly latestApproval: ApprovalResponse | null;
  readonly contacts: readonly EventClientContact[];
  readonly packageReady: boolean;
  readonly conceptLocked: boolean;
  readonly canManageApproval: boolean;
}

const STATUS_LABEL: Record<ApprovalStatus, string> = {
  DRAFT: "Draft",
  SENT: "Waiting for client approval",
  APPROVED: "Approved",
  CHANGES_REQUESTED: "Changes requested",
  REJECTED: "Not approved",
  WITHDRAWN: "Withdrawn",
  EXPIRED: "Expired",
};

/** Formats a server timestamp as a compact audit date. */
function formatDate(
  value: string | null,
  viewerTime: DateTimeContext | null,
): string | null {
  return formatViewerDate(value, undefined, viewerTime ?? undefined);
}

/** Maps an individual client decision to the icon used in its audit row. */
function recipientIcon(recipient: ApprovalRecipientDto): {
  readonly icon: "TickCircle" | "Warning2" | "Clock";
  readonly className: string;
  readonly label: string;
} {
  if (recipient.decision === "APPROVED") {
    return {
      icon: "TickCircle",
      className: "text-success",
      label: "Approved",
    };
  }
  if (
    recipient.decision === "CHANGES_REQUESTED" ||
    recipient.decision === "REJECTED"
  ) {
    return {
      icon: "Warning2",
      className: "text-danger",
      label:
        recipient.decision === "REJECTED"
          ? "Not approved"
          : "Changes requested",
    };
  }
  return {
    icon: "Clock",
    className: "text-foreground-muted",
    label: "Awaiting decision",
  };
}

/**
 * Owns the external half of Concept governance: package readiness, recipient
 * selection, dispatch, per-recipient settlement, withdrawal, and re-request
 * after an amendment. The backend remains authoritative for the frozen
 * package and the all-approve/fail-fast settlement rule.
 */
export function ClientApprovalGate({
  eventId,
  stepNumber,
  state,
  reviewApproved,
  latestApproval: latest,
  contacts,
  packageReady,
  conceptLocked,
  canManageApproval,
}: ClientApprovalGateProperties) {
  const viewerTime = useViewerDateTimeContext();
  const summaryQuery = useConceptApprovalSummary(eventId);
  const sendConceptApproval = useSendConceptApprovalMutation(eventId);
  const withdrawApproval = useWithdrawApprovalMutation(eventId);
  const reopenConcept = useReopenConceptMutation(eventId);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);

  const reopenedAfterApproval = latest?.status === "APPROVED" && !conceptLocked;
  const canRequest =
    canManageApproval &&
    packageReady &&
    reviewApproved &&
    (!latest ||
      ["WITHDRAWN", "REJECTED", "CHANGES_REQUESTED", "EXPIRED"].includes(
        latest.status,
      ) ||
      reopenedAfterApproval);
  const statusLabel = reopenedAfterApproval
    ? "Reopened for amendment"
    : latest
      ? STATUS_LABEL[latest.status]
      : "Not requested";
  const requestSending = sendConceptApproval.isPending;

  /** Creates one approval, attaches every additional recipient, then sends it. */
  async function sendRequest(
    values: {
      readonly contactIds: readonly string[];
      readonly description: string | null;
      readonly dueDate: string | null;
    },
    requestKey: string,
  ): Promise<ApprovalResponse> {
    if (values.contactIds.length === 0)
      throw new Error("Choose at least one client approver.");
    return sendConceptApproval.mutateAsync({
      clientRequestKey: requestKey,
      recipientContactIds: values.contactIds,
      description: values.description,
      dueDate: values.dueDate,
    });
  }

  return (
    <>
      <ApprovalPipelineStep
        hideStatus={statusLabel === "Not requested"}
        hideStepNumber
        id="client-approval"
        state={state}
        statusLabel={statusLabel}
        stepNumber={stepNumber}
        subtitle={
          latest?.status === "SENT"
            ? ""
            : "The client approves the Concept before delivery planning begins."
        }
        title="Client approval"
      >
        {latest?.status === "SENT" ? (
          <div className={cn("space-y-6")}>
            <div
              className={cn("space-y-3 rounded-lg bg-surface-subtle/60 p-4")}
            >
              {latest.recipients.map((recipient) => {
                const decision = recipientIcon(recipient);
                return (
                  <div
                    className={cn(
                      "flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between",
                    )}
                    key={recipient.id}
                  >
                    <div className={cn("flex min-w-0 items-center gap-3")}>
                      <Icon
                        className={cn(decision.className)}
                        name={decision.icon}
                        size={17}
                      />
                      <span className={cn("min-w-0")}>
                        <span
                          className={cn(
                            "block truncate text-sm font-medium text-foreground",
                          )}
                        >
                          {recipient.name}
                        </span>
                        <span
                          className={cn(
                            "block truncate text-xs text-foreground-muted",
                          )}
                        >
                          {recipient.email}
                        </span>
                      </span>
                    </div>
                    {latest.recipients.some(
                      (item) => item.decision && item.decision !== "PENDING",
                    ) ? (
                      <span
                        className={cn(
                          "text-xs font-medium",
                          decision.className,
                        )}
                      >
                        {decision.label}
                        {formatDate(recipient.decidedAt, viewerTime)
                          ? ` · ${formatDate(recipient.decidedAt, viewerTime)}`
                          : ""}
                      </span>
                    ) : null}
                  </div>
                );
              })}
              {latest.dueDate || latest.expiresAt ? (
                <div
                  className={cn(
                    "flex flex-wrap items-center gap-x-6 gap-y-1 pl-7 text-sm text-foreground-muted",
                  )}
                >
                  {latest.dueDate ? (
                    <p className={cn("m-0")}>
                      Response due {formatDate(latest.dueDate, viewerTime)}
                    </p>
                  ) : null}
                  {latest.expiresAt ? (
                    <p className={cn("m-0 sm:ml-auto")}>
                      Link expires {formatDate(latest.expiresAt, viewerTime)}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
            {canManageApproval ? (
              <div
                className={cn("flex flex-wrap items-center justify-end gap-2")}
              >
                <ActionButton
                  onClick={() => setPreviewOpen(true)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  View frozen package
                </ActionButton>
                <ActionButton
                  onClick={() => setWithdrawOpen(true)}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  Withdraw request
                </ActionButton>
              </div>
            ) : null}
          </div>
        ) : conceptLocked && latest?.status === "APPROVED" ? (
          <div className={cn("space-y-4")}>
            <InlineNotice
              icon={<Icon name="TickCircle" size={15} />}
              title="Client approval recorded"
              tone="success"
            >
              The approved Concept is locked as the planning baseline for
              Coordination.
            </InlineNotice>
            <section
              className={cn(
                "flex flex-wrap items-center justify-between gap-2",
              )}
            >
              <div className={cn("flex flex-wrap gap-2")}>
                <ActionButton
                  onClick={() => setPreviewOpen(true)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  View approved package
                </ActionButton>
                <ActionButton
                  href={`/events/${eventId}/coordination/master-plan`}
                  size="sm"
                  type="button"
                >
                  Open Coordination
                </ActionButton>
              </div>
              {canManageApproval && (
                <ActionButton
                  onClick={() => setReopenOpen(true)}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  Reopen for amendment
                </ActionButton>
              )}
            </section>
          </div>
        ) : (
          <div className={cn("space-y-5")}>
            {latest?.status === "DRAFT" ? (
              <InlineNotice
                icon={<Icon name="Warning2" size={15} />}
                title="An unfinished approval draft was found"
                tone="warning"
              >
                This draft was never sent. Discard it to prepare a new request;
                new requests are saved and sent together so a failed send can be
                retried safely.
              </InlineNotice>
            ) : latest?.status === "EXPIRED" ? (
              <InlineNotice
                icon={<Icon name="Clock" size={15} />}
                title="The client approval request expired"
                tone="warning"
              >
                The decision link is no longer active. Once the current Concept
                has internal approval, send a fresh request to the client.
              </InlineNotice>
            ) : latest &&
              ["CHANGES_REQUESTED", "REJECTED"].includes(latest.status) ? (
              <InlineNotice
                icon={
                  <Icon
                    name={latest.status === "REJECTED" ? "Danger" : "Warning2"}
                    size={15}
                  />
                }
                title={STATUS_LABEL[latest.status]}
                tone={latest.status === "REJECTED" ? "danger" : "warning"}
              >
                <InlineNoticeDescription className={cn("mt-1")}>
                  {latest.decisionComment ||
                    "Review the client decision, amend the Concept, and send a fresh package when it is ready."}
                </InlineNoticeDescription>
              </InlineNotice>
            ) : reopenedAfterApproval ? (
              <InlineNotice
                icon={<Icon name="Refresh" size={15} />}
                title="The approved Concept was reopened"
                tone="warning"
              >
                The previous approval remains in the audit trail, but the
                amended Concept needs a fresh client decision.
              </InlineNotice>
            ) : null}

            {latest?.status === "DRAFT" && canManageApproval ? (
              <ActionButton
                onClick={() => setWithdrawOpen(true)}
                size="sm"
                type="button"
                variant="outline"
              >
                Discard unfinished draft
              </ActionButton>
            ) : !packageReady ? (
              <InlineNotice
                icon={<Icon name="Shield" size={15} />}
                title="Client approval opens after team review"
                tone="info"
              >
                Finish the approval package and have a teammate review it first.
                The readiness summary beside this workflow points to each
                missing decision.
              </InlineNotice>
            ) : canRequest ? (
              <EmptyState
                icon={<Icon name="Send2" size={10} />}
                title="Ready for the client decision"
                description="Choose every required approver, review the frozen package, and confirm exactly who will receive it."
                actions={
                  <div className={cn("flex flex-wrap gap-2")}>
                    <ClientApprovalRequestFlow
                      contacts={contacts}
                      eventId={eventId}
                      isSending={requestSending}
                      onSend={sendRequest}
                    />
                    <ActionButton
                      onClick={() => setPreviewOpen(true)}
                      type="button"
                      variant="outline"
                      size="sm"
                    >
                      Preview client package
                    </ActionButton>
                  </div>
                }
              />
            ) : !canManageApproval ? (
              <p className={cn("m-0 text-sm text-foreground-muted")}>
                Your role on this event doesn’t allow you to send a client
                approval request.
              </p>
            ) : null}
          </div>
        )}
      </ApprovalPipelineStep>

      <ConfirmDialog
        confirmLabel={
          latest?.status === "DRAFT" ? "Discard draft" : "Withdraw request"
        }
        description={
          latest?.status === "DRAFT"
            ? "Discard this unsent draft. You can then prepare a new client approval request."
            : "The client links will stop accepting decisions. You can send a fresh package after making any required changes."
        }
        isPending={withdrawApproval.isPending}
        onConfirm={() => {
          if (!latest) return;
          withdrawApproval.mutate(latest.id, {
            onSuccess: () => setWithdrawOpen(false),
          });
        }}
        onOpenChange={setWithdrawOpen}
        open={withdrawOpen}
        pendingLabel="Withdrawing…"
        title={
          latest?.status === "DRAFT"
            ? "Discard this approval draft?"
            : "Withdraw this client request?"
        }
      />

      <AppDialog
        className={cn("sm:max-w-5xl")}
        description="Read the exact Concept package prepared for the client decision."
        onOpenChange={setPreviewOpen}
        open={previewOpen}
        title={
          latest?.snapshotJson &&
          (latest.status === "SENT" ||
            (conceptLocked && latest.status === "APPROVED"))
            ? "Frozen Concept package"
            : "Current Concept package preview"
        }
      >
        {latest?.snapshotJson &&
        (latest.status === "SENT" ||
          (conceptLocked && latest.status === "APPROVED")) ? (
          <ConceptSummaryPreviewFromJson json={latest.snapshotJson} />
        ) : summaryQuery.isLoading ? (
          <Skeleton className={cn("h-72 w-full rounded-xl")} />
        ) : summaryQuery.data ? (
          <ConceptSummaryPreview snapshot={summaryQuery.data} />
        ) : (
          <InlineNotice
            icon={<Icon name="Warning2" size={15} />}
            title="The Concept package could not be loaded"
            tone="danger"
          >
            Close this preview and try again before sending the approval
            request.
          </InlineNotice>
        )}
      </AppDialog>

      <ReopenConceptDialog
        eventId={eventId}
        onConfirm={(reason) =>
          reopenConcept.mutate(
            { eventId, reason },
            {
              onSuccess: () => {
                setReopenOpen(false);
                feedback.success("Concept reopened for amendment");
              },
              onError: (error) =>
                feedback.error(error, "Unable to reopen the Concept."),
            },
          )
        }
        onOpenChange={setReopenOpen}
        open={reopenOpen}
        reopening={reopenConcept.isPending}
      />
    </>
  );
}
