import type {
  ApprovalStatus,
  ConceptReviewStatus,
} from "@eventorch/api/contracts/approval";
import type { BriefUnderstandingStatus } from "@eventorch/api/contracts/corporate-planning";

export type ConceptWorkflowStepId =
  | "brief"
  | "understanding"
  | "questions"
  | "direction"
  | "commercial-boundary"
  | "internal-review"
  | "client-approval";

export type ConceptWorkflowStepStatus =
  | "complete"
  | "current"
  | "waiting"
  | "upcoming";

export interface ConceptWorkflowStep {
  readonly id: ConceptWorkflowStepId;
  readonly label: string;
  readonly description: string;
  readonly href: string;
  readonly status: ConceptWorkflowStepStatus;
}

export interface ConceptWorkflowInput {
  readonly eventId: string;
  readonly hasBrief: boolean;
  readonly understandingStatus: BriefUnderstandingStatus | null;
  readonly openQuestionCount: number;
  readonly directionComplete: boolean;
  readonly guardrailConfirmed: boolean;
  readonly review: {
    readonly status: ConceptReviewStatus;
    readonly current: boolean;
  } | null;
  readonly clientApprovalStatus: ApprovalStatus | null;
}

export interface ConceptNextAction {
  readonly stepId: ConceptWorkflowStepId;
  readonly eyebrow: string;
  readonly title: string;
  readonly detail: string;
  readonly href: string;
  readonly waiting: boolean;
}

export interface ConceptWorkflowModel {
  readonly steps: readonly ConceptWorkflowStep[];
  readonly nextAction: ConceptNextAction;
  readonly completedCount: number;
  readonly blockerCount: number;
}

/**
 * Builds the Concept journey from persisted lifecycle facts.
 *
 * This is the single ordering rule used by the Concept home. Detail pages may
 * still own their forms, but they must not invent a competing definition of
 * what the planner should do next.
 */
export function buildConceptWorkflowModel(
  input: ConceptWorkflowInput,
): ConceptWorkflowModel {
  const base = `/events/${input.eventId}/concept`;
  const steps: ConceptWorkflowStep[] = [
    {
      id: "brief",
      label: "Brief",
      description: "Capture the client source material.",
      href: `${base}/brief`,
      status: input.hasBrief ? "complete" : "current",
    },
    {
      id: "understanding",
      label: "Understanding",
      description: "Confirm the facts extracted from the brief.",
      href: `${base}/brief#brief-understanding`,
      status: !input.hasBrief
        ? "upcoming"
        : input.understandingStatus === "CONFIRMED"
          ? "complete"
          : "current",
    },
    {
      id: "questions",
      label: "Brief contradictions",
      description:
        "Resolve differences between the uploaded brief and the current understanding.",
      href: `${base}/open-questions`,
      status:
        !input.hasBrief || input.understandingStatus !== "CONFIRMED"
          ? "upcoming"
          : input.openQuestionCount === 0
            ? "complete"
            : "current",
    },
    {
      id: "direction",
      label: "Direction",
      description: "Confirm the Big Idea and objectives.",
      href: `${base}/big-idea`,
      status: input.directionComplete ? "complete" : "current",
    },
    {
      id: "commercial-boundary",
      label: "Commercial boundary",
      description: "Confirm the client-approved spending ceiling.",
      href: `${base}/commercial`,
      status: input.guardrailConfirmed ? "complete" : "current",
    },
    {
      id: "internal-review",
      label: "Internal review",
      description: "Have an assigned reviewer approve the Concept.",
      href: `${base}/approval`,
      status:
        input.review?.status === "APPROVED" && input.review.current
          ? "complete"
          : input.guardrailConfirmed
            ? input.review?.status === "PENDING"
              ? "waiting"
              : "current"
            : "upcoming",
    },
    {
      id: "client-approval",
      label: "Client approval",
      description: "Send the approved Concept to the client.",
      href: `${base}/approval`,
      status:
        input.clientApprovalStatus === "APPROVED"
          ? "complete"
          : input.review?.status === "APPROVED" && input.review.current
            ? input.clientApprovalStatus === "SENT"
              ? "waiting"
              : "current"
            : "upcoming",
    },
  ];

  const sequentialSteps = makeStepStatusesSequential(steps);
  const nextAction = resolveNextAction(input, base);
  return {
    steps: sequentialSteps,
    nextAction,
    completedCount: sequentialSteps.filter((step) => step.status === "complete")
      .length,
    blockerCount: [
      !input.hasBrief,
      input.hasBrief && input.understandingStatus !== "CONFIRMED",
      input.openQuestionCount > 0,
    ].filter(Boolean).length,
  };
}

/**
 * Ensures the progress rail has one current checkpoint instead of presenting
 * every unmet future requirement as actionable at the same time.
 */
function makeStepStatusesSequential(
  steps: readonly ConceptWorkflowStep[],
): ConceptWorkflowStep[] {
  let firstUnfinishedSeen = false;
  return steps.map((step) => {
    if (step.status === "complete") return step;
    if (firstUnfinishedSeen) return { ...step, status: "upcoming" };
    firstUnfinishedSeen = true;
    return step;
  });
}

/** Chooses the first actionable or waiting checkpoint in Concept order. */
function resolveNextAction(
  input: ConceptWorkflowInput,
  base: string,
): ConceptNextAction {
  if (!input.hasBrief) {
    return {
      stepId: "brief",
      eyebrow: "Start Concept",
      title: "Add the event brief",
      detail: "Give Eventorch the client source material to work from.",
      href: `${base}/brief`,
      waiting: false,
    };
  }
  if (input.understandingStatus !== "CONFIRMED") {
    return {
      stepId: "understanding",
      eyebrow: "Needs your attention",
      title: "Review the Brief Understanding",
      detail: "Confirm the interpreted facts before shaping the direction.",
      href: `${base}/brief#brief-understanding`,
      waiting: false,
    };
  }
  if (input.openQuestionCount > 0) {
    return {
      stepId: "questions",
      eyebrow: "Needs your attention",
      title: `Resolve ${input.openQuestionCount} brief contradiction${input.openQuestionCount === 1 ? "" : "s"}`,
      detail:
        "Resolve the important differences before the Concept is reviewed.",
      href: `${base}/open-questions`,
      waiting: false,
    };
  }
  if (!input.directionComplete) {
    return {
      stepId: "direction",
      eyebrow: "Next step",
      title: "Confirm the Big Idea",
      detail: "Turn the confirmed brief into a reviewable event direction.",
      href: `${base}/big-idea`,
      waiting: false,
    };
  }
  if (!input.guardrailConfirmed) {
    return {
      stepId: "commercial-boundary",
      eyebrow: "Next step",
      title: "Set the commercial boundary",
      detail: "Confirm the ceiling that Coordination will plan against.",
      href: `${base}/commercial`,
      waiting: false,
    };
  }
  if (!input.review || !input.review.current) {
    return {
      stepId: "internal-review",
      eyebrow: "Next step",
      title: "Request team review",
      detail:
        "Choose a teammate to review the Concept before it goes to the client.",
      href: `${base}/approval`,
      waiting: false,
    };
  }
  if (input.review.status === "PENDING") {
    return {
      stepId: "internal-review",
      eyebrow: "Waiting on someone else",
      title: "A teammate is reviewing the Concept",
      detail: "The assigned reviewer needs to approve the current Concept.",
      href: `${base}/approval`,
      waiting: true,
    };
  }
  if (input.review.status === "CHANGES_REQUESTED") {
    return {
      stepId: "internal-review",
      eyebrow: "Needs your attention",
      title: "Address the requested changes",
      detail: "Update the Concept, then ask a teammate to review it again.",
      href: `${base}/approval`,
      waiting: false,
    };
  }
  if (input.clientApprovalStatus === "SENT") {
    return {
      stepId: "client-approval",
      eyebrow: "Waiting on someone else",
      title: "Client approval is pending",
      detail: "The client has the Concept and needs to respond.",
      href: `${base}/approval`,
      waiting: true,
    };
  }
  if (input.clientApprovalStatus !== "APPROVED") {
    return {
      stepId: "client-approval",
      eyebrow: "Next step",
      title: "Request client approval",
      detail:
        "Send the reviewed Concept and commercial boundary to the client.",
      href: `${base}/approval`,
      waiting: false,
    };
  }
  return {
    stepId: "client-approval",
    eyebrow: "Concept complete",
    title: "Move into Coordination",
    detail:
      "The Concept is approved. Coordination can now establish executable packages.",
    href: `/events/${input.eventId}/coordination/master-plan`,
    waiting: false,
  };
}
