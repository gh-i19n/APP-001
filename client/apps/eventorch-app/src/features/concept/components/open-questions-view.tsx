"use client";

import { ClarificationQuestionsPanel } from "@/features/concept/components/clarification-questions-panel";
import {
  useBriefUnderstanding,
  usePlanningIssues,
} from "@/features/concept/hooks/use-planning";
import {
  countUnsettledBriefQuestions,
  isBriefQuestion,
  isUnsettledQuestion,
} from "@/features/concept/utilities/brief-questions";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import { usePlanningDashboardSnapshotByEvent } from "@/features/event-workspace/hooks/use-planning";
import { useNoticeDockStore } from "@/features/event-workspace/stores/notice-dock-store";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { EmptyReviewQueueIllustration } from "@eventorch/ui/illustrations/empty-review-queue-illustration";
import { cn } from "@eventorch/ui/lib/utils";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import { useParams } from "next/navigation";
import { useEffect } from "react";

/** Gives the loading journey the same shape as the eventual workspace. */
function OpenQuestionsLoading() {
  return (
    <div
      className={cn("space-y-8")}
      aria-busy="true"
      aria-label="Loading brief contradictions"
    >
      <div
        className={cn("rounded-xl bg-surface p-5 border border-border sm:p-6")}
      >
        <LoadingSkeleton className={cn("h-3 w-28")} />
        <LoadingSkeleton className={cn("mt-4 h-7 w-2/3")} />
        <LoadingSkeleton className={cn("mt-3 h-4 w-full max-w-xl")} />
        <LoadingSkeleton className={cn("mt-6 h-2 w-full")} />
      </div>
      <div
        className={cn(
          "overflow-hidden rounded-xl bg-surface border border-border",
        )}
      >
        {[0, 1, 2].map((row) => (
          <div
            className={cn("border-b border-border p-5 last:border-b-0")}
            key={row}
          >
            <LoadingSkeleton className={cn("h-3 w-24")} />
            <LoadingSkeleton className={cn("mt-3 h-4 w-5/6")} />
            <LoadingSkeleton className={cn("mt-2 h-3 w-1/2")} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** A compact status summary that keeps the decision queue in focus. */
function DecisionOverview({
  eventId,
  openCount,
  resolvedCount,
  dismissedCount,
  answeredCount,
  unassignedCount,
  awaitingClientCount,
  nextHref,
  nextLabel,
}: {
  readonly eventId: string;
  readonly openCount: number;
  readonly resolvedCount: number;
  readonly dismissedCount: number;
  readonly answeredCount: number;
  readonly unassignedCount: number;
  readonly awaitingClientCount: number;
  readonly nextHref: string;
  readonly nextLabel: string;
}) {
  return (
    <section
      className={cn("rounded-lg bg-surface-subtle p-5 sm:p-6")}
      aria-live="polite"
    >
      <div
        className={cn(
          "flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between",
        )}
      >
        <div className={cn("min-w-0")}>
          <h2 className={cn("m-0 text-lg font-semibold text-foreground")}>
            {openCount === 0
              ? "Brief contradictions resolved"
              : `${openCount} ${openCount === 1 ? "contradiction remains" : "contradictions remain"}`}
          </h2>
          <p className={cn("m-0 mt-1 text-sm text-foreground-muted")}>
            {openCount === 0
              ? "All contradictions have been resolved. Continue to the next step when you’re ready."
              : answeredCount > 0
                ? `${answeredCount} ${answeredCount === 1 ? "answer is" : "answers are"} waiting for approval. Review ${answeredCount === 1 ? "it" : "them"} before moving on.`
                : awaitingClientCount > 0
                  ? `${awaitingClientCount} ${awaitingClientCount === 1 ? "contradiction needs" : "contradictions need"} the client’s input before the brief can move forward.`
                  : unassignedCount > 0
                    ? `${unassignedCount} ${unassignedCount === 1 ? "contradiction needs" : "contradictions need"} an owner before the brief can move forward.`
                    : "Review the remaining contradictions before moving on to the next step."}
          </p>
          <div className={cn("mt-5")}>
            <ActionButton
              type="button"
              href={
                openCount === 0 ? nextHref : `/events/${eventId}/concept/brief`
              }
              size="sm"
              variant={openCount === 0 ? "primary" : "outline"}
              icon={
                <Icon
                  name={openCount === 0 ? "ArrowRight" : "DocumentText"}
                  size={16}
                />
              }
              isLeftIconVisible
            >
              {openCount === 0 ? nextLabel : "Review the brief"}
            </ActionButton>
          </div>
        </div>
        <span
          className={cn(
            "shrink-0 text-base font-semibold text-foreground sm:pt-0.5",
          )}
        >
          <NumericText numeralClassName={cn("font-semibold")}>
            {String(resolvedCount)}
          </NumericText>{" "}
          resolved
        </span>
      </div>
      {(answeredCount > 0 ||
        awaitingClientCount > 0 ||
        unassignedCount > 0 ||
        dismissedCount > 0) && (
        <div
          className={cn(
            "mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-foreground-muted",
          )}
        >
          {answeredCount > 0 && (
            <span>
              <NumericText>{String(answeredCount)}</NumericText> awaiting
              approval
            </span>
          )}
          {awaitingClientCount > 0 && (
            <span>
              <NumericText>{String(awaitingClientCount)}</NumericText> awaiting
              client
            </span>
          )}
          {unassignedCount > 0 && (
            <span>
              <NumericText>{String(unassignedCount)}</NumericText> without an
              owner
            </span>
          )}
          {dismissedCount > 0 && (
            <span>
              <NumericText>{String(dismissedCount)}</NumericText> dismissed
            </span>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * Owns the complete clarification journey from Brief contradiction to an
 * assigned, answered, approved, and auditable planning decision.
 */
export function OpenQuestionsView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const issues = usePlanningIssues(eventId);
  const snapshot = usePlanningDashboardSnapshotByEvent(eventId);
  const understanding = useBriefUnderstanding(snapshot.data?.overview.planId);
  const questions = (issues.data ?? []).filter(isBriefQuestion);
  const openQuestions = questions.filter((question) =>
    isUnsettledQuestion(question.status),
  );
  const openQuestionCount = countUnsettledBriefQuestions(issues.data ?? []);
  const resolvedCount = questions.filter(
    (question) => question.status === "RESOLVED",
  ).length;
  const dismissedCount = questions.filter(
    (question) => question.status === "DISMISSED",
  ).length;
  const answeredCount = questions.filter(
    (question) => question.status === "ANSWERED",
  ).length;
  const unassignedCount = openQuestions.filter(
    (question) =>
      (question.status === "OPEN" || question.status === "REOPENED") &&
      question.assignedTo === null,
  ).length;
  const awaitingClientCount = openQuestions.filter(
    (question) => question.status === "ESCALATED",
  ).length;
  const briefConfirmed = understanding.data?.status === "CONFIRMED";
  const nextHref = `/events/${eventId}/concept/${briefConfirmed ? "big-idea" : "brief"}`;
  const nextLabel = briefConfirmed
    ? "Continue to Big Idea"
    : "Review and confirm the brief";
  const notifyNotice = useNoticeDockStore((state) => state.notify);
  const dismissNotice = useNoticeDockStore((state) => state.dismiss);
  // The unassigned-count announcement lives in the sidebar dock, not the
  // workspace: assigning happens in the queue below either way.
  useEffect(() => {
    const key = `open-questions-unassigned-${eventId ?? "workspace"}`;
    if (unassignedCount > 0) {
      notifyNotice({
        key,
        tone: "warn",
        title: `${unassignedCount} question${unassignedCount === 1 ? "" : "s"} need an owner`,
        description:
          "Assign ownership before the questions become invisible work or delay the Brief handoff.",
      });
    } else {
      dismissNotice(key);
    }
    return () => {
      dismissNotice(key);
    };
  }, [eventId, unassignedCount, notifyNotice, dismissNotice]);

  return (
    <DesignShell active="concept">
      <PageContainer>
        {/* Same header as /events and the other Concept pages: the serif
            display title via the shared PageHeader (`display`), so this page
            opens exactly like the Brief and Big Idea rather than a hand-rolled
            sans heading. */}
        <PageHeader
          title="Brief contradictions"
          description="Resolve conflicts between the uploaded brief and the current event understanding."
        />

        <div className={cn("mt-8")}>
          {!eventId || issues.isLoading ? (
            <OpenQuestionsLoading />
          ) : issues.isError ? (
            <EmptyState
              className={cn("min-h-80 bg-surface border border-border")}
              icon={<Icon name="Warning2" size={20} />}
              title="Brief contradictions could not be loaded"
              description="The contradiction queue is temporarily unavailable. Your existing answers have not been changed."
              actions={
                <ActionButton
                  type="button"
                  onClick={() => void issues.refetch()}
                  size="sm"
                  variant="primary"
                >
                  Try again
                </ActionButton>
              }
            />
          ) : questions.length === 0 ? (
            <EmptyState
              className={cn("min-h-96 bg-surface border border-border")}
              illustration={<EmptyReviewQueueIllustration completed />}
              title="No brief contradictions"
              description="When a newly uploaded brief conflicts with the current event understanding, the difference will appear here with its source context."
              actions={
                <ActionButton
                  type="button"
                  href={nextHref}
                  size="sm"
                  variant="primary"
                >
                  {nextLabel}
                </ActionButton>
              }
            />
          ) : (
            <div className={cn("space-y-9")}>
              <DecisionOverview
                awaitingClientCount={awaitingClientCount}
                eventId={eventId}
                openCount={openQuestionCount}
                resolvedCount={resolvedCount}
                dismissedCount={dismissedCount}
                answeredCount={answeredCount}
                unassignedCount={unassignedCount}
                nextHref={nextHref}
                nextLabel={nextLabel}
              />

              <section aria-labelledby="decision-queue-heading">
                <div
                  className={cn(
                    "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between",
                  )}
                >
                  <div>
                    <h2
                      className={cn(
                        "mt-2 text-xl font-semibold text-foreground",
                      )}
                      id="decision-queue-heading"
                    >
                      Contradiction queue
                    </h2>
                    <p
                      className={cn("mt-1 text-sm leading-relaxed font-light")}
                    >
                      Review responses awaiting approval first, then resolve the
                      remaining differences with the Brief.
                    </p>
                  </div>
                </div>

                <div className={cn("mt-5")}>
                  <ClarificationQuestionsPanel
                    appearance="workspace"
                    eventId={eventId}
                    layout="grid"
                    resolvedOnly={false}
                    showHeader={false}
                    showFilters
                    showSectionIntro={false}
                  />
                </div>
              </section>
            </div>
          )}
        </div>
      </PageContainer>
    </DesignShell>
  );
}
