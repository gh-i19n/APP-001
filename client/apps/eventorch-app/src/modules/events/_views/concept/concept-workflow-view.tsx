"use client";

import { FactPanel } from "@eventorch/ui/components/fact-panel";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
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
      <div className={cn("mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-10")}>
        {/* Same header as the /events landing: the serif display title via the
            shared PageHeader (`display`), with the readiness meter as its
            right-aligned actions slot instead of a bespoke two-column header. */}
        <PageHeader
          display
          eyebrow="Concept · Stage 1"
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

        <section className={cn("mt-10 overflow-hidden rounded-xl bg-primary-subtle shadow-xs")}>
          <div className={cn("grid lg:grid-cols-3 p-4")}>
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

        <div className={cn("mt-12 grid gap-12 lg:grid-cols-3")}>
          {/*
            The approval path is now one substantial banded card — the same
            bg-surface + border treatment as the Budget estimate and Overview
            record panels — instead of checkpoint rows floating on the page.
            The header sits on the white card; the steps live in a tinted
            bg-surface-subtle band, divided by hairline borders so the sequence
            reads as one integrated record.
          */}
          <section
            aria-labelledby="concept-path-heading"
            className={cn("overflow-hidden rounded-xl bg-surface shadow-xs lg:col-span-2")}
          >
            <div className={cn("px-5 pt-5 sm:px-6")}>
              <p className={cn("text-xs font-semibold capitalize tracking-widest text-primary")}>
                Approval path
              </p>
              <h2 id="concept-path-heading" className={cn("mt-2 text-xl font-semibold text-foreground")}>
                From source material to client sign-off
              </h2>
            </div>

            {/* The tinted band is a tray: each checkpoint floats on it as its
                own white cell with a gap between, so the rows read as the
                navigable links they are (with real hover) rather than a flat,
                inert list. Padding on the tray gives the cells room to lift. */}
            <div className={cn("mt-4 space-y-2 border-t border-border bg-surface-subtle p-3 sm:p-4")}>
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
            {/*
              The handover status uses the shared FactPanel in its plain variant:
              an icon header over a quiet divide-y list of governance facts. The
              overall-state InlineNotice rides in the panel's `footer` so it sits
              inside the card as part of the same record, matching the approval
              package panel — rather than floating as a separate block below it.
            */}
            <FactPanel
              eyebrow="Coordination handover"
              variant="plain"
              facts={[
                {
                  label: "Internal review",
                  value: review.data?.current
                    ? reviewStatusLabel[review.data.status]
                    : "Not requested",
                },
                {
                  label: "Client approval",
                  value: latestApproval
                    ? approvalStatusLabel[latestApproval.status]
                    : "Not requested",
                },
                {
                  label: "Open questions",
                  value: String(openQuestionCount),
                },
              ]}
              footer={
                model.blockerCount > 0 ? (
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
                )
              }
              icon={<Icon name="Shield" size={18} />}
              title="Opens when all seven Concept decisions are complete."
            />
          </aside>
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
  index,
  step,
}: {
  readonly index: number;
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
        // The base cell: white, bordered, rounded, with a hover lift so it is
        // unmistakably a link. A left accent bar is reserved for the active row.
        "group relative flex items-start gap-3 overflow-hidden rounded-lg border bg-surface px-4 py-3.5 no-underline shadow-xs transition-all sm:items-center",
        isActive
          ? "border-primary/40 ring-1 ring-primary/15"
          : "border-border hover:border-primary/30 hover:shadow-sm",
        isUpcoming && "opacity-70 hover:opacity-100",
      )}
      href={step.href}
    >
      {/* Left accent bar marks the active checkpoint — the one thing on the
          tray meant to draw the eye. */}
      {isActive ? (
        <span
          aria-hidden
          className={cn("absolute inset-y-0 left-0 w-1 bg-primary")}
        />
      ) : null}

      <span
        className={cn(
          "font-mono text-xs font-medium tabular-nums tracking-wider",
          isComplete
            ? "text-success"
            : isActive
              ? "text-primary"
              : "text-foreground-muted",
        )}
      >
        {String(index + 1).padStart(2, "0")}
      </span>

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
              name="CheckCircle"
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
          "hidden shrink-0 items-center gap-1.5 text-xs font-medium transition-colors sm:flex",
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
