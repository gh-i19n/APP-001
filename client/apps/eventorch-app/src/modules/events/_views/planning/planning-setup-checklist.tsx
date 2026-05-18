"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card } from "@eventorch/ui/components/card";
import { Progress } from "@eventorch/ui/components/progress";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import Link from "next/link";
import type { BudgetSummary } from "../../services/planning-budget.service";
import type { DependencyApiItem } from "../../services/dependencies.service";
import type { ServiceApiItem } from "../../services/services.service";
import type {
  BlueprintReviewItem,
  EventBlueprint,
  PlanningRisk,
} from "../../types/orchestration";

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
  readonly services?: readonly ServiceApiItem[];
  readonly dependencies?: readonly DependencyApiItem[];
  readonly budget?: BudgetSummary;
  readonly risks?: readonly PlanningRisk[];
  readonly reviewItems?: readonly BlueprintReviewItem[];
  readonly isLoading: {
    readonly services: boolean;
    readonly dependencies: boolean;
    readonly budget: boolean;
    readonly risks: boolean;
    readonly review: boolean;
  };
  readonly isError: {
    readonly services: boolean;
    readonly dependencies: boolean;
    readonly budget: boolean;
    readonly risks: boolean;
    readonly review: boolean;
  };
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

const hasProvider = (service: ServiceApiItem): boolean =>
  Boolean(service.providerId || service.providerName?.trim());

const hasPlannedBudget = (service: ServiceApiItem): boolean =>
  typeof service.budgetPlanned === "number" && service.budgetPlanned > 0;

const hasEventBasics = (blueprint: EventBlueprint): boolean =>
  Boolean(blueprint.name.trim()) &&
  !blueprint.fallbackFields.includes("dateRange") &&
  !blueprint.fallbackFields.includes("venue");

export function createPlanningChecklistItems({
  blueprint,
  basePath,
  services,
  dependencies,
  budget,
  risks,
  reviewItems,
  isLoading,
  isError,
}: ChecklistSource): readonly PlanningChecklistItem[] {
  const serviceList = services ?? [];
  const dependencyList = dependencies ?? [];
  const riskList = risks ?? [];
  const reviewList = reviewItems ?? [];
  const highRiskCount = riskList.filter(
    (risk) => risk.severity === "critical" || risk.severity === "high",
  ).length;
  const unassignedCount = serviceList.filter((service) => !hasProvider(service)).length;
  const unbudgetedCount = serviceList.filter((service) => !hasPlannedBudget(service)).length;
  const failedReviewCount = reviewList.filter((item) => !item.passed).length;
  const basicsReady = hasEventBasics(blueprint);

  return [
    {
      id: "event-basics",
      label: "Event basics",
      detail: basicsReady
        ? "Name, dates, and venue are present."
        : "Add the missing event date or venue details.",
      status: basicsReady ? "complete" : "pending",
      href: basePath,
    },
    {
      id: "services",
      label: "Service plan",
      detail: isError.services
        ? "Services could not be verified."
        : isLoading.services
          ? "Checking service plan."
          : serviceList.length > 0
            ? `${serviceList.length} services are defined.`
            : "Add at least one service to start the blueprint.",
      status: isError.services
        ? "attention"
        : isLoading.services
          ? "checking"
          : serviceList.length > 0
            ? "complete"
            : "pending",
      href: `${basePath}/services`,
    },
    {
      id: "service-timing",
      label: "Timing coverage",
      detail: isError.services
        ? "Service timing could not be verified."
        : isLoading.services
          ? "Checking timing classes."
          : serviceList.length === 0
            ? "Add services before timing can be assessed."
            : "Every service has a timing class.",
      status: isError.services
        ? "attention"
        : isLoading.services
          ? "checking"
          : serviceList.length > 0
            ? "complete"
            : "pending",
      href: `${basePath}/services`,
    },
    {
      id: "providers",
      label: "Provider assignment",
      detail: isError.services
        ? "Provider assignments could not be verified."
        : isLoading.services
          ? "Checking provider coverage."
          : serviceList.length === 0
            ? "Add services before assigning providers."
            : unassignedCount === 0
              ? "All services have providers."
              : `${unassignedCount} services need providers.`,
      status: isError.services
        ? "attention"
        : isLoading.services
          ? "checking"
          : serviceList.length === 0
            ? "pending"
            : unassignedCount === 0
              ? "complete"
              : "attention",
      href: `${basePath}/services`,
    },
    {
      id: "dependencies",
      label: "Dependency map",
      detail: isError.dependencies
        ? "Dependencies could not be verified."
        : isLoading.dependencies
          ? "Checking dependency map."
          : serviceList.length < 2
            ? "Dependencies are not needed until multiple services exist."
            : dependencyList.length > 0
              ? `${dependencyList.length} service dependencies are wired.`
              : "Connect dependent services before locking the blueprint.",
      status: isError.dependencies
        ? "attention"
        : isLoading.dependencies
          ? "checking"
          : serviceList.length < 2
            ? "skipped"
            : dependencyList.length > 0
              ? "complete"
              : "pending",
      href: `${basePath}/dependencies`,
    },
    {
      id: "budget",
      label: "Budget coverage",
      detail: isError.budget
        ? "Budget could not be verified."
        : isLoading.budget
          ? "Checking budget coverage."
          : serviceList.length === 0
            ? "Add services before budget can be assessed."
            : unbudgetedCount === 0
              ? `${budget?.lines.length ?? serviceList.length} services have planned budget.`
              : `${unbudgetedCount} services need planned budget.`,
      status: isError.budget
        ? "attention"
        : isLoading.budget
          ? "checking"
          : serviceList.length === 0
            ? "pending"
            : unbudgetedCount === 0
              ? "complete"
              : "attention",
      href: `${basePath}/budget`,
    },
    {
      id: "risks",
      label: "Risk scan",
      detail: isError.risks
        ? "Risks could not be verified."
        : isLoading.risks
          ? "Checking risks."
          : highRiskCount === 0
            ? "No critical or high risks are open."
            : `${highRiskCount} critical or high risks need attention.`,
      status: isError.risks
        ? "attention"
        : isLoading.risks
          ? "checking"
          : highRiskCount === 0
            ? "complete"
            : "attention",
      href: `${basePath}/risks`,
    },
    {
      id: "review",
      label: "Blueprint review",
      detail: isError.review
        ? "Review state could not be verified."
        : isLoading.review
          ? "Checking review results."
          : reviewList.length === 0
            ? "Run blueprint review once the plan is populated."
            : failedReviewCount === 0
              ? "All review checks pass."
              : `${failedReviewCount} review checks still fail.`,
      status: isError.review
        ? "attention"
        : isLoading.review
          ? "checking"
          : reviewList.length > 0 && failedReviewCount === 0
            ? "complete"
            : "pending",
      href: `${basePath}/review`,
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
    <Card className="overflow-hidden p-8">
      <header className="border-b border-border p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Setup readiness
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {primaryAction
                ? `Next: ${primaryAction.label.toLowerCase()}.`
                : "All planning checks are satisfied."}
            </p>
          </div>
          <Badge className="px-3 py-1" variant={headerVariant}>
            {headerLabel}
          </Badge>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
          <Progress className="h-1.5" value={completion} />
          <p className="font-mono text-sm text-muted-foreground">
            {completeCount}/{items.length}
          </p>
        </div>
      </header>

      <div className="divide-y divide-border overflow-auto h-80">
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
              <Button asChild size="sm" variant="outline">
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
