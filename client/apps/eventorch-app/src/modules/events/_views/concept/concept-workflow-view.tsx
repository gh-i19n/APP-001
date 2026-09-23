"use client";

import { PageHeader } from "@eventorch/ui/components/page-header";
import { Progress } from "@eventorch/ui/components/progress";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  useBigIdea,
  useBriefUnderstanding,
  useBriefVersions,
  useCoordinationCommercialWorkspace,
  usePlanningDashboardSnapshotByEvent,
  usePlanningIssues,
} from "../../hooks/use-corporate-plan";
import { useApprovals } from "../../hooks/use-approvals";
import { useConceptReview } from "../../hooks/use-concept-review";
import { DesignShell } from "../dashboards/shared/design-shell";
import {
  buildConceptWorkflowModel,
  type ConceptWorkflowStep,
} from "./concept-workflow-model";

/**
 * Gives the planner one Concept home that reads like an approval dossier:
 * the decision in focus, the evidence path, and the governance state needed
 * before Coordination can begin.
 */
export function ConceptWorkflowView() {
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

  const openQuestionCount = (issues.data ?? []).filter(
    (issue) => !["RESOLVED", "DISMISSED", "CLOSED"].includes(issue.status),
  ).length;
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
  const currentStepIndex = Math.max(
    model.steps.findIndex((step) => step.id === model.nextAction.stepId),
    0,
  );
  const actionLabel =
    model.completedCount === model.steps.length
      ? "Open Coordination"
      : model.nextAction.waiting
        ? "View checkpoint"
        : "Continue Concept";

  return (
    <DesignShell active="concept">
      <div className={cn("mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-10")}>
        {/* Same header as the /events landing: the serif display title via the
            shared PageHeader (`display`), with the readiness meter as its
            right-aligned actions slot instead of a bespoke two-column header. */}
        <PageHeader
          eyebrow=""
          title="Event Concept Overview"
          description="Align the client brief, event idea, commercial boundary, and approvals before the team commits to delivery."
          actions={
            <div className={cn("w-full max-w-xs pb-1")}>
              <div className={cn("mb-2 flex items-baseline justify-between gap-4")}>
                <span className={cn("text-xs font-medium text-foreground-muted")}>
                  Concept readiness
                </span>
                <span className={cn("text-sm font-medium tabular-nums text-foreground")}>
                  {model.completedCount}/{model.steps.length}
                </span>
              </div>
              <Progress
                aria-label={`${completion}% of Concept checkpoints complete`}
                className={cn("h-1.5 bg-surface-subtle")}
                indicatorClassName={cn("bg-primary")}
                value={completion}
              />
            </div>
          }
        />

        <section className={cn("mt-10 overflow-hidden rounded-xl bg-primary-subtle border border-border")}>
          <div className={cn("grid lg:grid-cols-3 p-2")}>
            <div className={cn("p-6 sm:p-8 lg:col-span-2")}>
              <p className={cn("text-xs font-semibold capitalize tracking-widest text-primary")}>
                {model.nextAction.eyebrow}
              </p>
              <h2 className={cn("mt-3 max-w-2xl text-2xl font-semibold tracking-tight text-foreground")}>
                {model.nextAction.title}
              </h2>
              <p className={cn("mt-1 max-w-2xl text-sm leading-relaxed text-foreground-muted")}>
                {model.nextAction.detail}
              </p>
              <MainButton
                className={cn("mt-6")}
                href={model.nextAction.href}
                size="sm"
              >
                {actionLabel}
              </MainButton>
            </div>

            <div className={cn("m-3 mt-0 rounded-xl bg-surface/75 p-5 lg:m-3 lg:ml-0")}>
              <p className={cn("text-xs font-medium text-foreground-muted")}>
                Current checkpoint
              </p>
              <p className={cn("mt-2 text-3xl font-semibold font-mono tabular-nums tracking-tight text-foreground")}>
                {String(currentStepIndex + 1).padStart(2, "0")}
              </p>
              <p className={cn("mt-1 text-sm font-medium text-foreground")}>
                {model.steps[currentStepIndex]?.label}
              </p>
              <p className={cn("mt-3 text-xs leading-relaxed text-foreground-muted")}>
                The first unfinished checkpoint determines what needs attention
                next.
              </p>
            </div>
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
              <h2 id="concept-path-heading" className={cn("mt-2 text-xl font-semibold tracking-tight text-foreground")}>
                From source material to client sign-off
              </h2>
              <p className={cn("mt-1 text-sm text-foreground-muted")}>
                Work through each checkpoint in order. The highlighted card is the next decision.
              </p>
            </div>

            {/* Each checkpoint is a self-contained navigable card. The grid
                keeps the path scannable without making the page unnecessarily
                tall, while the active card remains visually dominant. */}
            <div className={cn("grid gap-3 sm:grid-cols-2 xl:grid-cols-3")}>
              {model.steps.map((step) => (
                <ConceptCheckpoint
                  key={step.id}
                  step={step}
                />
              ))}
            </div>
          </section>

        </div>
      </div>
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
function ConceptCheckpoint({
  step,
}: {
  readonly step: ConceptWorkflowStep;
}) {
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
        <span className={cn("mt-1 block text-xs leading-relaxed text-foreground-muted")}>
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
