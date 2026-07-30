"use client";

import { MainButton } from "@eventorch/ui/lib/button/index";
import { Icon } from "@eventorch/ui/lib/icons/icon";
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
import { DesignShell } from "../dashboards/shared/design-shell";
import {
  buildConceptWorkflowModel,
  type ConceptWorkflowStep,
} from "./concept-workflow-model";

const stepStatusLabel = {
  complete: "Complete",
  current: "Current",
  waiting: "Waiting",
  upcoming: "Upcoming",
} as const;

/**
 * Gives the planner one Concept home: current progress, the next action, and
 * the checkpoints that lead to a clean Coordination handoff.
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

  return (
    <DesignShell active="concept">
      <main className="mx-auto w-full max-w-7xl px-4 pb-14 pt-8 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-accent">
              Concept workspace
            </p>
            <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">
              Shape the event before delivery begins
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-4">
              Work through the Concept checkpoints in order. Each step turns
              uncertainty into an approved foundation for Coordination.
            </p>
          </div>
          <div className="rounded-lg border border-rule bg-eo-card px-4 py-3 text-sm text-ink-3">
            <span className="font-semibold text-ink">{model.completedCount}</span>
            <span> of {model.steps.length} checkpoints complete</span>
          </div>
        </div>

        <section className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)]">
          <div className="rounded-xl border border-accent/30 bg-accent-tint p-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-accent">
              {model.nextAction.eyebrow}
            </p>
            <h2 className="mt-2 text-xl font-semibold text-ink">
              {model.nextAction.title}
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-3">
              {model.nextAction.detail}
            </p>
            <MainButton className="mt-5" href={model.nextAction.href} size="sm">
              {model.nextAction.waiting ? "Open checkpoint" : "Continue Concept"}
            </MainButton>
          </div>

          <div className="rounded-xl border border-rule bg-eo-card p-6">
            <div className="flex items-center gap-2">
              <Icon className="text-accent" name="ClipboardList" size={16} />
              <h2 className="m-0 text-sm font-semibold text-ink">Your path</h2>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink-4">
              The next action is always based on the first unfinished Concept
              checkpoint.
            </p>
            {model.blockerCount > 0 ? (
              <p className="mt-3 text-xs font-medium text-warning">
                {model.blockerCount} planning blocker{model.blockerCount === 1 ? "" : "s"} need attention.
              </p>
            ) : null}
          </div>
        </section>

        <section className="mt-8 rounded-xl border border-rule bg-eo-card p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="m-0 text-base font-semibold text-ink">Concept checkpoints</h2>
              <p className="mt-1 text-sm text-ink-4">Open any completed step to review its evidence.</p>
            </div>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {model.steps.map((step) => <ConceptCheckpoint key={step.id} step={step} />)}
          </div>
        </section>
      </main>
    </DesignShell>
  );
}

/** Renders one compact checkpoint without duplicating the underlying form. */
function ConceptCheckpoint({ step }: { readonly step: ConceptWorkflowStep }) {
  const isComplete = step.status === "complete";
  return (
    <a
      className="rounded-lg border border-rule p-4 transition-colors hover:border-accent/50 hover:bg-paper"
      href={step.href}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Icon
            className={isComplete ? "text-success" : step.status === "current" ? "text-accent" : "text-ink-5"}
            name={isComplete ? "CheckCircle2" : step.status === "waiting" ? "Clock" : "Circle"}
            size={16}
          />
          <span className="text-sm font-semibold text-ink">{step.label}</span>
        </div>
        <span className="text-xs text-ink-5">{stepStatusLabel[step.status]}</span>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-ink-4">{step.description}</p>
    </a>
  );
}
