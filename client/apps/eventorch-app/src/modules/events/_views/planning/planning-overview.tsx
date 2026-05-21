"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card } from "@eventorch/ui/components/card";
import { Progress } from "@eventorch/ui/components/progress";
import { EventWorkspaceShell } from "../../components/event-workspace-shell";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams } from "next/navigation";
import Link from "next/link";
import { PlanEngineGenerator } from "./plan-engine-generator";
import { EventTypeExpectations } from "./event-type-expectations";
import { PlanningCockpitGuide } from "./planning-cockpit-guide";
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
  const supportingActions = items
    .filter((item) => item.id !== primaryAction?.id)
    .filter((item) => item.status === "attention" || item.status === "pending")
    .slice(0, 2);

  return (
    <Card className="p-5">
      <p className="text-xs font-semibold uppercase text-muted-foreground">
        Next action
      </p>
      <p className="mt-2 text-base font-semibold text-foreground">
        {primaryAction
          ? primaryAction.detail
          : "The plan is ready to hand over for coordination."}
      </p>

      {primaryAction ? (
        <Button asChild className="mt-4 w-full" size="sm">
          <Link href={primaryAction.href}>
            {primaryAction.label}
            <Icon name="ChevronRight" size={14} />
          </Link>
        </Button>
      ) : null}

      {supportingActions.length > 0 ? (
        <div className="mt-4 border-t border-border pt-4">
          <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
            Also review
          </p>
          <div className="grid gap-2">
            {supportingActions.map((action) => (
              <Link
                className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm transition-colors hover:bg-muted/50"
                href={action.href}
                key={action.id}
              >
                <span className="text-foreground">{action.label}</span>
                <Badge
                  className="px-3 py-1"
                  variant={action.status === "attention" ? "danger" : "outline"}
                >
                  {action.status === "attention" ? "Review" : "Pending"}
                </Badge>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </Card>
  );
}

function QuickLinks({ basePath }: { readonly basePath: string }) {
  const links: ReadonlyArray<{
    readonly href: string;
    readonly label: string;
    readonly icon:
      | "CheckCircle2"
      | "LayoutDashboard"
      | "MoreHorizontal"
      | "CheckCircle";
  }> = [
    { href: `${basePath}/services`, label: "Services", icon: "CheckCircle2" },
    { href: `${basePath}/graph`, label: "Graph", icon: "LayoutDashboard" },
    {
      href: `${basePath}/dependencies`,
      label: "Dependencies",
      icon: "MoreHorizontal",
    },
    { href: `${basePath}/lock`, label: "Lock", icon: "CheckCircle" },
  ];

  return (
    <Card className="p-5">
      <p className="text-xs font-semibold uppercase text-muted-foreground">
        Quick links
      </p>
      <div className="mt-3 grid gap-2">
        {links.map((link) => (
          <Link
            className="flex items-center gap-3 rounded-md border border-border px-3 py-2 text-sm text-foreground transition-colors hover:bg-muted/50"
            href={link.href}
            key={link.href}
          >
            <Icon
              className="shrink-0 text-muted-foreground"
              name={link.icon}
              size={16}
            />
            {link.label}
          </Link>
        ))}
      </div>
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
          blueprint,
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

            {/* ── Cockpit guide ── */}
            <PlanningCockpitGuide snapshot={snapshot} />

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
                      <Button
                        disabled={lockPlanMutation.isPending}
                        onClick={() => lockPlanMutation.mutate({ eventId })}
                        size="sm"
                        variant="primary"
                      >
                        <Icon name="CheckCircle2" size={16} />
                        {lockPlanMutation.isPending
                          ? "Locking..."
                          : "Lock plan"}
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

            {/* ── Two-column content ── */}
            <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[1fr_22rem]">
              {/* Left: Generator */}
              <div className="min-w-0 space-y-6">
                <PlanEngineGenerator
                  blueprint={blueprint}
                  eventId={eventId}
                  snapshot={snapshot}
                />
                <div className={`grid lg:grid-cols-2 gap-6`}>
                  {snapshot ? (
                    <Card className="p-5">
                      <p className="text-xs font-semibold uppercase text-muted-foreground">
                        Plan summary
                      </p>
                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <div className="rounded-md border border-default-foreground/15 bg-default text-default-foreground p-3">
                          <p className="text-xs font-semibold uppercase text-default-foreground/60">
                            Services
                          </p>
                          <p className="mt-1 text-xl font-bold text-default-foreground">
                            {totalSvcs}
                          </p>
                          <p className="text-sm text-default-foreground/70">
                            {readySvcs} ready, {totalSvcs - readySvcs} pending
                          </p>
                        </div>
                        <div className="rounded-md border border-default-foreground/15 bg-default text-default-foreground p-3">
                          <p className="text-xs font-semibold uppercase text-default-foreground/60">
                            Dependencies
                          </p>
                          <p className="mt-1 text-xl font-bold text-default-foreground">
                            {snapshot.dependencies.length}
                          </p>
                          <p className="text-sm text-default-foreground/70">
                            {graphValid ? "Valid order" : "Needs review"}
                          </p>
                        </div>
                        <div className="rounded-md border border-default-foreground/15 bg-default text-default-foreground p-3">
                          <p className="text-xs font-semibold uppercase text-default-foreground/60">
                            Attendees
                          </p>
                          <p className="mt-1 text-xl font-bold text-default-foreground">
                            {snapshot.eventPlan.attendeeCount ?? "Not set"}
                          </p>
                        </div>
                        <div className="rounded-md border border-default-foreground/15 bg-default text-default-foreground p-3">
                          <p className="text-xs font-semibold uppercase text-default-foreground/60">
                            Budget
                          </p>
                          <p className="mt-1 text-xl font-bold text-default-foreground">
                            {snapshot.eventPlan.planningBudget != null
                              ? formatCurrency(
                                  snapshot.eventPlan.planningBudget,
                                )
                              : "Not set"}
                          </p>
                        </div>
                      </div>
                    </Card>
                  ) : null}
                  <QuickLinks basePath={basePath} />
                </div>
                {/* ── Checklist ── */}
                <PlanningSetupChecklist items={checklistItems} />
              </div>

              {/* Right: Next action + metrics + Expectations + Quick links */}
              <div className="min-w-0 space-y-4">
                <NextActionsCard items={checklistItems} />
                <EventTypeExpectations
                  expectations={snapshotQuery.data?.typeExpectations}
                />
              </div>
            </div>
          </div>
        );
      }}
    </EventWorkspaceShell>
  );
}
