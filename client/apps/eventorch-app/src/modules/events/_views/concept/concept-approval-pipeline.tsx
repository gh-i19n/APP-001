"use client";

import { useCoordinationCommercialWorkspace } from "../../hooks/use-corporate-plan";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { useConceptReview } from "../../hooks/use-concept-review";
import { useApprovals } from "../../hooks/use-approvals";
import { useEventClientContacts } from "../../services/event-client-contact.service";
import { ClientApprovalGate } from "../lifecycle/client-approval-gate";
import type { ApprovalStepState } from "./approval-pipeline-step";
import { InternalReviewStep } from "./internal-review-step";

interface ConceptApprovalPipelineProps {
  readonly eventId: string;
}

/**
 * Orchestrates the actual Concept Approval checkpoints — internal review and
 * client approval. Commercial authority is defined in its own Concept page
 * before this gate begins. Also computes the "Waiting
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
          {!guardrailConfirmed ? (
            <MainButton href={`/events/${eventId}/concept/commercial`} size="sm" variant="outline">
              Set commercial boundary
            </MainButton>
          ) : null}
        </div>
      ) : null}

      <InternalReviewStep
        eventId={eventId}
        state={reviewState}
        stepNumber={1}
      />
      <ClientApprovalGate
        eventId={eventId}
        requestTitle="Approve the event concept"
        reviewApproved={reviewApproved}
        state={clientState}
        stepNumber={2}
        subjectType="EVENT_PLAN"
      />
    </div>
  );
}
