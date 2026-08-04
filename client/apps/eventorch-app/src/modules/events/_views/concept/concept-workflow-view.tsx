"use client";

import { InlineNotice } from "@eventorch/ui/components/inline-notice";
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

const stepStatusLabel = {
  complete: "Complete",
  current: "In focus",
  waiting: "Waiting",
  upcoming: "Upcoming",
} as const;

const reviewStatusLabel = {
  PENDING: "In review",
  APPROVED: "Approved",
  CHANGES_REQUESTED: "Changes requested",
  WITHDRAWN: "Withdrawn",
  SUPERSEDED: "Superseded",
} as const;

const approvalStatusLabel = {
  DRAFT: "Draft",
  SENT: "With client",
  APPROVED: "Approved",
  CHANGES_REQUESTED: "Changes requested",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
  EXPIRED: "Expired",
} as const;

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
      <div className={cn("mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-6 lg:px-10")}>
        <header className={cn("flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between")}>
          <div className={cn("max-w-3xl")}>
            <p className={cn("text-xs font-semibold uppercase tracking-widest text-primary")}>
              Concept · Stage 1
            </p>
            <h1 className={cn("mt-3 max-w-2xl font-serif text-4xl font-semibold leading-tight text-foreground sm:text-5xl")}>
              Event Concept Overview
            </h1>
            <p className={cn("mt-4 max-w-2xl text-base leading-relaxed text-foreground-muted")}>
              Align the client brief, event idea, commercial boundary, and
              approvals before the team commits to delivery.
            </p>
          </div>

          <div className={cn("w-full max-w-xs pb-1")}>
            <div className={cn("mb-2 flex items-baseline justify-between gap-4")}>
              <span className={cn("text-xs font-semibold text-foreground-muted")}>
                Concept readiness
              </span>
              <span className={cn("text-sm font-semibold text-foreground")}>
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
        </header>

        <section className={cn("mt-10 overflow-hidden rounded-2xl bg-primary-subtle shadow-xs")}>
          <div className={cn("grid lg:grid-cols-3 p-4")}>
            <div className={cn("p-6 sm:p-8 lg:col-span-2")}>
              <p className={cn("text-xs font-semibold uppercase tracking-widest text-primary")}>
                {model.nextAction.eyebrow}
              </p>
              <h2 className={cn("mt-3 max-w-2xl text-2xl font-semibold tracking-tight text-foreground")}>
                {model.nextAction.title}
              </h2>
              <p className={cn("mt-3 max-w-2xl text-sm leading-relaxed text-foreground-muted")}>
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
              <p className={cn("text-xs font-semibold text-foreground-muted")}>
                Current checkpoint
              </p>
              <p className={cn("mt-2 text-3xl font-semibold tracking-tight text-foreground")}>
                {String(currentStepIndex + 1).padStart(2, "0")}
              </p>
              <p className={cn("mt-1 text-sm font-semibold text-foreground")}>
                {model.steps[currentStepIndex]?.label}
              </p>
              <p className={cn("mt-3 text-xs leading-relaxed text-foreground-muted")}>
                The first unfinished checkpoint determines what needs attention
                next.
              </p>
            </div>
          </div>
        </section>

        <div className={cn("mt-12 grid gap-12 lg:grid-cols-3")}>
          <section aria-labelledby="concept-path-heading" className={cn("lg:col-span-2")}>
            <div>
              <p className={cn("text-xs font-semibold uppercase tracking-widest text-foreground-muted")}>
                Approval path
              </p>
              <h2 id="concept-path-heading" className={cn("mt-2 text-xl font-semibold text-foreground")}>
                From source material to client sign-off
              </h2>
            </div>

            <div className={cn("mt-6 space-y-1")}>
              {model.steps.map((step, index) => (
                <ConceptCheckpoint
                  index={index}
                  key={step.id}
                  step={step}
                />
              ))}
            </div>
          </section>

          <aside className={cn("space-y-7")} aria-label="Concept handover status">
            <section className={cn("rounded-2xl bg-surface-subtle p-5 shadow-xs")}>
              <div className={cn("flex items-start gap-3")}>
                <Icon className={cn("mt-0.5 text-primary")} name="Shield" size={18} />
                <div>
                  <p className={cn("text-sm font-semibold text-foreground")}>
                    Coordination handover
                  </p>
                  <p className={cn("mt-1 text-xs leading-relaxed text-foreground-muted")}>
                    Opens when all seven Concept decisions are complete.
                  </p>
                </div>
              </div>

              <dl className={cn("mt-6 space-y-5")}>
                <StatusFact
                  label="Internal review"
                  value={
                    review.data?.current
                      ? reviewStatusLabel[review.data.status]
                      : "Not requested"
                  }
                />
                <StatusFact
                  label="Client approval"
                  value={latestApproval ? approvalStatusLabel[latestApproval.status] : "Not requested"}
                />
                <StatusFact
                  label="Open questions"
                  value={String(openQuestionCount)}
                />
              </dl>
            </section>

            {model.blockerCount > 0 ? (
              <InlineNotice
                icon={<Icon name="AlertCircle" size={15} />}
                title={`${model.blockerCount} planning blocker${model.blockerCount === 1 ? "" : "s"}`}
                tone="warn"
              >
                Resolve the earliest blocker in the approval path before
                moving the Concept forward.
              </InlineNotice>
            ) : (
              <InlineNotice
                icon={<Icon name="CheckCircle2" size={15} />}
                title="Planning evidence is aligned"
                tone="ok"
              >
                Continue through governance to complete the handover.
              </InlineNotice>
            )}
          </aside>
        </div>
      </div>
    </DesignShell>
  );
}

/**
 * Renders one checkpoint as a calm, full-width decision row. The row remains
 * navigable for evidence review without pretending every checkpoint is a
 * separate dashboard card.
 */
function ConceptCheckpoint({
  index,
  step,
}: {
  readonly index: number;
  readonly step: ConceptWorkflowStep;
}) {
  const isComplete = step.status === "complete";
  const isCurrent = step.status === "current" || step.status === "waiting";
  const action = isComplete
    ? "Review"
    : step.status === "waiting"
      ? "View status"
      : step.status === "current"
        ? "Continue"
        : "Preview";

  return (
    <Link
      className={cn(
        "group flex items-start gap-3 rounded-xl px-3 py-4 no-underline transition-colors sm:items-center",
        isCurrent
          ? "bg-surface shadow-xs"
          : "hover:bg-surface-subtle",
        step.status === "upcoming" && "text-foreground-muted",
      )}
      href={step.href}
    >
      <span
        className={cn(
          "font-mono text-xs font-semibold tracking-wider",
          isComplete
            ? "text-success"
            : isCurrent
              ? "text-primary"
              : "text-foreground-muted",
        )}
      >
        {String(index + 1).padStart(2, "0")}
      </span>

      <span className={cn("min-w-0 flex-1")}>
        <span className={cn("flex flex-wrap items-baseline gap-x-3 gap-y-1")}>
          <span className={cn("text-sm font-semibold text-foreground")}>
            {step.label}
          </span>
          <span className={cn("text-xs font-medium text-foreground-muted")}>
            {stepStatusLabel[step.status]}
          </span>
        </span>
        <span className={cn("mt-1 block text-xs leading-relaxed text-foreground-muted")}>
          {step.description}
        </span>
      </span>

      <span className={cn("hidden shrink-0 items-center gap-1.5 text-xs font-semibold text-foreground-muted transition-colors group-hover:text-primary sm:flex")}>
        {action}
        <Icon name="ArrowRight" size={14} />
      </span>
    </Link>
  );
}

/** Displays one governance fact without introducing another boxed card. */
function StatusFact({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string;
}) {
  return (
    <div>
      <dt className={cn("text-xs font-medium text-foreground-muted")}>{label}</dt>
      <dd className={cn("mt-1 text-sm font-semibold text-foreground")}>{value}</dd>
    </div>
  );
}
