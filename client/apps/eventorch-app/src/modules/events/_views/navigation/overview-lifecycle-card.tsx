"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Progress } from "@eventorch/ui/components/progress";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import {
  EVENT_LIFECYCLE_NAVIGATION,
  deriveCurrentStage,
  eventStageNavigation,
  stageStatusFor,
} from "../../lib/event-navigation";
import type { EventStageStates, StageStatus } from "../../types/orchestration";
import type { EventorchData } from "../dashboards/shared/design-types";

const stageStatusLabels: Record<StageStatus, string> = {
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  READY_FOR_GATE: "Ready for gate",
  COMPLETE: "Complete",
};

const stageStatusBadgeClasses: Record<StageStatus, string> = {
  NOT_STARTED: "border-rule bg-eo-card text-ink-5",
  IN_PROGRESS: "border-accent/30 bg-accent-tint text-accent",
  READY_FOR_GATE: "border-accent bg-accent text-paper",
  COMPLETE: "border-ink bg-ink text-paper",
};

const handoverOutcomeLabels: Record<
  EventorchData["coordinationHandover"]["outcome"],
  string
> = {
  NOT_READY: "Not ready",
  READY_WITH_GAPS: "Ready with gaps",
  READY_FOR_COORDINATION: "Ready for the gate",
};

interface OverviewLifecycleCardProperties {
  readonly eventId: string | undefined;
  readonly stageStates: EventStageStates;
  readonly handover: EventorchData["coordinationHandover"];
}

/**
 * Overview projection of gate readiness: the derived current stage plus the
 * two evaluated gates (Concept Approval, Coordination Readiness), linking to
 * their canonical gate pages. Values come from the canonical stage model and
 * readiness evaluator — never a parallel formula.
 */
export function OverviewLifecycleCard({
  eventId,
  stageStates,
  handover,
}: OverviewLifecycleCardProperties) {
  const currentStage = eventStageNavigation(deriveCurrentStage(stageStates));
  const conceptStatus = stageStatusFor(stageStates, "concept");

  return (
    <div className="overflow-hidden rounded-xl border border-rule bg-eo-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-6 py-4">
        <h2 className="m-0 text-sm font-semibold uppercase tracking-widest text-ink-4">
          Lifecycle readiness
        </h2>
        <span className="text-xs text-ink-4">
          Stage {currentStage.stageNumber} of{" "}
          {EVENT_LIFECYCLE_NAVIGATION.length} ·{" "}
          <span className="font-semibold text-ink">{currentStage.label}</span>
        </span>
      </div>
      <div className="divide-y divide-rule">
        <Link
          className="group flex items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-paper"
          href={eventId ? `/events/${eventId}/concept/approval` : "/events"}
        >
          <div className="min-w-0">
            <span className="block text-sm font-medium text-ink">
              Concept Approval
            </span>
            <span className="block text-xs text-ink-4">
              The client approves the event concept before coordination.
            </span>
          </div>
          <span className="flex shrink-0 items-center gap-2">
            <Badge
              className={stageStatusBadgeClasses[conceptStatus]}
              variant="outline"
            >
              {stageStatusLabels[conceptStatus]}
            </Badge>
            <Icon
              className="text-ink-4 transition-colors group-hover:text-accent"
              name="ChevronRight"
              size={14}
            />
          </span>
        </Link>
        <Link
          className="group flex items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-paper"
          href={
            eventId ? `/events/${eventId}/coordination/readiness` : "/events"
          }
        >
          <div className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-ink">
              Coordination Readiness
            </span>
            <span className="block text-xs text-ink-4">
              {handover.blockerCount} blocker
              {handover.blockerCount === 1 ? "" : "s"} · {handover.warningCount}{" "}
              warning
              {handover.warningCount === 1 ? "" : "s"}
            </span>
            <span className="mt-2 flex max-w-xs items-center gap-2">
              <Progress
                aria-label="Coordination readiness coverage"
                className="h-1.5"
                value={handover.coveragePercent}
              />
              <span className="shrink-0 font-mono text-xs tabular-nums text-ink-4">
                {handover.coveragePercent}%
              </span>
            </span>
          </div>
          <span className="flex shrink-0 items-center gap-2">
            <Badge
              className={
                handover.canApprove
                  ? "border-accent bg-accent text-paper"
                  : "border-rule bg-eo-card text-ink-4"
              }
              variant="outline"
            >
              {handoverOutcomeLabels[handover.outcome]}
            </Badge>
            <Icon
              className="text-ink-4 transition-colors group-hover:text-accent"
              name="ChevronRight"
              size={14}
            />
          </span>
        </Link>
      </div>
    </div>
  );
}
