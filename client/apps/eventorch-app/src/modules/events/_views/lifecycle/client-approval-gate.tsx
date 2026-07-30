"use client";

import { useState } from "react";
import Link from "next/link";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Badge } from "@eventorch/ui/components/badge";
import { Alert, AlertDescription, AlertTitle } from "@eventorch/ui/components/alert";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  useAddRecipientMutation,
  useApprovals,
  useConceptApprovalSummary,
  useCreateApprovalMutation,
  useSendApprovalMutation,
  useWithdrawApprovalMutation,
} from "../../hooks/use-approvals";
import { useEventClientContacts } from "../../services/event-client-contact.service";
import {
  useCoordinationCommercialWorkspace,
  usePlanningDashboardSnapshotByEvent,
} from "../../hooks/use-corporate-plan";
import { useStageReadiness } from "../../hooks/use-planner-event";
import { ClientGovernanceDialog } from "../dashboards/client-governance-dialog";
import {
  ApprovalPipelineStep,
  type ApprovalStepState,
} from "../concept/approval-pipeline-step";
import { ConceptSummaryPreview } from "./concept-summary-preview";
import { ContactMultiSelect } from "./contact-multi-select";
import { ClientContactQuickAdd } from "../dashboards/client-contact-quick-add";
import type { ApprovalStatus, ApprovalSubjectType } from "../../types/approval";
import { useEventAuthorization } from "../../hooks/use-planner-event";
import { canEventAction } from "../../lib/event-authorization";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";

interface ClientApprovalGateProperties {
  readonly eventId: string;
  readonly subjectType: ApprovalSubjectType;
  readonly requestTitle: string;
  readonly stepNumber: number;
  readonly state: ApprovalStepState;
  /** Whether the internal-review step (its own pipeline step now) has been approved. */
  readonly reviewApproved: boolean;
}

const statusBadge: Record<
  ApprovalStatus,
  { label: string; variant: "success" | "warning" | "danger" | "outline" }
> = {
  DRAFT: { label: "Draft", variant: "outline" },
  SENT: { label: "Awaiting client decision", variant: "warning" },
  APPROVED: { label: "Approved", variant: "success" },
  CHANGES_REQUESTED: { label: "Changes requested", variant: "danger" },
  REJECTED: { label: "Rejected", variant: "danger" },
  WITHDRAWN: { label: "Withdrawn", variant: "outline" },
  EXPIRED: { label: "Expired", variant: "outline" },
};

/**
 * Reusable gate panel binding a lifecycle stage gate to a real client
 * decision on the generic Approval aggregate — request, track, and
 * withdraw, scoped to one subjectType per gate (e.g. EVENT_PLAN for
 * Concept Approval).
 */
export function ClientApprovalGate({
  eventId,
  subjectType,
  requestTitle,
  stepNumber,
  state,
  reviewApproved,
}: ClientApprovalGateProperties) {
  const approvalsQuery = useApprovals(eventId);
  const authorization = useEventAuthorization(eventId);
  const canManageApproval = canEventAction(
    authorization.data ? { role: authorization.data.myEventRole, permissions: authorization.data.myPermissions } : null,
    "EDIT_CONCEPT",
  );
  const contactsQuery = useEventClientContacts(eventId);
  const createApproval = useCreateApprovalMutation(eventId);
  const addRecipient = useAddRecipientMutation(eventId);
  const sendApproval = useSendApprovalMutation(eventId);
  const withdrawApproval = useWithdrawApprovalMutation(eventId);
  const summaryQuery = useConceptApprovalSummary(
    subjectType === "EVENT_PLAN" ? eventId : undefined,
  );
  const commercialWorkspaceQuery = useCoordinationCommercialWorkspace(
    subjectType === "EVENT_PLAN" ? eventId : undefined,
  );

  // Concept approves only the client's commercial boundary. Detailed package
  // estimates, commitments, invoices, and payments are built later in
  // Coordination, so they must never block this lifecycle gate.
  const requiresCommercialGuardrail = subjectType === "EVENT_PLAN";
  const commercialGuardrailConfirmed =
    commercialWorkspaceQuery.data?.guardrail?.status === "CONFIRMED";
  const commercialGateSatisfied =
    !requiresCommercialGuardrail || commercialGuardrailConfirmed;

  // A second team member must review the concept before it's sent to the
  // client — its own pipeline step now; reviewApproved is passed down from
  // the orchestrator so this gate can still block "Request client approval".
  const requiresInternalReview = subjectType === "EVENT_PLAN";
  const reviewGateSatisfied = !requiresInternalReview || reviewApproved;

  const [governanceOpen, setGovernanceOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [approvalFeedback, setApprovalFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const approvals = approvalsQuery.data ?? [];
  const relevant = approvals.filter((a) => a.subjectType === subjectType);
  const latest = relevant[0] ?? null;
  const contacts = contactsQuery.data ?? [];
  const effectiveContactIds =
    selectedContactIds.length > 0
      ? selectedContactIds
      : contacts[0]
        ? [contacts[0].id]
        : [];

  // For the concept, "currently approved" is the concept baseline lock — not
  // merely "the latest approval record says APPROVED". Reopening for amendment
  // clears the lock while the prior approval record remains APPROVED, so the
  // planner must be able to re-request approval on the amended concept.
  const conceptGate = subjectType === "EVENT_PLAN";
  const readinessQuery = useStageReadiness(
    conceptGate ? eventId : undefined,
    conceptGate ? "CONCEPT" : undefined,
  );
  const submissionBlockers = (readinessQuery.data?.groups ?? [])
    .flatMap((group) => group.checks)
    .filter(
      (check) =>
        check.severity === "BLOCKER" &&
        !check.complete &&
        check.code !== "EVENT_PLAN_APPROVED",
    );
  const readinessGateSatisfied =
    !conceptGate ||
    (readinessQuery.data != null && submissionBlockers.length === 0);
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(
    conceptGate ? eventId : undefined,
  );
  // Default to locked while the snapshot loads: an APPROVED concept is
  // normally locked, so this avoids briefly flashing the re-request CTA before
  // the snapshot confirms whether it was actually reopened.
  const conceptLocked = conceptGate
    ? (snapshotQuery.data?.overview.conceptLocked ?? true)
    : false;
  const reopenedAfterApproval =
    conceptGate && latest?.status === "APPROVED" && !conceptLocked;

  const canRequest =
    canManageApproval && (!latest ||
    latest.status === "WITHDRAWN" ||
    latest.status === "REJECTED" ||
    latest.status === "CHANGES_REQUESTED" ||
    reopenedAfterApproval);

  const stepStatusLabel = reopenedAfterApproval
    ? "Reopened for amendment"
    : latest
      ? statusBadge[latest.status].label
      : "Not started";

  const pipelineStep = (
    <ApprovalPipelineStep
      state={state}
      statusLabel={stepStatusLabel}
      stepNumber={stepNumber}
      subtitle="The client reviews and approves the full concept package."
      title="Client approval"
    >
      <div className="space-y-3">
        {latest ? (
          <div className="flex flex-wrap items-center gap-2">
            {reopenedAfterApproval ? (
              <Badge variant="warning">Reopened for amendment</Badge>
            ) : (
              <Badge variant={statusBadge[latest.status].variant}>
                {statusBadge[latest.status].label}
              </Badge>
            )}
            {latest.recipients.length > 1 ? (
              <span className="flex flex-wrap items-center gap-1.5 text-xs text-ink-4">
                {latest.recipients.map((recipient) => (
                  <span
                    className="rounded-full border border-rule bg-paper px-2 py-0.5"
                    key={recipient.id}
                  >
                    {recipient.name}
                    {recipient.decision
                      ? ` · ${statusBadge[recipient.decision as ApprovalStatus]?.label ?? recipient.decision}`
                      : " · pending"}
                  </span>
                ))}
              </span>
            ) : latest.recipientName ? (
              <span className="text-xs text-ink-4">{latest.recipientName}</span>
            ) : null}
            {latest.decidedAt ? (
              <span className="text-xs text-ink-5">
                ·{" "}
                {new Intl.DateTimeFormat(undefined, {
                  dateStyle: "medium",
                }).format(new Date(latest.decidedAt))}
              </span>
            ) : null}
          </div>
        ) : (
          <p className="m-0 text-sm text-ink-4">No approval requested yet.</p>
        )}

        {reopenedAfterApproval ? (
          <p className="m-0 text-xs text-ink-4">
            The concept was reopened for amendment — re-request client approval
            of the updated concept before completing Concept.
          </p>
        ) : null}

        {latest?.decisionComment ? (
          <p className="m-0 rounded-md border border-rule bg-paper px-3 py-2 text-xs text-ink-4">
            {latest.decisionComment}
          </p>
        ) : null}

        {requiresCommercialGuardrail && canRequest ? (
          <div className="flex items-start gap-2 rounded-md border border-rule bg-paper px-3 py-2">
            <Icon
              className={
                commercialGuardrailConfirmed ? "text-success" : "text-warning"
              }
              name={
                commercialGuardrailConfirmed ? "CheckCircle" : "AlertCircle"
              }
              size={15}
            />
            <p className="m-0 text-xs text-ink-4">
              {commercialGuardrailConfirmed
                ? "Commercial guardrail confirmed."
                : "Confirm the commercial guardrail above before requesting client approval."}
            </p>
          </div>
        ) : null}

        {requiresInternalReview && canRequest && !reviewApproved ? (
          <div className="flex items-start gap-2 rounded-md border border-rule bg-paper px-3 py-2">
            <Icon className="text-warning" name="AlertCircle" size={15} />
            <p className="m-0 text-xs text-ink-4">
              Complete the internal review above before requesting client
              approval.
            </p>
          </div>
        ) : null}

        {conceptGate && canRequest && submissionBlockers.length > 0 ? (
          <div className="rounded-md border border-warning bg-warn-tint px-3 py-2">
            <p className="m-0 text-xs font-medium text-warn">
              Complete the Concept package before requesting client approval:
            </p>
            <ul className="m-0 mt-1 list-disc space-y-0.5 pl-4 text-xs text-warn">
              {submissionBlockers.map((blocker) => (
                <li key={blocker.code}>{blocker.label}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {canRequest ? (
            contacts.length > 0 ? (
              <>
                {contacts.length > 1 ? (
                  <ContactMultiSelect
                    items={contacts}
                    onChange={setSelectedContactIds}
                    selectedIds={effectiveContactIds}
                  />
                ) : null}
                <MainButton
                  disabled={
                    effectiveContactIds.length === 0 ||
                    !commercialGateSatisfied ||
                    !reviewGateSatisfied ||
                    !readinessGateSatisfied
                  }
                  onClick={() => setGovernanceOpen(true)}
                  size="sm"
                >
                  Request client approval
                </MainButton>
                {subjectType === "EVENT_PLAN" ? (
                  <MainButton
                    onClick={() => setPreviewOpen(true)}
                    size="sm"
                    variant="ghost"
                  >
                    Preview summary
                  </MainButton>
                ) : null}
              </>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <p className="m-0 text-xs text-ink-5">
                  Add a client contact before requesting approval.
                </p>
                <ClientContactQuickAdd
                  eventId={eventId}
                  onAdded={(contact) => setSelectedContactIds([contact.id])}
                />
              </div>
            )
          ) : null}

          {canManageApproval && latest?.status === "SENT" ? (
            <MainButton
              disabled={withdrawApproval.isPending}
              onClick={() => withdrawApproval.mutate(latest.id)}
              size="sm"
              variant="outline"
            >
              {withdrawApproval.isPending ? "Withdrawing…" : "Withdraw"}
            </MainButton>
          ) : null}

          {!canManageApproval ? (
            <p className="m-0 text-xs text-ink-4">Client approval requests are managed by Concept governance.</p>
          ) : null}

          <Link
            className="text-xs font-medium text-accent hover:underline"
            href={`/events/${eventId}/control/approvals`}
          >
            View approval history
          </Link>
        </div>
      </div>
    </ApprovalPipelineStep>
  );

  return (
    <>
      {pipelineStep}
      {approvalFeedback ? (
        <Alert className={`mt-3 ${approvalFeedback.type === "error" ? "border-danger bg-danger-tint/30 text-danger" : "border-success/30 bg-success-tint text-success"}`}>
          <AlertTitle>{approvalFeedback.type === "error" ? "Approval request failed" : "Approval request sent"}</AlertTitle>
          <AlertDescription className={approvalFeedback.type === "error" ? "text-danger" : "text-success"}>
            {approvalFeedback.message}
          </AlertDescription>
        </Alert>
      ) : null}

      {effectiveContactIds.length > 0 ? (
        <ClientGovernanceDialog
          contactName={
            effectiveContactIds.length === 1
              ? (contacts.find((c) => c.id === effectiveContactIds[0])?.name ??
                "")
              : `${effectiveContactIds.length} recipients`
          }
          fixedTitle={requestTitle}
          onOpenChange={setGovernanceOpen}
          open={governanceOpen}
          sending={
            createApproval.isPending ||
            addRecipient.isPending ||
            sendApproval.isPending
          }
          onSubmit={async (values) => {
            const [primaryContactId, ...extraContactIds] = effectiveContactIds;
            try {
              setApprovalFeedback(null);
              const approval = await createApproval.mutateAsync({
                subjectType,
                subjectId: null,
                title: values.title,
                description: values.description || null,
                recipientContactId: primaryContactId,
                dueDate: values.dueDate,
              });
              for (const contactId of extraContactIds) {
                await addRecipient.mutateAsync({
                  approvalId: approval.id,
                  payload: { contactId },
                });
              }
              // No snapshotJson here — the backend builds the concept
              // summary authoritatively for EVENT_PLAN approvals.
              await sendApproval.mutateAsync({ approvalId: approval.id });
              setGovernanceOpen(false);
              setApprovalFeedback({
                type: "success",
                message: "The Concept was sent for client approval. The next step is waiting for the client response.",
              });
            } catch (error) {
              setApprovalFeedback({
                type: "error",
                message: getApiErrorMessage(error, "Unable to send the Concept for client approval."),
              });
              throw error;
            }
          }}
        />
      ) : null}

      {subjectType === "EVENT_PLAN" ? (
        <AppDialog
          className="sm:max-w-3xl"
          onOpenChange={setPreviewOpen}
          open={previewOpen}
          title="Concept summary preview"
        >
          {summaryQuery.isLoading ? (
            <p className="m-0 text-sm text-ink-4">Loading…</p>
          ) : summaryQuery.data ? (
            <ConceptSummaryPreview snapshot={summaryQuery.data} />
          ) : (
            <p className="m-0 text-sm text-ink-4">
              Unable to load the concept summary.
            </p>
          )}
        </AppDialog>
      ) : null}
    </>
  );
}
