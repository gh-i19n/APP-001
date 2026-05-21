"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card } from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import type { PlanningSnapshot } from "../../types/planning-snapshot";
import { formatCurrency } from "../orchestration-dashboard/helpers";
import {
  getPrimaryPlanningAction,
  type PlanningChecklistItem,
} from "./planning-setup-checklist";

interface PlanningCompletionPanelProperties {
  readonly basePath: string;
  readonly eventId: string;
  readonly isLocking: boolean;
  readonly items: readonly PlanningChecklistItem[];
  readonly onLockPlan: () => void;
  readonly snapshot?: PlanningSnapshot;
}

function completionState(snapshot: PlanningSnapshot | undefined) {
  const totalServices = snapshot?.readiness.totalServices ?? 0;
  const isLocked = snapshot?.lockReadiness.status === "LOCKED";
  const isReady = snapshot?.lockReadiness.lockable === true;

  if (isLocked) {
    return {
      badge: "success" as const,
      label: "Planning complete",
      title: "Coordination handoff is active",
      detail:
        "The generated service plan is locked. Coordination can now track provider alignment, blockers, and execution readiness.",
    };
  }

  if (isReady) {
    return {
      badge: "success" as const,
      label: "Ready to lock",
      title: "The plan is ready for handoff",
      detail:
        "All services are ready, the service order is valid, and there are no active blockers. Lock the plan to begin coordination.",
    };
  }

  if (totalServices > 0) {
    return {
      badge: "warning" as const,
      label: "Generated",
      title: "Finish the generated plan",
      detail:
        "The Plan Engine has created the working service plan. Complete the remaining readiness checks before handoff.",
    };
  }

  return {
    badge: "info" as const,
    label: "Not generated",
    title: "Generate the service plan",
    detail:
      "Set attendance, budget, and complexity, then generate the services and dependencies for this event.",
  };
}

function milestoneState(done: boolean, active: boolean) {
  if (done) return "Done";
  if (active) return "Now";
  return "Pending";
}

export function PlanningCompletionPanel({
  basePath,
  eventId,
  isLocking,
  items,
  onLockPlan,
  snapshot,
}: PlanningCompletionPanelProperties) {
  const state = completionState(snapshot);
  const primaryAction = getPrimaryPlanningAction(items);
  const totalServices = snapshot?.readiness.totalServices ?? 0;
  const hasAssumptions = Boolean(
    snapshot?.eventPlan.attendeeCount && snapshot.eventPlan.planningBudget != null,
  );
  const hasGeneratedPlan = totalServices > 0;
  const isReady = snapshot?.lockReadiness.lockable === true;
  const isLocked = snapshot?.lockReadiness.status === "LOCKED";
  const budgetStatus = snapshot?.budgetStatus;
  const isOverBudget = budgetStatus?.overBudget === true;
  const milestones = [
    {
      id: "assumptions",
      label: "Assumptions",
      value: milestoneState(hasAssumptions, !hasAssumptions),
      done: hasAssumptions,
    },
    {
      id: "generated",
      label: "Generated plan",
      value: milestoneState(hasGeneratedPlan, hasAssumptions && !hasGeneratedPlan),
      done: hasGeneratedPlan,
    },
    {
      id: "ready",
      label: "Readiness",
      value: milestoneState(isReady || isLocked, hasGeneratedPlan && !isReady),
      done: isReady || isLocked,
    },
    {
      id: "locked",
      label: "Handoff",
      value: milestoneState(isLocked, isReady && !isLocked),
      done: isLocked,
    },
  ] as const;

  return (
    <Card className="min-w-0 overflow-hidden p-0">
      <div className="grid min-w-0 gap-0 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="min-w-0 border-b border-border p-5 lg:border-b-0 lg:border-r">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="px-3 py-1" variant={state.badge}>
              {state.label}
            </Badge>
            {isOverBudget && budgetStatus ? (
              <Badge className="px-3 py-1" variant="danger">
                {formatCurrency(budgetStatus.overBudgetAmount)} over budget
              </Badge>
            ) : null}
            {snapshot?.readiness.totalServices ? (
              <Badge className="px-3 py-1" variant="outline">
                {snapshot.readiness.serviceReadyServices}/
                {snapshot.readiness.totalServices} ready
              </Badge>
            ) : null}
          </div>

          <h2 className="mt-3 text-xl font-semibold text-foreground">
            {state.title}
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            {state.detail}
          </p>

          {isOverBudget && budgetStatus ? (
            <div className="mt-4 rounded-md border border-danger/20 bg-danger/10 p-3">
              <div className="flex gap-2">
                <Icon
                  className="mt-0.5 shrink-0 text-danger"
                  name="AlertTriangle"
                  size={16}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">
                    Service budgets exceed the planning budget
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {formatCurrency(budgetStatus.totalPlanned)} planned against{" "}
                    {budgetStatus.planningBudget === null
                      ? "no planning budget"
                      : formatCurrency(budgetStatus.planningBudget)}
                    . Reduce allocations or raise the planning budget before lock.
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          <div className="mt-5 flex flex-wrap gap-2">
            {isLocked ? (
              <Button asChild size="sm" variant="primary">
                <Link href={`/events/${eventId}/coordination`}>
                  <Icon name="ChevronRight" size={16} />
                  Open coordination
                </Link>
              </Button>
            ) : isReady ? (
              <Button
                disabled={isLocking}
                onClick={onLockPlan}
                size="sm"
                variant="primary"
              >
                <Icon name="CheckCircle2" size={16} />
                {isLocking ? "Locking plan" : "Lock plan"}
              </Button>
            ) : primaryAction ? (
              <Button asChild size="sm" variant="primary">
                <Link href={primaryAction.href}>
                  <Icon name="ChevronRight" size={16} />
                  {primaryAction.label}
                </Link>
              </Button>
            ) : (
              <Button asChild size="sm" variant="primary">
                <Link href={basePath}>
                  <Icon name="CheckCircle2" size={16} />
                  Set assumptions
                </Link>
              </Button>
            )}

            {!isLocked ? (
              <Button asChild size="sm" variant="outline">
                <Link href={`${basePath}/lock`}>
                  <Icon name="CheckCircle" size={16} />
                  Review handoff
                </Link>
              </Button>
            ) : null}
          </div>
        </section>

        <section className="grid min-w-0 divide-y divide-border">
          {milestones.map((milestone) => (
            <div
              className="flex min-w-0 items-center justify-between gap-3 px-5 py-3"
              key={milestone.id}
            >
              <div className="flex min-w-0 items-center gap-3">
                <Icon
                  className={milestone.done ? "text-success" : "text-muted-foreground"}
                  name={milestone.done ? "CheckCircle2" : "Circle"}
                  size={16}
                />
                <p className="truncate text-sm font-medium text-foreground">
                  {milestone.label}
                </p>
              </div>
              <Badge
                className="shrink-0 px-3 py-1"
                variant={milestone.done ? "success" : "outline"}
              >
                {milestone.value}
              </Badge>
            </div>
          ))}
        </section>
      </div>
    </Card>
  );
}
