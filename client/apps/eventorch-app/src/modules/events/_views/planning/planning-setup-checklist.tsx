"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card } from "@eventorch/ui/components/card";
import { Progress } from "@eventorch/ui/components/progress";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import Link from "next/link";
import type {
  PlanReadinessRuleType,
  PlanningSnapshot,
  PlanningSnapshotLockReadinessReason,
} from "../../types/planning-snapshot";
import { formatCurrency } from "../orchestration-dashboard/helpers";

type ChecklistStatus = "complete" | "pending" | "attention" | "checking" | "skipped";

export interface PlanningChecklistItem {
  readonly id: PlanReadinessRuleType;
  readonly label: string;
  readonly detail: string;
  readonly status: ChecklistStatus;
  readonly href: string;
}

interface ChecklistSource {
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

const ruleLabels: Record<PlanReadinessRuleType, string> = {
  EVENT_BRIEF_COMPLETE: "Event brief",
  AT_LEAST_ONE_PLANNED_SERVICE: "Planned services",
  DEPENDENCY_GRAPH_VALID: "Service order",
  BUDGET_WITHIN_PLAN: "Budget fit",
  PLANNER_APPROVED: "Planner approval",
};

const ruleHref = (
  basePath: string,
  rule: PlanReadinessRuleType,
): string => {
  if (rule === "EVENT_BRIEF_COMPLETE") return basePath;
  if (rule === "AT_LEAST_ONE_PLANNED_SERVICE") return `${basePath}/services`;
  if (rule === "DEPENDENCY_GRAPH_VALID") return `${basePath}/dependencies`;
  if (rule === "BUDGET_WITHIN_PLAN") return `${basePath}/budget`;
  return `${basePath}/lock`;
};

function reasonFor(
  snapshot: PlanningSnapshot | undefined,
  rule: PlanReadinessRuleType,
): PlanningSnapshotLockReadinessReason | undefined {
  return snapshot?.lockReadiness.reasons.find(
    (reason) => reason.ruleType === rule,
  );
}

function missingBriefFields(snapshot: PlanningSnapshot | undefined): string[] {
  const missing: string[] = [];
  const eventPlan = snapshot?.eventPlan;
  if (!eventPlan) return missing;
  if (!eventPlan.eventType) missing.push("event type");
  if (eventPlan.attendeeCount == null) missing.push("attendees");
  if (eventPlan.planningBudget == null) missing.push("planning budget");
  return missing;
}

export function createPlanningChecklistItems({
  basePath,
  snapshot,
  isSnapshotLoading,
  isSnapshotError,
}: ChecklistSource): readonly PlanningChecklistItem[] {
  const isLocked = snapshot?.lockReadiness.status === "LOCKED";
  const totalServices = snapshot?.readiness.totalServices ?? 0;
  const serviceOrderValid = snapshot?.readiness.graphValid ?? false;
  const dependencyCount = snapshot?.dependencies.length ?? 0;
  const budgetStatus = snapshot?.budgetStatus;

  const briefReason = reasonFor(snapshot, "EVENT_BRIEF_COMPLETE");
  const servicesReason = reasonFor(snapshot, "AT_LEAST_ONE_PLANNED_SERVICE");
  const graphReason = reasonFor(snapshot, "DEPENDENCY_GRAPH_VALID");
  const budgetReason = reasonFor(snapshot, "BUDGET_WITHIN_PLAN");

  const errorOrLoading = (
    error: ChecklistStatus,
    loading: ChecklistStatus,
    next: ChecklistStatus,
  ): ChecklistStatus => {
    if (isSnapshotError) return error;
    if (isSnapshotLoading) return loading;
    return next;
  };

  const briefMissing = missingBriefFields(snapshot);
  const briefDetail = isSnapshotError
    ? "The event brief could not be checked."
    : isSnapshotLoading
      ? "Checking the event brief."
      : briefReason
        ? briefMissing.length > 0
          ? `Add the missing details: ${briefMissing.join(", ")}.`
          : briefReason.message
        : "Event brief is complete.";

  const servicesDetail = isSnapshotError
    ? "Planned services could not be checked."
    : isSnapshotLoading
      ? "Checking planned services."
      : servicesReason
        ? servicesReason.message
        : `${totalServices} planned ${totalServices === 1 ? "service" : "services"}.`;

  const graphDetail = isSnapshotError
    ? "The service order could not be checked."
    : isSnapshotLoading
      ? "Checking the dependency graph."
      : totalServices < 2 && dependencyCount === 0
        ? "Service order is not needed until the plan has more than one service."
        : graphReason
          ? graphReason.message
          : "Dependency graph is acyclic and every edge has a reason.";

  const budgetDetail = isSnapshotError
    ? "Budget fit could not be checked."
    : isSnapshotLoading
      ? "Checking the planning budget."
      : budgetStatus?.planningBudget == null
        ? "Set a planning budget before locking."
        : budgetStatus.overBudget
          ? `Planned services exceed budget by ${formatCurrency(budgetStatus.overBudgetAmount)}. Acknowledge the override from the lock view.`
          : "Planned spend fits inside the planning budget.";

  const approvalDetail = isSnapshotError
    ? "Planner approval state could not be checked."
    : isSnapshotLoading
      ? "Checking planner approval."
      : isLocked
        ? "Plan is locked. Approval recorded."
        : "Approve the plan from the lock view to finalize handoff.";

  const briefStatus: ChecklistStatus = errorOrLoading(
    "attention",
    "checking",
    briefReason ? "attention" : "complete",
  );

  const servicesStatus: ChecklistStatus = errorOrLoading(
    "attention",
    "checking",
    servicesReason ? "pending" : "complete",
  );

  const graphStatus: ChecklistStatus = errorOrLoading(
    "attention",
    "checking",
    totalServices < 2 && dependencyCount === 0
      ? "skipped"
      : graphReason
        ? !serviceOrderValid
          ? "attention"
          : "pending"
        : "complete",
  );

  const budgetStatusValue: ChecklistStatus = errorOrLoading(
    "attention",
    "checking",
    budgetReason
      ? budgetStatus?.overBudget
        ? "attention"
        : "pending"
      : "complete",
  );

  const approvalStatus: ChecklistStatus = errorOrLoading(
    "attention",
    "checking",
    isLocked ? "complete" : "pending",
  );

  return [
    {
      id: "EVENT_BRIEF_COMPLETE",
      label: ruleLabels.EVENT_BRIEF_COMPLETE,
      detail: briefDetail,
      status: briefStatus,
      href: ruleHref(basePath, "EVENT_BRIEF_COMPLETE"),
    },
    {
      id: "AT_LEAST_ONE_PLANNED_SERVICE",
      label: ruleLabels.AT_LEAST_ONE_PLANNED_SERVICE,
      detail: servicesDetail,
      status: servicesStatus,
      href: ruleHref(basePath, "AT_LEAST_ONE_PLANNED_SERVICE"),
    },
    {
      id: "DEPENDENCY_GRAPH_VALID",
      label: ruleLabels.DEPENDENCY_GRAPH_VALID,
      detail: graphDetail,
      status: graphStatus,
      href: ruleHref(basePath, "DEPENDENCY_GRAPH_VALID"),
    },
    {
      id: "BUDGET_WITHIN_PLAN",
      label: ruleLabels.BUDGET_WITHIN_PLAN,
      detail: budgetDetail,
      status: budgetStatusValue,
      href: ruleHref(basePath, "BUDGET_WITHIN_PLAN"),
    },
    {
      id: "PLANNER_APPROVED",
      label: ruleLabels.PLANNER_APPROVED,
      detail: approvalDetail,
      status: approvalStatus,
      href: ruleHref(basePath, "PLANNER_APPROVED"),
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
                : "This plan is ready to lock."}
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
