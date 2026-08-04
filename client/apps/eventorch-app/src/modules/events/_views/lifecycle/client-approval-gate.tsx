"use client";

import { useState } from "react";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { ConfirmDialog } from "@eventorch/ui/components/confirm-dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import {
  InlineNotice,
  InlineNoticeDescription,
} from "@eventorch/ui/components/inline-notice";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import {
  useAddRecipientMutation,
  useApprovals,
  useConceptApprovalSummary,
  useCreateApprovalMutation,
  useSendApprovalMutation,
  useWithdrawApprovalMutation,
} from "../../hooks/use-approvals";
import {
  useCoordinationCommercialWorkspace,
  usePlanningDashboardSnapshotByEvent,
} from "../../hooks/use-corporate-plan";
import {
  useEventAuthorization,
  useReopenConceptMutation,
  useStageReadiness,
} from "../../hooks/use-planner-event";
import { canEventAction } from "../../lib/event-authorization";
import { useEventClientContacts } from "../../services/event-client-contact.service";
import type {
  ApprovalRecipientDto,
  ApprovalStatus,
  ApprovalSubjectType,
} from "../../types/approval";
import {
  ApprovalPipelineStep,
  type ApprovalStepState,
} from "../concept/approval-pipeline-step";
import { ConceptSummaryPreview } from "./concept-summary-preview";
import { ConceptSummaryPreviewFromJson } from "./concept-summary-preview";
import { ClientApprovalRequestFlow } from "./client-approval-request-flow";
import { ReopenConceptDialog } from "../concept/reopen-concept-dialog";
import { feedback } from "@/lib/tools/feedback";

interface ClientApprovalGateProperties {
  readonly eventId: string;
  readonly subjectType: ApprovalSubjectType;
  readonly stepNumber: number;
  readonly state: ApprovalStepState;
  readonly reviewApproved: boolean;
}

const STATUS_LABEL: Record<ApprovalStatus, string> = {
  DRAFT: "Draft",
  SENT: "Awaiting client",
  APPROVED: "Approved",
  CHANGES_REQUESTED: "Changes requested",
  REJECTED: "Not approved",
  WITHDRAWN: "Withdrawn",
  EXPIRED: "Expired",
};

/** Formats a server timestamp as a compact audit date. */
function formatDate(value: string | null): string | null {
  if (!value) return null;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
    new Date(value),
  );
}

/** Maps an individual client decision to the icon used in its audit row. */
function recipientIcon(recipient: ApprovalRecipientDto): {
  readonly icon: "CheckCircle2" | "AlertCircle" | "Clock";
  readonly className: string;
  readonly label: string;
} {
  if (recipient.decision === "APPROVED") {
    return {
      icon: "CheckCircle2",
      className: "text-success",
      label: "Approved",
    };
  }
  if (
    recipient.decision === "CHANGES_REQUESTED" ||
    recipient.decision === "REJECTED"
  ) {
    return {
      icon: "AlertCircle",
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
  subjectType,
  stepNumber,
  state,
  reviewApproved,
}: ClientApprovalGateProperties) {
  const approvalsQuery = useApprovals(eventId);
  const contactsQuery = useEventClientContacts(eventId);
  const summaryQuery = useConceptApprovalSummary(eventId);
  const commercialQuery = useCoordinationCommercialWorkspace(eventId);
  const readinessQuery = useStageReadiness(eventId, "CONCEPT");
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const authorization = useEventAuthorization(eventId);
  const createApproval = useCreateApprovalMutation(eventId);
  const addRecipient = useAddRecipientMutation(eventId);
  const sendApproval = useSendApprovalMutation(eventId);
  const withdrawApproval = useWithdrawApprovalMutation(eventId);
  const reopenConcept = useReopenConceptMutation(eventId);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);

  const canManageApproval = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
        }
      : null,
    "EDIT_CONCEPT",
  );
  const latest = (approvalsQuery.data ?? []).find(
    (approval) => approval.subjectType === subjectType,
  );
  const conceptLocked = snapshotQuery.data?.overview.conceptLocked ?? false;
  const reopenedAfterApproval = latest?.status === "APPROVED" && !conceptLocked;
  const submissionBlockers = (readinessQuery.data?.groups ?? [])
    .flatMap((group) => group.checks)
    .filter(
      (check) =>
        check.severity === "BLOCKER" &&
        !check.complete &&
        check.code !== "EVENT_PLAN_APPROVED",
    );
  const commercialConfirmed =
    commercialQuery.data?.guardrail?.status === "CONFIRMED";
  const packageReady =
    readinessQuery.data != null &&
    submissionBlockers.length === 0 &&
    commercialConfirmed &&
    reviewApproved;
  const canRequest =
    canManageApproval &&
    packageReady &&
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
  const isLoading =
    approvalsQuery.isLoading ||
    contactsQuery.isLoading ||
    readinessQuery.isLoading ||
    commercialQuery.isLoading ||
    snapshotQuery.isLoading;
  const requestSending =
    createApproval.isPending ||
    addRecipient.isPending ||
    sendApproval.isPending;

  /** Creates one approval, attaches every additional recipient, then sends it. */
  async function sendRequest(values: {
    readonly contactIds: readonly string[];
    readonly description: string | null;
    readonly dueDate: string | null;
  }) {
    const [primaryContactId, ...extraContactIds] = values.contactIds;
    if (!primaryContactId)
      throw new Error("Choose at least one client approver.");
    const approval = await createApproval.mutateAsync({
      subjectType,
      subjectId: null,
      title: "Approve the event concept",
      description: values.description,
      recipientContactId: primaryContactId,
      dueDate: values.dueDate,
    });
    for (const contactId of extraContactIds) {
      await addRecipient.mutateAsync({
        approvalId: approval.id,
        payload: { contactId },
      });
    }
    await sendApproval.mutateAsync({ approvalId: approval.id });
  }

  return (
    <>
      <ApprovalPipelineStep
        id="client-approval"
        state={state}
        statusLabel={statusLabel}
        stepNumber={stepNumber}
        subtitle="The client accepts the frozen Concept package before Coordination begins."
        title="Client approval"
      >
        {isLoading ? (
          <div className={cn("space-y-3")}>
            <Skeleton className={cn("h-14 w-full rounded-lg")} />
            <Skeleton className={cn("h-9 w-52 rounded-md")} />
          </div>
        ) : approvalsQuery.isError || contactsQuery.isError ? (
          <InlineNotice
            icon={<Icon name="AlertCircle" size={15} />}
            title="Client approval could not be loaded"
            tone="risk"
          >
            Refresh this page before sending or acting on an approval request.
          </InlineNotice>
        ) : latest?.status === "SENT" ? (
          <div className={cn("space-y-5")}>
            <InlineNotice
              icon={<Icon name="Clock" size={15} />}
              title="The Concept is with the client"
              tone="info"
            >
              The frozen package cannot settle until every named recipient has
              approved it.
            </InlineNotice>
            <div className={cn("divide-y divide-border")}>
              {latest.recipients.map((recipient) => {
                const decision = recipientIcon(recipient);
                return (
                  <div
                    className={cn(
                      "flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between",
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
                    <span
                      className={cn("text-xs font-medium", decision.className)}
                    >
                      {decision.label}
                      {formatDate(recipient.decidedAt)
                        ? ` · ${formatDate(recipient.decidedAt)}`
                        : ""}
                    </span>
                  </div>
                );
              })}
            </div>
            {canManageApproval ? (
              <div className={cn("flex flex-wrap items-center gap-2")}>
                <MainButton
                  onClick={() => setPreviewOpen(true)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  View frozen package
                </MainButton>
                <MainButton
                  onClick={() => setWithdrawOpen(true)}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  Withdraw request
                </MainButton>
              </div>
            ) : null}
          </div>
        ) : conceptLocked && latest?.status === "APPROVED" ? (
          <div className={cn("space-y-4")}>
            <InlineNotice
              icon={<Icon name="CheckCircle2" size={15} />}
              title="Client approval recorded"
              tone="ok"
            >
              The approved Concept is locked as the planning baseline for
              Coordination.
            </InlineNotice>
            <div className={cn("flex flex-wrap gap-2")}>
              <MainButton
                onClick={() => setPreviewOpen(true)}
                size="sm"
                type="button"
                variant="outline"
              >
                View approved package
              </MainButton>
              <MainButton
                href={`/events/${eventId}/coordination`}
                size="sm"
                type="button"
              >
                Open Coordination
              </MainButton>
              {canManageApproval ? (
                <MainButton
                  onClick={() => setReopenOpen(true)}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  Reopen for amendment
                </MainButton>
              ) : null}
            </div>
          </div>
        ) : (
          <div className={cn("space-y-5")}>
            {latest &&
            ["CHANGES_REQUESTED", "REJECTED"].includes(latest.status) ? (
              <InlineNotice
                icon={<Icon name="AlertTriangle" size={15} />}
                title={STATUS_LABEL[latest.status]}
                tone="risk"
              >
                <InlineNoticeDescription className={cn("mt-1")}>
                  {latest.decisionComment ||
                    "Review the client decision, amend the Concept, and send a fresh package when it is ready."}
                </InlineNoticeDescription>
              </InlineNotice>
            ) : reopenedAfterApproval ? (
              <InlineNotice
                icon={<Icon name="RefreshCw" size={15} />}
                title="The approved Concept was reopened"
                tone="warn"
              >
                The previous approval remains in the audit trail, but the
                amended Concept needs a fresh client decision.
              </InlineNotice>
            ) : null}

            {!packageReady ? (
              <InlineNotice
                icon={<Icon name="Shield" size={15} />}
                title="Client approval unlocks after internal sign-off"
                tone="neutral"
              >
                Finish the approval package and internal review first. The
                readiness summary beside this workflow points to each missing
                decision.
              </InlineNotice>
            ) : canRequest ? (
              <Empty className={cn("border-0 p-0 text-left md:p-0")}>
                <EmptyHeader className={cn("items-start text-left")}>
                  <EmptyMedia variant="icon">
                    <Icon name="Send" size={20} />
                  </EmptyMedia>
                  <EmptyTitle>Ready for the client decision</EmptyTitle>
                  <EmptyDescription className={cn("text-left")}>
                    Choose every required approver, review the frozen package,
                    and confirm exactly who will receive it.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent className={cn("max-w-none items-start")}>
                  <div className={cn("flex flex-wrap gap-2")}>
                    <ClientApprovalRequestFlow
                      contacts={contactsQuery.data ?? []}
                      eventId={eventId}
                      isSending={requestSending}
                      onSend={sendRequest}
                    />
                    <MainButton
                      onClick={() => setPreviewOpen(true)}
                      type="button"
                      variant="outline"
                    >
                      Preview client package
                    </MainButton>
                  </div>
                </EmptyContent>
              </Empty>
            ) : !canManageApproval ? (
              <p className={cn("m-0 text-sm text-foreground-muted")}>
                Client approval requests are managed by Concept governance.
              </p>
            ) : null}
          </div>
        )}
      </ApprovalPipelineStep>

      <ConfirmDialog
        confirmLabel="Withdraw request"
        description="The client links will stop accepting decisions. You can send a fresh package after making any required changes."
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
        title="Withdraw this client request?"
      />

      <AppDialog
        className={cn("sm:max-w-5xl")}
        description="Read the exact Concept package prepared for the client decision."
        onOpenChange={setPreviewOpen}
        open={previewOpen}
        title={
          latest?.snapshotJson
            ? "Frozen Concept package"
            : "Concept package preview"
        }
      >
        {latest?.snapshotJson ? (
          <ConceptSummaryPreviewFromJson json={latest.snapshotJson} />
        ) : summaryQuery.isLoading ? (
          <Skeleton className={cn("h-72 w-full rounded-xl")} />
        ) : summaryQuery.data ? (
          <ConceptSummaryPreview snapshot={summaryQuery.data} />
        ) : (
          <InlineNotice
            icon={<Icon name="AlertCircle" size={15} />}
            title="The Concept package could not be loaded"
            tone="risk"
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
