"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card } from "@eventorch/ui/components/card";
import { Progress } from "@eventorch/ui/components/progress";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import Link from "next/link";
import type { EventBlueprint } from "../../types/orchestration";
import type { PlanningSnapshot } from "../../types/planning-snapshot";
import { formatCurrency } from "../orchestration-dashboard/helpers";

type ChecklistStatus = "complete" | "pending" | "attention" | "checking" | "skipped";

export interface PlanningChecklistItem {
  readonly id: string;
  readonly label: string;
  readonly detail: string;
  readonly status: ChecklistStatus;
  readonly href: string;
}

interface ChecklistSource {
  readonly blueprint: EventBlueprint;
  readonly basePath: string;
  readonly snapshot?: PlanningSnapshot;
  readonly isSnapshotLoading: boolean;
  readonly isSnapshotError: boolean;
}

const statusMeta: Record<
  ChecklistStatus,
  {
    readonly badge: "success" | "warning" | "danger" | "info" | "outline";
    readonly icon: "CheckCircle2" | "Circle" | "AlertTriangle" | "Loader2";
    readonly label: string;
    readonly tone: string;
  }
> = {
  complete: {
    badge: "success",
    icon: "CheckCircle2",
    label: "Done",
    tone: "text-success",
  },
  pending: {
    badge: "outline",
    icon: "Circle",
    label: "Pending",
    tone: "text-muted-foreground",
  },
  attention: {
    badge: "danger",
    icon: "AlertTriangle",
    label: "Attention",
    tone: "text-danger",
  },
  checking: {
    badge: "info",
    icon: "Loader2",
    label: "Checking",
    tone: "text-info",
  },
  skipped: {
    badge: "info",
    icon: "CheckCircle2",
    label: "Not needed",
    tone: "text-info",
  },
};

const hasEventBasics = (blueprint: EventBlueprint): boolean =>
  Boolean(blueprint.name.trim()) &&
  !blueprint.fallbackFields.includes("dateRange") &&
  !blueprint.fallbackFields.includes("venue");

function plural(count: number, singular: string, pluralValue = `${singular}s`) {
  return count === 1 ? singular : pluralValue;
}

function serviceActionCount(snapshot: PlanningSnapshot | undefined) {
  return snapshot?.services.filter((service) => !service.serviceReady).length ?? 0;
}

function firstPlannerReason(snapshot: PlanningSnapshot | undefined) {
  return snapshot?.lockReadiness.reasons[0] ?? null;
}

function plannerReasonText(reason: string | null) {
  if (!reason) return null;
  return reason
    .replace("planner action", "planner decision")
    .replace("service dependency graph", "service order")
    .replace("dependency graph", "service order")
    .replace("graph", "service order")
    .replace("blocked", "held up");
}

export function createPlanningChecklistItems({
  blueprint,
  basePath,
  snapshot,
  isSnapshotLoading,
  isSnapshotError,
}: ChecklistSource): readonly PlanningChecklistItem[] {
  const basicsReady = hasEventBasics(blueprint);
  const totalServices = snapshot?.readiness.totalServices ?? 0;
  const readyServices = snapshot?.readiness.serviceReadyServices ?? 0;
  const servicesNeedingAction = serviceActionCount(snapshot);
  const activeBlockers = snapshot?.readiness.blockedServices ?? 0;
  const serviceOrderValid = snapshot?.readiness.graphValid ?? false;
  const hasServiceOrder = (snapshot?.dependencies.length ?? 0) > 0;
  const firstReason = plannerReasonText(firstPlannerReason(snapshot));
  const budgetStatus = snapshot?.budgetStatus;

  return [
    {
      id: "event-details",
      label: "Event details",
      detail: basicsReady
        ? "The event name, date, and venue are in place."
        : "Add the missing date or venue details before the plan can move forward.",
      status: basicsReady ? "complete" : "pending",
      href: basePath,
    },
    {
      id: "service-plan",
      label: "Service plan",
      detail: isSnapshotError
        ? "The service plan could not be checked."
        : isSnapshotLoading
          ? "Checking the services in this plan."
          : totalServices > 0
            ? `${totalServices} ${plural(totalServices, "service")} in this plan.`
            : "Add the services needed for this event.",
      status: isSnapshotError
        ? "attention"
        : isSnapshotLoading
          ? "checking"
          : totalServices > 0
            ? "complete"
            : "pending",
      href: `${basePath}/services`,
    },
    {
      id: "service-readiness",
      label: "Service readiness",
      detail: isSnapshotError
        ? "Service readiness could not be checked."
        : isSnapshotLoading
          ? "Checking which services are ready."
          : totalServices === 0
            ? "Add services before readiness can be checked."
            : servicesNeedingAction === 0
              ? "Every service is ready for coordination."
              : `${readyServices}/${totalServices} ready. ${servicesNeedingAction} ${plural(
                  servicesNeedingAction,
                  "service",
                )} still need a planner decision.`,
      status: isSnapshotError
        ? "attention"
        : isSnapshotLoading
          ? "checking"
          : totalServices === 0
            ? "pending"
            : servicesNeedingAction === 0
              ? "complete"
              : "attention",
      href: `${basePath}/services`,
    },
    {
      id: "service-order",
      label: "Service order",
      detail: isSnapshotError
        ? "The service order could not be checked."
        : isSnapshotLoading
          ? "Checking what has to be ready first."
          : totalServices < 2
            ? "Service order is not needed until the plan has more than one service."
            : !serviceOrderValid
              ? "The service order has a loop. Adjust one connection before moving forward."
              : activeBlockers > 0
                ? `${activeBlockers} ${plural(activeBlockers, "service")} still held up by another service.`
                : hasServiceOrder
                  ? "Service order is clear. Nothing is currently holding progress."
                  : "Connect services that must happen in a specific order.",
      status: isSnapshotError
        ? "attention"
        : isSnapshotLoading
          ? "checking"
          : totalServices < 2
            ? "skipped"
            : !serviceOrderValid || activeBlockers > 0
              ? "attention"
              : hasServiceOrder
                ? "complete"
                : "pending",
      href: `${basePath}/dependencies`,
    },
    {
      id: "budget-fit",
      label: "Budget fit",
      detail: isSnapshotError
        ? "Budget fit could not be checked."
        : isSnapshotLoading
          ? "Checking planned service budgets."
          : !budgetStatus
            ? "Budget status has not loaded yet."
          : budgetStatus?.planningBudget === null
            ? "Set a planning budget before handoff."
            : budgetStatus?.overBudget
              ? `Planned services exceed budget by ${formatCurrency(
                  budgetStatus.overBudgetAmount,
                )}.`
              : "Planned service budgets fit inside the planning budget.",
      status: isSnapshotError
        ? "attention"
        : isSnapshotLoading
          ? "checking"
          : !budgetStatus
            ? "pending"
          : budgetStatus?.planningBudget === null || budgetStatus?.overBudget
            ? "attention"
            : "complete",
      href: `${basePath}/budget`,
    },
    {
      id: "coordination-readiness",
      label: "Ready for coordination",
      detail: isSnapshotError
        ? "Readiness could not be checked."
        : isSnapshotLoading
          ? "Checking whether this plan is ready for coordination."
          : snapshot?.lockReadiness.status === "LOCKED"
            ? "This plan has already moved to coordination."
            : snapshot?.lockReadiness.lockable
              ? "This plan is ready to hand over for coordination."
              : firstReason ?? "Finish the open planner decisions before handover.",
      status: isSnapshotError
        ? "attention"
        : isSnapshotLoading
          ? "checking"
          : snapshot?.lockReadiness.status === "LOCKED" ||
              snapshot?.lockReadiness.lockable
            ? "complete"
            : "pending",
      href: `${basePath}/graph`,
    },
  ];
}

export function getPrimaryPlanningAction(
  items: readonly PlanningChecklistItem[],
): PlanningChecklistItem | undefined {
  return (
    items.find((item) => item.status === "attention") ??
    items.find((item) => item.status === "pending")
  );
}

export function PlanningSetupChecklist({
  items,
}: {
  readonly items: readonly PlanningChecklistItem[];
}) {
  const completeCount = items.filter(
    (item) => item.status === "complete" || item.status === "skipped",
  ).length;
  const checkingCount = items.filter((item) => item.status === "checking").length;
  const attentionCount = items.filter((item) => item.status === "attention").length;
  const completion = items.length > 0 ? Math.round((completeCount / items.length) * 100) : 0;
  const primaryAction = getPrimaryPlanningAction(items);
  const headerVariant =
    attentionCount > 0 ? "danger" : completion === 100 ? "success" : "warning";
  const headerLabel =
    checkingCount > 0
      ? "Checking"
      : attentionCount > 0
        ? "Needs attention"
        : completion === 100
          ? "Ready"
          : "In progress";

  return (
    <Card className="h-fit min-w-0 overflow-hidden p-0">
      <header className="border-b border-border p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Plan readiness
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {primaryAction
                ? `Next: ${primaryAction.label.toLowerCase()}.`
                : "This plan is ready for coordination."}
            </p>
          </div>
          <Badge className="px-3 py-1" variant={headerVariant}>
            {headerLabel}
          </Badge>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
          <Progress className="h-3" value={completion} />
          <p className="font-mono text-sm text-muted-foreground">
            {completeCount}/{items.length}
          </p>
        </div>
      </header>

      <div className="max-h-80 divide-y divide-border overflow-auto">
        {items.map((item) => {
          const meta = statusMeta[item.status];

          return (
            <div
              className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
              key={item.id}
            >
              <div className="flex min-w-0 gap-3">
                <Icon
                  className={cn("mt-0.5 shrink-0", meta.tone, {
                    "animate-spin": item.status === "checking",
                  })}
                  name={meta.icon}
                  size={18}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-foreground">
                      {item.label}
                    </p>
                    <Badge className="px-3 py-1" variant={meta.badge}>
                      {meta.label}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {item.detail}
                  </p>
                </div>
              </div>
              <Button
                asChild
                className="justify-self-start sm:justify-self-end"
                size="sm"
                variant="outline"
              >
                <Link href={item.href}>
                  Open
                  <Icon name="ChevronRight" size={14} />
                </Link>
              </Button>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
