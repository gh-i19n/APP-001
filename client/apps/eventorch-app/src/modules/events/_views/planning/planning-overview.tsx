"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card } from "@eventorch/ui/components/card";
import { Progress } from "@eventorch/ui/components/progress";
import { EventWorkspaceShell } from "../../components/event-workspace-shell";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams } from "next/navigation";
import Link from "next/link";
import { PlanningCompletionPanel } from "./planning-completion-panel";
import { PlanningBriefOverview } from "./planning-brief-overview";
import {
  createPlanningChecklistItems,
  getPrimaryPlanningAction,
  PlanningSetupChecklist,
  type PlanningChecklistItem,
} from "./planning-setup-checklist";
import {
  useLockPlanningSnapshotMutation,
  usePlanningSnapshot,
} from "../../hooks/use-planning-snapshot";
import { formatCurrency } from "../orchestration-dashboard/helpers";

function NextActionsCard({
  items,
}: {
  readonly items: ReadonlyArray<PlanningChecklistItem>;
}) {
  const primaryAction = getPrimaryPlanningAction(items);

  return (
    <Card className="border-default-foreground/15 bg-default p-5 text-default-foreground">
      <p className="text-xs font-semibold uppercase text-default-foreground/60">
        Next action
      </p>
      <p className="mt-2 text-base font-semibold text-default-foreground">
        {primaryAction
          ? primaryAction.detail
          : "The plan is ready to hand over for coordination."}
      </p>

      {primaryAction ? (
        <Button asChild className="mt-4 w-full" size="sm" variant="primary">
          <Link href={primaryAction.href}>

            {primaryAction.label}
            <Icon name="ChevronRight" size={14} />
          </Link>
        </Button>
      ) : null}
    </Card>
  );
}

export function PlanningOverviewView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const snapshotQuery = usePlanningSnapshot(eventId);
  const lockPlanMutation = useLockPlanningSnapshotMutation();

  return (
    <EventWorkspaceShell activeStage="PLANNING" eventId={eventId}>
      {({ blueprint }) => {
        const fallbackFields = new Set(blueprint.fallbackFields);
        const showVenue = !fallbackFields.has("venue");
        const showAttendance = !fallbackFields.has("expectedAttendance");
        const basePath = `/events/${eventId}/planning`;
        const checklistItems = createPlanningChecklistItems({
          basePath,
          snapshot: snapshotQuery.data,
          isSnapshotLoading: snapshotQuery.isLoading,
          isSnapshotError: snapshotQuery.isError,
        });
        const snapshot = snapshotQuery.data;
        const readiness = snapshot?.readiness;
        const lockState = snapshot?.lockReadiness;
        const isLocked = lockState?.status === "LOCKED";
        const readinessPct = readiness?.serviceReadyPercentage ?? 0;
        const readySvcs = readiness?.serviceReadyServices ?? 0;
        const totalSvcs = readiness?.totalServices ?? 0;
        const blockers = readiness?.blockedServices ?? 0;
        const graphValid = readiness?.graphValid ?? false;

        return (
          <div className="mx-auto max-w-7xl min-w-0 space-y-6">
            {/* ── Header ── */}
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-semibold text-foreground">
                    {blueprint.name}
                  </h1>
                  <Badge className="px-3 py-1" variant="info">
                    Planning
                  </Badge>
                  {isLocked ? (
                    <Badge className="px-3 py-1" variant="success">
                      Locked
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {showVenue ? (
                    <span className="mr-3">{blueprint.venue}</span>
                  ) : null}
                  {snapshot?.eventPlan.attendeeCount ? (
                    <span>{snapshot.eventPlan.attendeeCount} attendees</span>
                  ) : showAttendance ? (
                    <span>{blueprint.expectedAttendance} attendees</span>
                  ) : null}
                  {snapshot?.eventPlan.planningBudget != null ? (
                    <span className="ml-3">
                      {formatCurrency(snapshot.eventPlan.planningBudget)}{" "}
                      planning budget
                    </span>
                  ) : null}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button asChild size="sm" variant="outline">
                  <Link href={`${basePath}/services`}>
                    <Icon name="CheckCircle2" size={16} />
                    Services
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link href={`${basePath}/graph`}>
                    <Icon name="LayoutDashboard" size={16} />
                    Graph
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link href={`${basePath}/lock`}>
                    <Icon name="CheckCircle" size={16} />
                    Lock
                  </Link>
                </Button>
              </div>
            </div>

            {/* ── Completion state ── */}
            <PlanningCompletionPanel
              basePath={basePath}
              eventId={eventId}
              isLocking={lockPlanMutation.isPending}
              items={checklistItems}
              onLockPlan={() => lockPlanMutation.mutate({ eventId, approval: true, acknowledgeBudgetOverride: false })}
              snapshot={snapshot}
            />

            {/* ── Status bar ── */}
            {snapshotQuery.isLoading ? (
              <Card className="flex items-center gap-3 p-4">
                <Icon
                  className="animate-spin text-muted-foreground"
                  name="Loader2"
                  size={18}
                />
                <span className="text-sm text-muted-foreground">
                  Loading planning state...
                </span>
              </Card>
            ) : snapshotQuery.isError ? (
              <Card className="flex items-center gap-3 p-4">
                <Icon className="text-danger" name="AlertTriangle" size={18} />
                <span className="text-sm text-muted-foreground">
                  Could not load planning state.
                </span>
              </Card>
            ) : (
              <Card className="overflow-hidden p-0">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-5 py-3">
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold uppercase text-muted-foreground">
                        Readiness
                      </span>
                      <span className="text-lg font-semibold text-foreground">
                        {readinessPct}%
                      </span>
                    </div>
                    <span className="hidden text-muted-foreground/40 sm:inline">
                      |
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {readySvcs}/{totalSvcs} services ready
                    </span>
                    <span className="hidden text-muted-foreground/40 sm:inline">
                      |
                    </span>
                    <span className="flex items-center gap-1 text-sm">
                      <Icon
                        className={
                          blockers > 0 ? "text-danger" : "text-success"
                        }
                        name={blockers > 0 ? "AlertTriangle" : "CheckCircle2"}
                        size={14}
                      />
                      {blockers > 0
                        ? `${blockers} blocker${blockers !== 1 ? "s" : ""}`
                        : "No blockers"}
                    </span>
                    <span className="hidden text-muted-foreground/40 sm:inline">
                      |
                    </span>
                    <span className="flex items-center gap-1 text-sm">
                      <Icon
                        className={graphValid ? "text-success" : "text-warning"}
                        name={graphValid ? "CheckCircle2" : "AlertTriangle"}
                        size={14}
                      />
                      {graphValid ? "Valid order" : "Review order"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {!isLocked && lockState?.lockable ? (
                      <Button asChild size="sm" variant="primary">
                        <Link href={`${basePath}/lock`}>
                          <Icon name="CheckCircle2" size={16} />
                          Review and lock
                        </Link>
                      </Button>
                    ) : null}
                    {isLocked ? (
                      <Button asChild size="sm" variant="outline">
                        <Link
                          href={`/events/${snapshot?.eventPlan.id}/coordination`}
                        >
                          <Icon name="ChevronRight" size={16} />
                          Coordination
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                </div>
                <div className="px-5 py-3">
                  <Progress
                    className="h-8 bg-foreground/10"
                    value={readinessPct}
                  />
                </div>
              </Card>
            )}

            {/* ── Content ── */}
            <div className="min-w-0 space-y-6">
              {snapshot ? (
                <PlanningBriefOverview form={snapshot.planningForm} />
              ) : null}
              <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
                <div className="grid gap-6 sm:grid-cols-2">
                  {snapshot ? (
                    <>
                      <div className="rounded-md border bg-card p-4">
                        <p className="text-xs font-semibold uppercase text-muted-foreground">
                          Services
                        </p>
                        <p className="mt-1 text-2xl font-bold text-foreground">
                          {totalSvcs}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {readySvcs} ready, {totalSvcs - readySvcs} pending
                        </p>
                      </div>
                      <div className="rounded-md border bg-card p-4">
                        <p className="text-xs font-semibold uppercase text-muted-foreground">
                          Dependencies
                        </p>
                        <p className="mt-1 text-2xl font-bold text-foreground">
                          {snapshot.dependencies.length}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {graphValid ? "Valid order" : "Needs review"}
                        </p>
                      </div>
                      <div className="rounded-md border bg-card p-4">
                        <p className="text-xs font-semibold uppercase text-muted-foreground">
                          Attendees
                        </p>
                        <p className="mt-1 text-2xl font-bold text-foreground">
                          {snapshot.eventPlan.attendeeCount ?? "Not set"}
                        </p>
                      </div>
                      <div className="rounded-md border bg-card p-4">
                        <p className="text-xs font-semibold uppercase text-muted-foreground">
                          Budget
                        </p>
                        <p className="mt-1 text-2xl font-bold text-foreground">
                          {snapshot.budgetStatus.planningBudget != null
                            ? formatCurrency(snapshot.budgetStatus.totalPlanned)
                            : "Not set"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {snapshot.budgetStatus.planningBudget != null
                            ? `${formatCurrency(snapshot.budgetStatus.planningBudget)} budget`
                            : "Planning budget missing"}
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      {[1, 2, 3, 4].map((i) => (
                        <div className="animate-pulse rounded-md border border-border bg-muted/10 p-4" key={i}>
                          <div className="mb-2 h-3 w-16 rounded bg-muted" />
                          <div className="h-7 w-12 rounded bg-muted" />
                        </div>
                      ))}
                    </>
                  )}
                </div>
                <NextActionsCard items={checklistItems} />
              </div>
              <PlanningSetupChecklist items={checklistItems} />
            </div>
          </div>
        );
      }}
    </EventWorkspaceShell>
  );
}
