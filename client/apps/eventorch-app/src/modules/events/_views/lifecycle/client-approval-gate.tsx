"use client";

import { useState } from "react";
import Link from "next/link";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@eventorch/ui/components/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { Textarea } from "@eventorch/ui/components/textarea";
import { useSession } from "@/lib/session";
import {
  useAddRecipientMutation,
  useApprovals,
  useConceptApprovalSummary,
  useCreateApprovalMutation,
  useSendApprovalMutation,
  useWithdrawApprovalMutation,
} from "../../hooks/use-approvals";
import {
  useDecideConceptReviewMutation,
  useConceptReview,
  useRequestConceptReviewMutation,
} from "../../hooks/use-concept-review";
import { useEventClientContacts } from "../../services/event-client-contact.service";
import { useBudgetEstimate } from "../../hooks/use-budget-estimate";
import { usePlanningDashboardSnapshotByEvent } from "../../hooks/use-corporate-plan";
import { useEventTeamMembers } from "../../hooks/use-planner-event";
import { ClientGovernanceDialog } from "../dashboards/client-governance-dialog";
import { ConceptSummaryPreview } from "./concept-summary-preview";
import { ContactMultiSelect } from "./contact-multi-select";
import type { ApprovalStatus, ApprovalSubjectType } from "../../types/approval";

interface ClientApprovalGateProperties {
  readonly eventId: string;
  readonly subjectType: ApprovalSubjectType;
  readonly requestTitle: string;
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
}: ClientApprovalGateProperties) {
  // useAuthStore only holds the just-logged-in-this-tab identity (never
  // rehydrated on page load/refresh) — useSession() is the source that's
  // reliably populated for an already-authenticated visit, which is the
  // normal case here.
  const { data: session } = useSession();
  const user = session?.user;
  const approvalsQuery = useApprovals(eventId);
  const contactsQuery = useEventClientContacts(eventId);
  const createApproval = useCreateApprovalMutation(eventId);
  const addRecipient = useAddRecipientMutation(eventId);
  const sendApproval = useSendApprovalMutation(eventId);
  const withdrawApproval = useWithdrawApprovalMutation(eventId);
  const summaryQuery = useConceptApprovalSummary(
    subjectType === "EVENT_PLAN" ? eventId : undefined,
  );
  const estimateQuery = useBudgetEstimate(
    subjectType === "EVENT_PLAN" ? eventId : undefined,
  );

  // The concept package must carry an approved budget estimate, so the concept
  // gate cannot be submitted until the planner has approved it on the Budget
  // page. Other gate types (e.g. BUDGET) are unaffected.
  const requiresBudgetEstimate = subjectType === "EVENT_PLAN";
  const budgetEstimateApproved = estimateQuery.data?.status === "APPROVED";
  const budgetGateSatisfied = !requiresBudgetEstimate || budgetEstimateApproved;

  // A second team member must review the concept before it's sent to the
  // client — a standard planning-practice check that has no equivalent for
  // the other approval subject types (e.g. BUDGET).
  const requiresInternalReview = subjectType === "EVENT_PLAN";
  const reviewQuery = useConceptReview(
    requiresInternalReview ? eventId : undefined,
  );
  const review = reviewQuery.data ?? null;
  const reviewGateSatisfied = !requiresInternalReview || review?.status === "APPROVED";
  const requestReview = useRequestConceptReviewMutation(eventId);
  const decideReview = useDecideConceptReviewMutation(eventId);
  const teamMembersQuery = useEventTeamMembers(eventId ?? "");
  const teamMembers = (teamMembersQuery.data ?? []).filter(
    (member) => member.userId && member.userId !== user?.id,
  );
  const [selectedReviewerId, setSelectedReviewerId] = useState<string | null>(
    null,
  );
  const [reviewChangesComment, setReviewChangesComment] = useState("");
  const isAssignedReviewer =
    review?.status === "PENDING" && review.reviewerId === user?.id;

  const [governanceOpen, setGovernanceOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);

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
    !latest ||
    latest.status === "WITHDRAWN" ||
    latest.status === "REJECTED" ||
    latest.status === "CHANGES_REQUESTED" ||
    reopenedAfterApproval;

  return (
    <Card className="border border-rule bg-eo-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Icon className="text-accent" name="Shield" size={15} />
          Client approval
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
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

        {requiresBudgetEstimate && canRequest ? (
          <div className="flex items-start gap-2 rounded-md border border-rule bg-paper px-3 py-2">
            <Icon
              className={budgetEstimateApproved ? "text-success" : "text-warning"}
              name={budgetEstimateApproved ? "CheckCircle" : "AlertCircle"}
              size={15}
            />
            <p className="m-0 text-xs text-ink-4">
              {budgetEstimateApproved
                ? "Budget estimate accepted."
                : "Accept the budget estimate above before requesting client approval."}
            </p>
          </div>
        ) : null}

        {requiresInternalReview && canRequest ? (
          <div className="space-y-2 rounded-md border border-rule bg-paper px-3 py-2">
            <div className="flex items-start gap-2">
              <Icon
                className={
                  review?.status === "APPROVED"
                    ? "text-success"
                    : review?.status === "CHANGES_REQUESTED"
                      ? "text-danger"
                      : "text-warning"
                }
                name={
                  review?.status === "APPROVED"
                    ? "CheckCircle"
                    : review?.status === "CHANGES_REQUESTED"
                      ? "AlertTriangle"
                      : "Clock"
                }
                size={15}
              />
              <p className="m-0 text-xs text-ink-4">
                {review?.status === "APPROVED"
                  ? "Internal review approved."
                  : review?.status === "PENDING"
                    ? "Pending internal review."
                    : review?.status === "CHANGES_REQUESTED"
                      ? `Internal reviewer requested changes${review.comment ? `: ${review.comment}` : "."}`
                      : "An internal reviewer must approve the concept before it can be sent to the client."}
              </p>
            </div>

            {isAssignedReviewer ? (
              <div className="space-y-2 pl-6">
                <Textarea
                  className="min-h-16 resize-none border-rule bg-eo-card text-xs text-ink placeholder:text-ink-5"
                  onChange={(event) => setReviewChangesComment(event.target.value)}
                  placeholder="Required if requesting changes…"
                  value={reviewChangesComment}
                />
                <div className="flex gap-2">
                  <Button
                    disabled={decideReview.isPending}
                    onClick={() =>
                      review &&
                      decideReview.mutate({
                        reviewId: review.id,
                        payload: { decision: "APPROVED" },
                      })
                    }
                    size="sm"
                  >
                    Approve concept
                  </Button>
                  <Button
                    disabled={decideReview.isPending || !reviewChangesComment.trim()}
                    onClick={() =>
                      review &&
                      decideReview.mutate({
                        reviewId: review.id,
                        payload: {
                          decision: "CHANGES_REQUESTED",
                          comment: reviewChangesComment.trim(),
                        },
                      })
                    }
                    size="sm"
                    variant="outline"
                  >
                    Request changes
                  </Button>
                </div>
              </div>
            ) : review?.status !== "PENDING" && review?.status !== "APPROVED" ? (
              <div className="flex flex-wrap items-center gap-2 pl-6">
                {teamMembers.length > 0 ? (
                  <Select
                    onValueChange={setSelectedReviewerId}
                    value={selectedReviewerId ?? undefined}
                  >
                    <SelectTrigger className="h-8 w-48 text-xs">
                      <SelectValue placeholder="Select a reviewer" />
                    </SelectTrigger>
                    <SelectContent>
                      {teamMembers.map((member) => (
                        <SelectItem key={member.userId} value={member.userId!}>
                          {member.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="m-0 text-xs text-ink-5">
                    Add another team member to the event before requesting a review.
                  </p>
                )}
                <Button
                  disabled={!selectedReviewerId || requestReview.isPending}
                  onClick={() =>
                    selectedReviewerId &&
                    requestReview.mutate({ reviewerId: selectedReviewerId })
                  }
                  size="sm"
                  variant="outline"
                >
                  {requestReview.isPending ? "Requesting…" : "Send for internal review"}
                </Button>
              </div>
            ) : null}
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
                <Button
                  disabled={
                    effectiveContactIds.length === 0 ||
                    !budgetGateSatisfied ||
                    !reviewGateSatisfied
                  }
                  onClick={() => setGovernanceOpen(true)}
                  size="sm"
                >
                  Request client approval
                </Button>
                {subjectType === "EVENT_PLAN" ? (
                  <Button
                    onClick={() => setPreviewOpen(true)}
                    size="sm"
                    variant="ghost"
                  >
                    Preview summary
                  </Button>
                ) : null}
              </>
            ) : (
              <p className="m-0 text-xs text-ink-5">
                Add a client contact before requesting approval.{" "}
                <Link
                  className="font-medium text-accent hover:underline"
                  href={`/events/${eventId}/people`}
                >
                  Add contact
                </Link>
              </p>
            )
          ) : null}

          {latest?.status === "SENT" ? (
            <Button
              disabled={withdrawApproval.isPending}
              onClick={() => withdrawApproval.mutate(latest.id)}
              size="sm"
              variant="outline"
            >
              {withdrawApproval.isPending ? "Withdrawing…" : "Withdraw"}
            </Button>
          ) : null}

          <Link
            className="text-xs font-medium text-accent hover:underline"
            href={`/events/${eventId}/control/approvals`}
          >
            View approval history
          </Link>
        </div>
      </CardContent>

      {effectiveContactIds.length > 0 ? (
        <ClientGovernanceDialog
          contactName={
            effectiveContactIds.length === 1
              ? (contacts.find((c) => c.id === effectiveContactIds[0])?.name ?? "")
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
            if (!user?.id) return;
            const [primaryContactId, ...extraContactIds] = effectiveContactIds;
            try {
              const approval = await createApproval.mutateAsync({
                subjectType,
                subjectId: null,
                title: values.title,
                description: values.description || null,
                requestedBy: user.id,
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
            } catch {
              // Mutation error state is reflected via each hook's isError;
              // the dialog stays open so the planner can retry.
            }
          }}
        />
      ) : null}

      {subjectType === "EVENT_PLAN" ? (
        <AppDialog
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
    </Card>
  );
}
