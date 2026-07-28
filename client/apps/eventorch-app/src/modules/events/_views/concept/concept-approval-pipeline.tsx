"use client";

import { useCoordinationCommercialWorkspace } from "../../hooks/use-corporate-plan";
import { useConceptReview } from "../../hooks/use-concept-review";
import { useApprovals } from "../../hooks/use-approvals";
import { useEventClientContacts } from "../../services/event-client-contact.service";
import { ClientApprovalGate } from "../lifecycle/client-approval-gate";
import type { ApprovalStepState } from "./approval-pipeline-step";
import { ConceptCommercialGuardrail } from "./concept-commercial-guardrail";
import { InternalReviewStep } from "./internal-review-step";

interface ConceptApprovalPipelineProps {
  readonly eventId: string;
}

/**
 * Orchestrates the three Concept Approval checkpoints — commercial guardrail,
 * Internal review, Client approval — as one consistent, ordered pipeline
 * instead of three separately-styled sections. Also computes the "Waiting
 * on" banner from real checkpoint state instead of a hardcoded owner: every
 * condition it needs is already fetched by the step components' own hooks,
 * so this is a frontend-only read, no backend change.
 */
export function ConceptApprovalPipeline({
  eventId,
}: ConceptApprovalPipelineProps) {
  const commercialWorkspace = useCoordinationCommercialWorkspace(eventId);
  const reviewQuery = useConceptReview(eventId);
  const approvalsQuery = useApprovals(eventId);
  const contactsQuery = useEventClientContacts(eventId);

  const guardrailConfirmed =
    commercialWorkspace.data?.guardrail?.status === "CONFIRMED";
  const review = reviewQuery.data ?? null;
  const reviewApproved = review?.status === "APPROVED" && review.current;
  const conceptApprovals = (approvalsQuery.data ?? []).filter(
    (approval) => approval.subjectType === "EVENT_PLAN",
  );
  const latestConceptApproval = conceptApprovals[0] ?? null;
  const clientApproved = latestConceptApproval?.status === "APPROVED";
  const hasContacts = (contactsQuery.data ?? []).length > 0;

  const guardrailState: ApprovalStepState = guardrailConfirmed
    ? "done"
    : "active";
  const reviewState: ApprovalStepState = reviewApproved
    ? "done"
    : guardrailConfirmed
      ? "active"
      : "todo";
  const clientState: ApprovalStepState = clientApproved
    ? "done"
    : guardrailConfirmed && reviewApproved
      ? "active"
      : "todo";

  // One ordered list of (condition, who it's waiting on, what happens next)
  // — the first unmet condition is the real current blocker, so the banner
  // can never drift out of sync with which step is actually active.
  const waitingOn = clientApproved
    ? null
    : !guardrailConfirmed
      ? { who: "you", action: "confirm the client commercial guardrail." }
      : !review
        ? {
            who: "you",
            action: "assign a teammate to review the concept internally.",
          }
        : !review.current
          ? {
              who: "you",
              action: "request a fresh review of the changed Concept package.",
            }
          : review.status === "PENDING"
            ? {
                who: "the assigned reviewer",
                action: "to complete the internal review.",
              }
            : review.status === "CHANGES_REQUESTED"
              ? {
                  who: "you",
                  action: "address the internal reviewer's requested changes.",
                }
              : !reviewApproved
                ? { who: "you", action: "complete the internal review." }
                : !hasContacts
                  ? {
                      who: "you",
                      action:
                        "add a client contact before requesting approval.",
                    }
                  : latestConceptApproval?.status === "SENT"
                    ? { who: "the client", action: "to review and respond." }
                    : { who: "you", action: "request client approval." };

  return (
    <div>
      {waitingOn ? (
        <div className="mb-6 flex items-center gap-2 rounded-lg border border-warning bg-warn-tint px-4 py-3">
          <span className="size-2 shrink-0 rounded-full bg-warn" />
          <p className="m-0 text-sm text-warn">
            <strong className="font-semibold">
              Waiting on {waitingOn.who}
            </strong>{" "}
            — {waitingOn.action}
          </p>
        </div>
      ) : null}

      <ConceptCommercialGuardrail
        eventId={eventId}
        state={guardrailState}
        stepNumber={1}
      />
      <InternalReviewStep
        eventId={eventId}
        state={reviewState}
        stepNumber={2}
      />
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
