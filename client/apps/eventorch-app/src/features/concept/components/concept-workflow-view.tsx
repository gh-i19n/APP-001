"use client";

import { useApprovals } from "@/features/approvals/hooks/use-approvals";
import { useConceptReview } from "@/features/concept/hooks/use-concept-review";
import {
  useBigIdea,
  useBriefUnderstanding,
  useBriefVersions,
  usePlanningIssues,
} from "@/features/concept/hooks/use-planning";
import { countUnsettledBriefQuestions } from "@/features/concept/utilities/brief-questions";
import {
  buildConceptWorkflowModel,
  type ConceptWorkflowStep,
  type ConceptWorkflowStepId,
} from "@/features/concept/utilities/concept-workflow-model";
import { useCoordinationCommercialWorkspace } from "@/features/delivery-packages/hooks/use-planning";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import { usePlanningDashboardSnapshotByEvent } from "@/features/event-workspace/hooks/use-planning";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { cn } from "@eventorch/ui/lib/utils";
import { Progress } from "@eventorch/ui/primitives/progress";
import Link from "next/link";
import { useParams } from "next/navigation";

const stepActionLabels: Record<ConceptWorkflowStepId, string> = {
  brief: "Add brief",
  understanding: "Review understanding",
  questions: "Review questions",
  direction: "Review event idea",
  "commercial-boundary": "Review budget",
  "internal-review": "Open review",
  "client-approval": "Open approval",
};

/** Shows the ordered Concept steps and the one action that needs attention. */
export function ConceptWorkflowView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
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

  const progressUnavailable =
    snapshot.isError ||
    briefVersions.isError ||
    issues.isError ||
    commercial.isError ||
    review.isError ||
    approvals.isError ||
    (Boolean(planId) && (understanding.isError || bigIdea.isError));
  const progressLoading =
    snapshot.isPending ||
    briefVersions.isPending ||
    issues.isPending ||
    commercial.isPending ||
    review.isPending ||
    approvals.isPending ||
    (Boolean(planId) && (understanding.isPending || bigIdea.isPending));

  if (progressUnavailable || progressLoading) {
    return (
      <DesignShell active="concept">
        <PageContainer className="py-12">
          <EmptyState
            icon={
              <Icon
                name={progressUnavailable ? "Warning2" : "TaskSquare"}
                size={20}
              />
            }
            title={
              progressUnavailable
                ? "We couldn’t load Concept steps"
                : "Loading Concept steps"
            }
            description={
              progressUnavailable
                ? "Try again to see what’s complete and what needs attention."
                : "We’re checking the latest work on this event."
            }
            actions={
              progressUnavailable ? (
                <ActionButton
                  onClick={() => {
                    void snapshot.refetch();
                    void briefVersions.refetch();
                    void issues.refetch();
                    void commercial.refetch();
                    void review.refetch();
                    void approvals.refetch();
                    if (planId) {
                      void understanding.refetch();
                      void bigIdea.refetch();
                    }
                  }}
                  size="sm"
                  type="button"
                >
                  Try again
                </ActionButton>
              ) : null
            }
          />
        </PageContainer>
      </DesignShell>
    );
  }

  const openQuestionCount = countUnsettledBriefQuestions(issues.data ?? []);
  const latestApproval = (approvals.data ?? []).find(
    (approval) => approval.subjectType === "EVENT_PLAN",
  );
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
  const completion = Math.round(
    (model.completedCount / model.steps.length) * 100,
  );
  const actionLabel =
    model.completedCount === model.steps.length
      ? "Open Coordination"
      : model.nextAction.waiting
        ? "View status"
        : stepActionLabels[model.nextAction.stepId];

  return (
    <DesignShell active="concept">
      <PageContainer>
        <PageHeader
          eyebrow=""
          title="Concept steps"
          description="Work through the brief, event idea, budget and approvals."
          actions={
            <div className={cn("w-full max-w-xs pb-1")}>
              <div
                className={cn("mb-2 flex items-baseline justify-between gap-4")}
              >
                <span
                  className={cn("text-xs font-medium text-foreground-muted")}
                >
                  Steps complete
                </span>
                <span
                  className={cn(
                    "text-sm font-medium tabular-nums text-foreground",
                  )}
                >
                  {model.completedCount} of {model.steps.length}
                </span>
              </div>
              <Progress
                aria-label={`${model.completedCount} of ${model.steps.length} Concept steps complete`}
                className={cn("h-1.5 bg-surface-subtle")}
                indicatorClassName={cn("bg-primary")}
                value={completion}
              />
            </div>
          }
        />

        <section
          className={cn(
            "mt-10 rounded-xl bg-primary-subtle border border-border p-6 sm:p-8",
          )}
        >
          <div className={cn("max-w-3xl")}>
            <p
              className={cn(
                "text-xs font-semibold capitalize tracking-widest text-primary",
              )}
            >
              {model.nextAction.eyebrow}
            </p>
            <h2
              className={cn(
                "mt-3 max-w-2xl text-2xl font-semibold tracking-tight text-foreground",
              )}
            >
              {model.nextAction.title}
            </h2>
            <p
              className={cn(
                "mt-1 max-w-2xl text-sm leading-relaxed text-foreground-muted",
              )}
            >
              {model.nextAction.detail}
            </p>
            <ActionButton
              type="button"
              className={cn("mt-6")}
              href={model.nextAction.href}
              size="sm"
            >
              {actionLabel}
            </ActionButton>
          </div>
        </section>

        <div className={cn("mt-12")}>
          {/*
            The approval path uses a quiet heading and a responsive card grid,
            so each checkpoint is easy to scan and the current decision can
            stand out without creating a long sequence of rows.
          */}
          <section
            aria-labelledby="concept-path-heading"
            className={cn("min-w-0")}
          >
            <div className={cn("mb-5")}>
              <h2
                id="concept-path-heading"
                className={cn(
                  "mt-2 text-xl font-semibold tracking-tight text-foreground",
                )}
              >
                From brief to approval
              </h2>
              <p className={cn("mt-1 text-sm text-foreground-muted")}>
                Pick up at the highlighted step, or revisit completed work.
              </p>
            </div>

            {/* Each checkpoint is a self-contained navigable card. The grid
                keeps the path scannable without making the page unnecessarily
                tall, while the active card remains visually dominant. */}
            <div className={cn("grid gap-3 sm:grid-cols-2 xl:grid-cols-3")}>
              {model.steps.map((step) => (
                <ConceptCheckpoint key={step.id} step={step} />
              ))}
            </div>
          </section>
        </div>
      </PageContainer>
    </DesignShell>
  );
}

/**
 * Renders one checkpoint as a navigable white cell floating on the tinted tray.
 *
 * Every checkpoint is a link, so every row reads as clickable — a white
 * bg-surface cell with a real hover (border + lift). The four statuses each get
 * a distinct treatment so the planner can tell at a glance what's done, what's
 * next, and what's still ahead:
 *
 * - `current` (the next action): the emphasised cell — a primary left accent,
 *   primary border and a primary-coloured "Continue". This is the one row meant
 *   to pull the eye.
 * - `waiting`: like current but the action is "View status" (blocked on an
 *   external response rather than the planner).
 * - `complete`: a quiet full-strength cell with a green check and "Review".
 * - `upcoming`: dimmed, "Preview" — reachable but clearly not yet in play.
 */
function ConceptCheckpoint({ step }: { readonly step: ConceptWorkflowStep }) {
  const isComplete = step.status === "complete";
  const isCurrent = step.status === "current";
  const isWaiting = step.status === "waiting";
  const isUpcoming = step.status === "upcoming";
  // The next action (current) and the blocked-but-active (waiting) rows share
  // the emphasised look; they differ only in the action verb.
  const isActive = isCurrent || isWaiting;
  const action = isComplete
    ? "Review"
    : isWaiting
      ? "View status"
      : isCurrent
        ? "Continue"
        : "Preview";

  return (
    <Link
      className={cn(
        // The base card: white, bordered, rounded, with a hover lift so it is
        // unmistakably a link. A left accent bar is reserved for the active card.
        "group relative flex min-h-32 items-start gap-3 overflow-hidden rounded-lg border bg-surface px-4 py-4 no-underline transition-all sm:flex-col sm:justify-between",
        isActive
          ? "border-primary/40 ring-1 ring-primary/15"
          : "border-border hover:border-border-strong",
        isUpcoming && "opacity-70 hover:opacity-100",
      )}
      href={step.href}
    >
      <span className={cn("min-w-0 flex-1")}>
        <span className={cn("flex flex-wrap items-baseline gap-x-3 gap-y-1")}>
          <span className={cn("text-sm font-medium text-foreground")}>
            {step.label}
          </span>
          {/* Completed checkpoints get a quiet success check; active and
              upcoming steps carry no status marker. */}
          {isComplete ? (
            <Icon
              aria-label="Complete"
              className={cn("text-success")}
              name="TickCircle"
              size={15}
            />
          ) : null}
        </span>
        <span
          className={cn(
            "mt-1 block text-xs leading-relaxed text-foreground-muted",
          )}
        >
          {step.description}
        </span>
      </span>

      {/* The action label carries the clickability at rest: primary and bold on
          the active row, quiet-but-present elsewhere, brightening on hover. */}
      <span
        className={cn(
          "mt-3 flex shrink-0 items-center gap-1.5 text-xs font-medium transition-colors sm:ml-0 sm:mt-3",
          isActive
            ? "text-primary"
            : "text-foreground-muted group-hover:text-primary",
        )}
      >
        {action}
        <Icon name="ArrowRight" size={14} />
      </span>
    </Link>
  );
}
