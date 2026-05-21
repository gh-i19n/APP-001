"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card } from "@eventorch/ui/components/card";
import { Progress } from "@eventorch/ui/components/progress";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import type {
  PlanningSnapshot,
  PlanningSnapshotAction,
} from "../../types/planning-snapshot";
import { formatCurrency } from "../orchestration-dashboard/helpers";

function lockStatus(snapshot: PlanningSnapshot | undefined) {
  if (!snapshot) {
    return {
      label: "Checking plan",
      badge: "info" as const,
      title: "Loading the latest planning state",
      detail: "Readiness, blockers, and lock state are being refreshed.",
    };
  }

  if (snapshot.lockReadiness.status === "LOCKED") {
    return {
      label: "Locked",
      badge: "success" as const,
      title: "Planning handoff is locked",
      detail: "This event plan has moved into coordination.",
    };
  }

  if (snapshot.lockReadiness.lockable) {
    return {
      label: "Ready to lock",
      badge: "success" as const,
      title: "Ready for coordination handoff",
      detail: "Every service is ready, the service order is valid, and blockers are clear.",
    };
  }

  if (!snapshot.readiness.graphValid || snapshot.readiness.blockedServices > 0) {
    return {
      label: "Blocked",
      badge: "danger" as const,
      title: "Planning still has blockers",
      detail: "Resolve the service order or blocked services before locking the handoff.",
    };
  }

  return {
    label: "In progress",
    badge: "warning" as const,
    title: "Planning is not ready to lock yet",
    detail: "Finish the open planner decisions before moving to coordination.",
  };
}

function actionHref(basePath: string, action: PlanningSnapshotAction) {
  if (action.type === "REVIEW_BUDGET") return `${basePath}/budget`;
  if (action.serviceId) return `${basePath}/services/${action.serviceId}`;
  if (action.dependencyId) return `${basePath}/dependencies`;
  return `${basePath}/graph`;
}

export function PlanningStatusPanel({
  basePath,
  isError,
  isLoading,
  isLocking,
  onLockPlan,
  snapshot,
}: {
  readonly basePath: string;
  readonly isError: boolean;
  readonly isLoading: boolean;
  readonly isLocking: boolean;
  readonly onLockPlan: () => void;
  readonly snapshot?: PlanningSnapshot;
}) {
  const state = isError
    ? {
        label: "Unavailable",
        badge: "danger" as const,
        title: "Plan status could not be refreshed",
        detail: "Reload the planning snapshot before making a lock decision.",
      }
    : lockStatus(snapshot);
  const readiness = snapshot?.readiness.serviceReadyPercentage ?? 0;
  const readyServices = snapshot?.readiness.serviceReadyServices ?? 0;
  const totalServices = snapshot?.readiness.totalServices ?? 0;
  const blockedServices = snapshot?.readiness.blockedServices ?? 0;
  const planningBudget = snapshot?.eventPlan.planningBudget ?? null;
  const attendeeCount = snapshot?.eventPlan.attendeeCount ?? null;
  const isLocked = snapshot?.lockReadiness.status === "LOCKED";
  const canLock = Boolean(snapshot?.lockReadiness.lockable && !isLocked);
  const primaryAction = snapshot?.lockReadiness.requiredActions.find(
    (action) => action.primary,
  );
  const supportingReasons = snapshot?.lockReadiness.reasons.slice(0, 3) ?? [];

  return (
    <Card className="min-w-0 overflow-hidden p-0">
      <section className="border-b border-border p-5">
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="px-3 py-1" variant={state.badge}>
                {state.label}
              </Badge>
              {isLoading ? (
                <Badge className="px-3 py-1" variant="info">
                  Refreshing
                </Badge>
              ) : null}
            </div>
            <h2 className="mt-3 text-xl font-semibold text-foreground">
              {state.title}
            </h2>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              {state.detail}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 lg:justify-end">
            {canLock ? (
              <Button
                disabled={isLocking}
                onClick={onLockPlan}
                size="sm"
                variant="primary"
              >
                <Icon name="CheckCircle2" size={16} />
                {isLocking ? "Locking plan" : "Lock plan"}
              </Button>
            ) : null}
            {isLocked ? (
              <Button asChild size="sm" variant="outline">
                <Link href={`/events/${snapshot.eventPlan.id}/coordination`}>
                  <Icon name="CheckCircle2" size={16} />
                  View coordination
                </Link>
              </Button>
            ) : null}
            {!canLock && !isLocked && primaryAction ? (
              <Button asChild size="sm" variant="outline">
                <Link href={actionHref(basePath, primaryAction)}>
                  <Icon name="AlertTriangle" size={16} />
                  Review next action
                </Link>
              </Button>
            ) : null}
            <Button asChild size="sm" variant="outline">
              <Link href={`${basePath}/graph`}>
                <Icon name="LayoutDashboard" size={16} />
                Open graph
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="grid min-w-0 gap-0 border-b border-border lg:grid-cols-[minmax(0,1fr)_minmax(14rem,18rem)]">
        <div className="min-w-0 border-b border-border p-5 lg:border-b-0 lg:border-r">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                Service readiness
              </p>
              <p className="mt-1 text-3xl font-semibold text-foreground">
                {readiness}%
              </p>
            </div>
            <p className="text-sm text-muted-foreground">
              {readyServices}/{totalServices} services ready
            </p>
          </div>
          <Progress className="mt-4 bg-foreground/10 h-8" value={readiness} />
        </div>

        <div className="grid min-w-0 grid-cols-2 divide-x divide-border lg:grid-cols-1 lg:divide-x-0 lg:divide-y">
          <div className="p-4">
            <p className="text-xs font-semibold uppercase text-muted-foreground">
              Active blockers
            </p>
            <p className="mt-1 text-2xl font-semibold text-foreground">
              {blockedServices}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs font-semibold uppercase text-muted-foreground">
              Service order
            </p>
            <p className="mt-1 text-2xl font-semibold text-foreground">
              {snapshot?.readiness.graphValid ? "Valid" : "Review"}
            </p>
          </div>
        </div>
      </section>

      <section className="grid min-w-0 gap-3 p-5 md:grid-cols-3">
        <div className="min-w-0 rounded-md border border-border bg-muted/30 p-3">
          <p className="text-xs font-semibold uppercase text-muted-foreground">
            Attendees
          </p>
          <p className="mt-1 text-lg font-semibold text-foreground">
            {attendeeCount ?? "Not set"}
          </p>
        </div>
        <div className="min-w-0 rounded-md border border-border bg-muted/30 p-3">
          <p className="text-xs font-semibold uppercase text-muted-foreground">
            Planning budget
          </p>
          <p className="mt-1 break-words text-lg font-semibold text-foreground">
            {planningBudget === null ? "Not set" : formatCurrency(planningBudget)}
          </p>
        </div>
        <div className="min-w-0 rounded-md border border-border bg-muted/30 p-3">
          <p className="text-xs font-semibold uppercase text-muted-foreground">
            Lock criteria
          </p>
          <p className="mt-1 text-lg font-semibold text-foreground">
            {snapshot?.lockReadiness.lockable || isLocked ? "Met" : "Open"}
          </p>
        </div>
      </section>

      {supportingReasons.length > 0 ? (
        <section className="border-t border-border bg-muted/20 p-5">
          <p className="text-xs font-semibold uppercase text-muted-foreground">
            Before locking
          </p>
          <div className="mt-3 grid gap-2">
            {supportingReasons.map((reason) => (
              <div
                className="flex gap-2 rounded-md border border-border bg-card p-3 text-sm"
                key={reason}
              >
                <Icon
                  className="mt-0.5 text-warning"
                  name="AlertTriangle"
                  size={16}
                />
                <p className="text-muted-foreground">{reason}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </Card>
  );
}
