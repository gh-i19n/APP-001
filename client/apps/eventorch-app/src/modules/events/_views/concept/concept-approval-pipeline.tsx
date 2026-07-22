"use client";

import { useBudgetEstimate } from "../../hooks/use-budget-estimate";
import { useConceptReview } from "../../hooks/use-concept-review";
import { useApprovals } from "../../hooks/use-approvals";
import { useEventClientContacts } from "../../services/event-client-contact.service";
import { ClientApprovalGate } from "../lifecycle/client-approval-gate";
import type { ApprovalStepState } from "./approval-pipeline-step";
import { ConceptBudgetEstimate } from "./concept-budget-estimate";
import { InternalReviewStep } from "./internal-review-step";

interface ConceptApprovalPipelineProps {
  readonly eventId: string;
}

/**
 * Orchestrates the three Concept Approval checkpoints — Budget estimate,
 * Internal review, Client approval — as one consistent, ordered pipeline
 * instead of three separately-styled sections. Also computes the "Waiting
 * on" banner from real checkpoint state instead of a hardcoded owner: every
 * condition it needs is already fetched by the step components' own hooks,
 * so this is a frontend-only read, no backend change.
 */
export function ConceptApprovalPipeline({ eventId }: ConceptApprovalPipelineProps) {
  const estimateQuery = useBudgetEstimate(eventId);
  const reviewQuery = useConceptReview(eventId);
  const approvalsQuery = useApprovals(eventId);
  const contactsQuery = useEventClientContacts(eventId);

  const budgetApproved = estimateQuery.data?.status === "APPROVED";
  const review = reviewQuery.data ?? null;
  const reviewApproved = review?.status === "APPROVED" && review.current;
  const conceptApprovals = (approvalsQuery.data ?? []).filter(
    (approval) => approval.subjectType === "EVENT_PLAN",
  );
  const latestConceptApproval = conceptApprovals[0] ?? null;
  const clientApproved = latestConceptApproval?.status === "APPROVED";
  const hasContacts = (contactsQuery.data ?? []).length > 0;

  const budgetState: ApprovalStepState = budgetApproved
    ? "done"
    : "active";
  const reviewState: ApprovalStepState = reviewApproved
    ? "done"
    : budgetApproved
      ? "active"
      : "todo";
  const clientState: ApprovalStepState = clientApproved
    ? "done"
    : budgetApproved && reviewApproved
      ? "active"
      : "todo";

  // One ordered list of (condition, who it's waiting on, what happens next)
  // — the first unmet condition is the real current blocker, so the banner
  // can never drift out of sync with which step is actually active.
  const waitingOn = clientApproved
    ? null
    : !budgetApproved
      ? { who: "you", action: "generate a budget estimate to start this approval." }
      : !review
        ? { who: "you", action: "assign a teammate to review the concept internally." }
        : !review.current
          ? { who: "you", action: "request a fresh review of the changed Concept package." }
        : review.status === "PENDING"
          ? { who: "the assigned reviewer", action: "to complete the internal review." }
          : review.status === "CHANGES_REQUESTED"
            ? { who: "you", action: "address the internal reviewer's requested changes." }
            : !reviewApproved
              ? { who: "you", action: "complete the internal review." }
              : !hasContacts
                ? { who: "you", action: "add a client contact before requesting approval." }
                : latestConceptApproval?.status === "SENT"
                  ? { who: "the client", action: "to review and respond." }
                  : { who: "you", action: "request client approval." };

  return (
    <div>
      {waitingOn ? (
        <div className="mb-6 flex items-center gap-2.5 rounded-lg border border-warning bg-warn-tint px-4.5 py-3.5">
          <span className="size-2 shrink-0 rounded-full bg-warn" />
          <p className="m-0 text-sm text-warn">
            <strong className="font-semibold">Waiting on {waitingOn.who}</strong>{" "}
            — {waitingOn.action}
          </p>
        </div>
      ) : null}

      <ConceptBudgetEstimate eventId={eventId} state={budgetState} stepNumber={1} />
      <InternalReviewStep eventId={eventId} state={reviewState} stepNumber={2} />
      <ClientApprovalGate
        eventId={eventId}
        requestTitle="Approve the event concept"
        reviewApproved={reviewApproved}
        state={clientState}
        stepNumber={3}
        subjectType="EVENT_PLAN"
      />
    </div>
  );
}
