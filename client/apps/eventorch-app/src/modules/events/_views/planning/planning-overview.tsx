"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { EventWorkspaceShell } from "../../components/event-workspace-shell";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Card } from "@eventorch/ui/components/card";
import { PlanEngineGenerator } from "./plan-engine-generator";
import { EventTypeExpectations } from "./event-type-expectations";
import {
  createPlanningChecklistItems,
  getPrimaryPlanningAction,
  PlanningSetupChecklist,
  type PlanningChecklistItem,
} from "./planning-setup-checklist";
import { usePlanningSnapshot } from "../../hooks/use-planning-snapshot";
import type { PlanningSnapshot } from "../../types/planning-snapshot";
import { formatCurrency } from "../orchestration-dashboard/helpers";

function SnapshotSummary({
  isError,
  isLoading,
  snapshot,
}: {
  readonly isError: boolean;
  readonly isLoading: boolean;
  readonly snapshot?: PlanningSnapshot;
}) {
  const serviceReadyPercentage = snapshot?.readiness.serviceReadyPercentage ?? 0;
  const readyServices = snapshot?.readiness.serviceReadyServices ?? 0;
  const totalServices = snapshot?.readiness.totalServices ?? 0;
  const blockedServices = snapshot?.readiness.blockedServices ?? 0;
  const attendeeCount = snapshot?.eventPlan.attendeeCount ?? null;
  const planningBudget = snapshot?.eventPlan.planningBudget ?? null;
  const statusLabel = isError
    ? "Could not refresh"
    : isLoading
      ? "Checking"
      : snapshot?.lockReadiness.lockable
        ? "Ready for coordination"
        : "Needs planner review";
  const statusVariant = isError
    ? "danger"
    : snapshot?.lockReadiness.lockable
      ? "success"
      : "warning";

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">
            Plan status
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {isError
              ? "The latest plan status could not be loaded."
              : isLoading
                ? "Checking the latest service readiness."
                : `${readyServices}/${totalServices} services ready. ${
                    blockedServices > 0
                      ? `${blockedServices} ${blockedServices === 1 ? "service is" : "services are"} still held up.`
                      : "No services are currently held up."
                  }`}
          </p>
        </div>
        <Badge className="px-3 py-1" variant={statusVariant}>
          {statusLabel}
        </Badge>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-md border border-border bg-muted/30 p-3">
          <p className="text-xs font-semibold uppercase text-muted-foreground">
            Attendees
          </p>
          <p className="mt-1 text-xl font-semibold text-foreground">
            {attendeeCount ?? "Not set"}
          </p>
        </div>
        <div className="rounded-md border border-border bg-muted/30 p-3">
          <p className="text-xs font-semibold uppercase text-muted-foreground">
            Budget
          </p>
          <p className="mt-1 text-xl font-semibold text-foreground">
            {planningBudget === null ? "Not set" : formatCurrency(planningBudget)}
          </p>
        </div>
        <div className="rounded-md border border-border bg-muted/30 p-3">
          <p className="text-xs font-semibold uppercase text-muted-foreground">
            Services ready
          </p>
          <p className="mt-1 text-xl font-semibold text-foreground">
            {readyServices}/{totalServices}
          </p>
        </div>
        <div className="rounded-md border border-border bg-muted/30 p-3">
          <p className="text-xs font-semibold uppercase text-muted-foreground">
            Readiness
          </p>
          <p className="mt-1 text-xl font-semibold text-foreground">
            {serviceReadyPercentage}%
          </p>
        </div>
        <div className="rounded-md border border-border bg-muted/30 p-3">
          <p className="text-xs font-semibold uppercase text-muted-foreground">
            Held up
          </p>
          <p className="mt-1 text-xl font-semibold text-foreground">
            {blockedServices}
          </p>
        </div>
      </div>
    </Card>
  );
}

function NextActions({
  items,
}: {
  readonly items: readonly PlanningChecklistItem[];
}) {
  const primaryAction = getPrimaryPlanningAction(items);
  const supportingActions = items
    .filter((item) => item.id !== primaryAction?.id)
    .filter((item) => item.status === "attention" || item.status === "pending")
    .slice(0, 3);

  return (
    <Card className="h-fit p-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Next action</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {primaryAction
              ? primaryAction.detail
              : "The plan is ready to hand over for coordination."}
          </p>
        </div>
        <Badge
          className="px-3 py-1"
          variant={primaryAction?.status === "attention" ? "danger" : "success"}
        >
          {primaryAction ? "Open" : "Ready"}
        </Badge>
      </div>

      {primaryAction ? (
        <Button asChild className="mt-4 w-full">
          <Link href={primaryAction.href}>
            {primaryAction.label}
            <Icon name="ChevronRight" size={16} />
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

export function PlanningOverviewView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const snapshotQuery = usePlanningSnapshot(eventId);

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

        return (
          <div className="space-y-5 max-w-7xl mx-auto">
            <PlanEngineGenerator
              blueprint={blueprint}
              eventId={eventId}
              snapshot={snapshotQuery.data}
            />
            <div>
              <h1 className="text-2xl font-semibold text-foreground">
                {blueprint.name} · Planning overview
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {showVenue ? (
                  <span className="mr-3">{blueprint.venue}</span>
                ) : null}
                {snapshotQuery.data?.eventPlan.attendeeCount ? (
                  <span>
                    {snapshotQuery.data.eventPlan.attendeeCount} attendees
                  </span>
                ) : showAttendance ? (
                  <span>{blueprint.expectedAttendance} attendees</span>
                ) : null}
                {snapshotQuery.data?.eventPlan.planningBudget !== null &&
                snapshotQuery.data?.eventPlan.planningBudget !== undefined ? (
                  <span className="ml-3">
                    {formatCurrency(snapshotQuery.data.eventPlan.planningBudget)}
                    {" "}planning budget
                  </span>
                ) : null}
              </p>
            </div>

            <div className="grid gap-5 xl:grid-cols-2">
              <PlanningSetupChecklist items={checklistItems} />
              <div className="space-y-5">
                <EventTypeExpectations
                  expectations={snapshotQuery.data?.typeExpectations}
                />
                <SnapshotSummary
                  isError={snapshotQuery.isError}
                  isLoading={snapshotQuery.isLoading}
                  snapshot={snapshotQuery.data}
                />
                <NextActions items={checklistItems} />
              </div>
            </div>
          </div>
        );
      }}
    </EventWorkspaceShell>
  );
}
