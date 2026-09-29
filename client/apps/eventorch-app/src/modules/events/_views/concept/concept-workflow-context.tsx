"use client";


import { PageContainer } from "@eventorch/ui/components/page-container";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { useParams } from "next/navigation";
import {
  useBriefUnderstanding,
  useBriefVersions,
  useCoordinationCommercialWorkspace,
  usePlanningDashboardSnapshotByEvent,
  usePlanningIssues,
  useBigIdea,
} from "../../hooks/use-corporate-plan";
import { useApprovals } from "../../hooks/use-approvals";
import { useConceptReview } from "../../hooks/use-concept-review";
import { buildConceptWorkflowModel, type ConceptWorkflowStepId } from "./concept-workflow-model";
import { countUnsettledBriefQuestions } from "../../lib/brief-questions";

interface ConceptWorkflowContextProperties {
  readonly currentStep: ConceptWorkflowStepId;
}

/**
 * Keeps a focused Concept page connected to the shared workflow.
 *
 * The detail page remains the home of its form or review panel. This compact
 * context bar gives the planner a visible route back to the whole Concept,
 * shows where they are, and exposes the next action without duplicating the
 * page's domain controls.
 */
export function ConceptWorkflowContext({
  currentStep,
}: ConceptWorkflowContextProperties) {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId = typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshot = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshot.data?.overview.planId;
  const briefVersions = useBriefVersions(eventId);
  const understanding = useBriefUnderstanding(planId);
  const bigIdea = useBigIdea(planId);
  const issues = usePlanningIssues(eventId);
  const commercial = useCoordinationCommercialWorkspace(eventId);
  const review = useConceptReview(eventId);
  const approvals = useApprovals(eventId);

  if (!eventId) return null;

  const latestApproval = (approvals.data ?? []).find(
    (approval) => approval.subjectType === "EVENT_PLAN",
  );
  const openQuestionCount = countUnsettledBriefQuestions(issues.data ?? []);
  const model = buildConceptWorkflowModel({
    eventId,
    hasBrief: (briefVersions.data ?? []).length > 0,
    understandingStatus: understanding.data?.status ?? null,
    openQuestionCount,
    directionComplete: bigIdea.data?.status === "APPROVED",
    guardrailConfirmed: commercial.data?.guardrail?.status === "CONFIRMED",
    review: review.data
      ? { status: review.data.status, current: review.data.current }
      : null,
    clientApprovalStatus: latestApproval?.status ?? null,
  });
  const currentIndex = model.steps.findIndex((step) => step.id === currentStep);

  return (
    <PageContainer as="section" className="pt-5">
      <div className="rounded-lg bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 text-sm font-semibold">
            <a className="font-semibold text-primary hover:underline" href={`/events/${eventId}/concept`}>
              Concept
            </a>
            <span className="text-foreground-muted">/</span>
            <span className="truncate font-semibold text-foreground-muted">{model.steps[currentIndex]?.label ?? "Workspace"}</span>
          </div>
          <MainButton href={model.nextAction.href} size="sm" variant="outline">
            {model.nextAction.stepId === currentStep ? "Continue here" : "Next action"}
          </MainButton>
        </div>
        <nav aria-label="Concept progress" className="mt-3 flex gap-1 overflow-x-auto pb-1">
          {model.steps.map((step, index) => (
            <a
              aria-current={step.id === currentStep ? "step" : undefined}
              className={cn("whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold", step.id === currentStep
                  ? "bg-primary text-surface"
                  : step.status === "complete"
                    ? "bg-primary-subtle text-primary"
                    : "text-foreground-muted hover:bg-surface hover:text-foreground-muted")}
              href={step.href}
              key={step.id}
            >
              {index + 1}. {step.label}
            </a>
          ))}
        </nav>
      </div>
      {latestApproval?.status === "SENT" ? (
        <InlineNotice
          className="mt-3"
          icon={<Icon name="Clock" size={15} />}
          title="The Concept is with the client"
          tone="info"
        >
          Withdraw the client request in Concept Approval before changing the
          package.
          <a
            className="ml-1 font-medium text-primary underline underline-offset-2"
            href={`/events/${eventId}/concept/approval`}
          >
            Open Concept Approval
          </a>
        </InlineNotice>
      ) : null}
    </PageContainer>
  );
}
