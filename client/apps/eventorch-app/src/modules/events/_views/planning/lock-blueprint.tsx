"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card } from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useParams } from "next/navigation";
import { EventWorkspaceShell } from "../../components/event-workspace-shell";
import {
  useLockPlanningSnapshotMutation,
  usePlanningSnapshot,
} from "../../hooks/use-planning-snapshot";
import type { PlanningSnapshot } from "../../types/planning-snapshot";
import { PlanningStatusPanel } from "./planning-status-panel";

function criteria(snapshot: PlanningSnapshot | undefined) {
  return [
    {
      id: "services",
      label: "All services ready",
      detail: snapshot
        ? `${snapshot.readiness.serviceReadyServices}/${snapshot.readiness.totalServices} services ready.`
        : "Checking service readiness.",
      passed:
        snapshot !== undefined &&
        snapshot.readiness.totalServices > 0 &&
        snapshot.readiness.serviceReadyPercentage === 100,
    },
    {
      id: "order",
      label: "Service order valid",
      detail: snapshot?.readiness.graphValid
        ? "The dependency graph has no loops."
        : "Review dependency order before handoff.",
      passed: snapshot?.readiness.graphValid === true,
    },
    {
      id: "blockers",
      label: "No active blockers",
      detail: snapshot
        ? `${snapshot.readiness.blockedServices} active blocker${
            snapshot.readiness.blockedServices === 1 ? "" : "s"
          }.`
        : "Checking blockers.",
      passed: snapshot?.readiness.blockedServices === 0,
    },
  ];
}

export function LockBlueprintView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const snapshotQuery = usePlanningSnapshot(eventId);
  const lockPlanMutation = useLockPlanningSnapshotMutation();
  const basePath = `/events/${eventId}/planning`;
  const items = criteria(snapshotQuery.data);
  const lockReadiness = snapshotQuery.data?.lockReadiness;

  return (
    <EventWorkspaceShell activeStage="PLANNING" eventId={eventId}>
      {() => (
        <div className="mx-auto max-w-5xl space-y-5">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
            <div className="min-w-0">
              <p className="font-mono text-xs font-semibold uppercase text-muted-foreground">
                Planning handoff
              </p>
              <h1 className="mt-1 text-2xl font-semibold text-foreground">
                Lock plan
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Confirm that the plan is ready to move from planning into coordination.
              </p>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href={basePath}>
                <Icon name="ChevronLeft" size={16} />
                Back to overview
              </Link>
            </Button>
          </div>

          <PlanningStatusPanel
            basePath={basePath}
            isError={snapshotQuery.isError}
            isLoading={snapshotQuery.isLoading}
            isLocking={lockPlanMutation.isPending}
            onLockPlan={() => lockPlanMutation.mutate({ eventId })}
            snapshot={snapshotQuery.data}
          />

          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  Handoff criteria
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  These checks are read from the Planning Snapshot and match the
                  lock action above.
                </p>
              </div>
              <Badge
                className="px-3 py-1"
                variant={lockReadiness?.lockable ? "success" : "warning"}
              >
                {lockReadiness?.lockable ? "Ready" : "Review"}
              </Badge>
            </div>

            <div className="mt-5 grid gap-3">
              {items.map((item) => (
                <div
                  className="grid gap-3 rounded-md border border-border bg-muted/20 p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
                  key={item.id}
                >
                  <div className="flex min-w-0 gap-3">
                    <Icon
                      className={item.passed ? "text-success" : "text-warning"}
                      name={item.passed ? "CheckCircle2" : "AlertTriangle"}
                      size={18}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">
                        {item.label}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                  <Badge variant={item.passed ? "success" : "outline"}>
                    {item.passed ? "Pass" : "Open"}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </EventWorkspaceShell>
  );
}
