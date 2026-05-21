"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@eventorch/ui/components/tabs";
import { ThemeSwitcher } from "@eventorch/ui/components/theme-switcher";
import { TooltipProvider } from "@eventorch/ui/components/tooltip";
import { useIsMobile } from "@eventorch/ui/hooks";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { Connection } from "@xyflow/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";

import {
  useAddPlanningDependencyMutation,
  useChangePlanningServiceStatusMutation,
  useLockPlanningSnapshotMutation,
  usePlanningSnapshot,
  useRemovePlanningDependencyMutation,
} from "../../hooks/use-planning-snapshot";
import {
  dependencyTypeLabel,
  blockingLabel,
  criticalLabel,
  lagLabel,
} from "../../lib/dependency-labels";
import type {
  PlanningGraphMode,
  DependencyType,
  ServiceStatus,
} from "../../types/orchestration";
import type {
  PlanningSnapshot,
  PlanningSnapshotWarning,
} from "../../types/planning-snapshot";
import type { GraphFocusMode } from "./planning-react-flow-graph";
import { PlanningReactFlowGraph } from "./planning-react-flow-graph";
import { DependencyConnectDialog } from "./dependency-connect-dialog";

interface GraphViewProperties {
  readonly mode: PlanningGraphMode;
}

type PanelSelection =
  | { readonly type: "review" }
  | { readonly type: "service"; readonly id: string }
  | { readonly type: "dependency"; readonly id: string };

type DisplayTone = PlanningSnapshot["services"][number]["display"]["tone"];
type ServiceStatusAction = {
  readonly status: ServiceStatus;
  readonly label: string;
  readonly icon: Parameters<typeof Icon>[0]["name"];
  readonly variant: "primary" | "outline" | "destructiveOutline";
};
type ReviewQueueItem = {
  readonly id: string;
  readonly label: string;
  readonly action: string;
  readonly tone: DisplayTone;
  readonly href?: string;
};
type MobileView = "review" | "graph";

const focusModes: ReadonlyArray<{
  readonly value: GraphFocusMode;
  readonly label: string;
  readonly icon: Parameters<typeof Icon>[0]["name"];
  readonly activeClassName: string;
}> = [
  {
    value: "all",
    label: "All",
    icon: "LayoutDashboard",
    activeClassName: "border-primary bg-primary text-primary-foreground",
  },
  {
    value: "blocked",
    label: "Blocked",
    icon: "AlertTriangle",
    activeClassName: "border-danger bg-danger-50 text-danger",
  },
  {
    value: "critical",
    label: "Critical",
    icon: "AlertCircle",
    activeClassName: "border-danger bg-danger-50 text-danger",
  },
  {
    value: "independent",
    label: "Independent",
    icon: "Circle",
    activeClassName: "border-warning bg-warning-50 text-warning",
  },
  {
    value: "ready",
    label: "Ready",
    icon: "CheckCircle2",
    activeClassName: "border-success bg-success-50 text-success",
  },
];

const titleMap: Record<PlanningGraphMode, string> = {
  freeform: "Free canvas",
  provider: "Service readiness",
  timing: "Timeline lanes",
};

const modeLinks: ReadonlyArray<{
  readonly mode: PlanningGraphMode;
  readonly label: string;
  readonly href: (eventId: string) => string;
}> = [
  {
    mode: "timing",
    label: "Timeline",
    href: (eventId) => `/events/${eventId}/planning/graph`,
  },
  {
    mode: "freeform",
    label: "Canvas",
    href: (eventId) => `/events/${eventId}/planning/graph/freeform`,
  },
  {
    mode: "provider",
    label: "Readiness",
    href: (eventId) => `/events/${eventId}/planning/graph/providers`,
  },
];

function warningVariant(warning: PlanningSnapshotWarning) {
  if (warning.severity === "CRITICAL") return "danger";
  if (warning.severity === "WARNING") return "warning";
  return "info";
}

function displayVariant(tone: DisplayTone) {
  if (tone === "danger") return "danger";
  if (tone === "warning") return "warning";
  if (tone === "info") return "info";
  return "success";
}

function serviceStatusActions(
  service: PlanningSnapshot["services"][number],
): readonly ServiceStatusAction[] {
  const actions: ServiceStatusAction[] = [];

  if (service.canConfirm) {
    actions.push({
      status: "CONFIRMED",
      label: "Confirm",
      icon: "CheckCircle2",
      variant: "primary",
    });
  }

  if (service.status === "CONFIRMED") {
    actions.push({
      status: "IN_PROGRESS",
      label: "Start work",
      icon: "Play",
      variant: "primary",
    });
  }

  if (service.status === "IN_PROGRESS") {
    actions.push({
      status: "COMPLETED",
      label: "Complete",
      icon: "CheckCircle2",
      variant: "primary",
    });
  }

  if (service.status !== "BLOCKED" && service.status !== "COMPLETED") {
    actions.push({
      status: "BLOCKED",
      label: "Mark blocked",
      icon: "AlertTriangle",
      variant: "destructiveOutline",
    });
  }

  return actions;
}

function GraphLoadingState() {
  return (
    <div className="flex size-full flex-col gap-4 bg-background p-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-10 w-64" />
      </div>
      <Skeleton className="min-h-0 flex-1 rounded-lg" />
    </div>
  );
}

function GraphEmptyState() {
  return (
    <div className="flex size-full items-center justify-center bg-muted/20 p-8">
      <Empty className="max-w-lg border border-dashed bg-card">
        <EmptyHeader>
          <EmptyTitle>No service graph yet</EmptyTitle>
          <EmptyDescription>
            Add services to this event plan before connecting dependencies.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  );
}

function ReadinessPanel({ snapshot }: { readonly snapshot: PlanningSnapshot }) {
  return (
    <div className="grid grid-cols-2 border-y border-border">
      <div className="border-b border-r border-border p-3">
        <p className="text-[0.68rem] font-semibold uppercase text-muted-foreground">
          Service-ready
        </p>
        <p className="mt-1 text-lg font-semibold text-foreground">
          {snapshot.readiness.serviceReadyPercentage}%
        </p>
      </div>
      <div className="border-b border-border p-3">
        <p className="text-[0.68rem] font-semibold uppercase text-muted-foreground">
          Services
        </p>
        <p className="mt-1 text-lg font-semibold text-foreground">
          {snapshot.readiness.serviceReadyServices}/
          {snapshot.readiness.totalServices}
        </p>
      </div>
      <div className="border-r border-border p-3">
        <p className="text-[0.68rem] font-semibold uppercase text-muted-foreground">
          Blocked
        </p>
        <p className="mt-1 text-lg font-semibold text-foreground">
          {snapshot.readiness.blockedServices}
        </p>
      </div>
      <div className="p-3">
        <p className="text-[0.68rem] font-semibold uppercase text-muted-foreground">
          Graph
        </p>
        <p className="mt-1 text-lg font-semibold text-foreground">
          {snapshot.readiness.graphValid ? "Valid" : "Invalid"}
        </p>
      </div>
    </div>
  );
}

function planVerdict(snapshot: PlanningSnapshot) {
  if (snapshot.lockReadiness.status === "LOCKED") {
    return {
      label: "Plan locked",
      tone: "success" as const,
      summary: "This plan is locked and ready for coordination.",
    };
  }
  if (snapshot.lockReadiness.lockable) {
    return {
      label: "Ready to lock",
      tone: "success" as const,
      summary: "All services are ready, the graph is valid, and blockers are clear.",
    };
  }
  if (!snapshot.readiness.graphValid) {
    return {
      label: "Review graph structure",
      tone: "danger" as const,
      summary: "The dependency graph needs cleanup before this plan can be reviewed.",
    };
  }
  if (snapshot.readiness.blockedServices > 0) {
    return {
      label: "Needs planner attention",
      tone: "warning" as const,
      summary: `${snapshot.readiness.blockedServices} service${
        snapshot.readiness.blockedServices === 1 ? "" : "s"
      } need action before coordination can move forward.`,
    };
  }
  if (snapshot.readiness.serviceReadyPercentage < 100) {
    return {
      label: "Almost ready",
      tone: "info" as const,
      summary: "Some services still need ownership or confirmation.",
    };
  }
  return {
    label: "Ready for coordination",
    tone: "success" as const,
    summary: "All services are ready and the graph is valid.",
  };
}

function ReviewQueue({ snapshot }: { readonly snapshot: PlanningSnapshot }) {
  const serviceActions: ReviewQueueItem[] = snapshot.services
    .filter((service) => service.display.action)
    .map((service) => ({
      id: service.id,
      label: service.label,
      action: service.display.action ?? service.display.summary,
      tone: service.display.tone,
      href: `/events/${snapshot.eventPlan.id}/planning/services/${service.id}`,
    }));
  const warningActions: ReviewQueueItem[] = snapshot.warnings
    .filter((warning) => warning.action && !warning.serviceId)
    .map((warning) => ({
      id: `${warning.severity}-${warning.message}`,
      label: warning.message,
      action: warning.action ?? warning.message,
      tone: warning.severity === "CRITICAL" ? "danger" : "warning",
    }));
  const actions = [...serviceActions, ...warningActions].slice(0, 5);

  if (actions.length === 0) {
    return (
      <div className="border-y border-border bg-success-50 p-3 text-xs text-success">
        No review actions in the current snapshot.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {actions.map((item, index) => {
        const content = (
          <div className="border-b border-border bg-card p-3 text-xs transition-colors hover:bg-muted">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-foreground">
                  {index + 1}. {item.action}
                </p>
                <p className="mt-1 line-clamp-2 text-[0.7rem] text-muted-foreground">
                  {item.label}
                </p>
              </div>
              <Badge variant={displayVariant(item.tone)}>Action</Badge>
            </div>
          </div>
        );

        return item.href ? (
          <Link href={item.href} key={item.id}>
            {content}
          </Link>
        ) : (
          <div key={item.id}>{content}</div>
        );
      })}
    </div>
  );
}

function LockReadinessPanel({
  isLocking,
  onLockPlan,
  snapshot,
}: {
  readonly isLocking: boolean;
  readonly onLockPlan: () => void;
  readonly snapshot: PlanningSnapshot;
}) {
  const readiness = snapshot.lockReadiness;
  const statusLabel =
    readiness.status === "LOCKED"
      ? "Locked"
      : readiness.lockable
        ? "Ready"
        : "Not ready";
  const statusTone =
    readiness.status === "LOCKED" || readiness.lockable
      ? "success"
      : "warning";

  return (
    <section className="border-b border-border">
      <div className="flex items-start justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Icon name="CheckCircle2" size={16} />
            <h2 className="text-xs font-semibold uppercase text-foreground">
              Lock readiness
            </h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {readiness.lockable
              ? "This plan meets the lock criteria."
              : "The plan needs a little more review before it can be locked."}
          </p>
        </div>
        <Badge variant={statusTone}>{statusLabel}</Badge>
      </div>

      {readiness.reasons.length > 0 ? (
        <div className="border-t border-border bg-card p-3 text-xs">
          <p className="font-semibold text-foreground">Before locking</p>
          <div className="mt-2 space-y-1 text-muted-foreground">
            {readiness.reasons.map((reason) => (
              <p key={reason}>{reason}</p>
            ))}
          </div>
        </div>
      ) : null}

      {readiness.requiredActions.length > 0 ? (
        <div className="border-t border-border bg-card p-3 text-xs">
          <p className="font-semibold text-foreground">Next actions</p>
          <div className="mt-2 space-y-1 text-muted-foreground">
            {readiness.requiredActions.slice(0, 4).map((action) => (
              <p key={`${action.type}-${action.serviceId ?? action.dependencyId ?? action.label}`}>
                {action.label}
              </p>
            ))}
          </div>
        </div>
      ) : null}

      {readiness.lockable ? (
        <div className="border-t border-border bg-card p-3">
          <Button
            className="w-full"
            disabled={isLocking}
            onClick={onLockPlan}
            size="sm"
          >
            <Icon name="CheckCircle2" size={16} />
            {isLocking ? "Locking plan" : "Lock plan"}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

function WarningPanel({
  warnings,
}: {
  readonly warnings: readonly PlanningSnapshotWarning[];
}) {
  if (warnings.length === 0) {
    return (
      <div className="border-y border-border bg-success-50 p-3 text-xs text-success">
        No planning warnings in the current snapshot.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {warnings.map((warning) => (
        <div
          className="border-b border-border bg-card p-3 text-xs"
          key={`${warning.severity}-${warning.message}`}
        >
          <Badge variant={warningVariant(warning)}>{warning.severity}</Badge>
          <p className="mt-2 text-muted-foreground">{warning.message}</p>
          {warning.action ? (
            <p className="mt-2 font-semibold text-foreground">
              Resolve: {warning.action}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function SnapshotPanel({
  isLocking,
  onLockPlan,
  snapshot,
}: {
  readonly isLocking: boolean;
  readonly onLockPlan: () => void;
  readonly snapshot: PlanningSnapshot;
}) {
  const verdict = planVerdict(snapshot);

  return (
    <div className="h-full overflow-y-auto">
      <div>
        <section className="border-b border-border bg-transparent p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[0.68rem] font-semibold uppercase text-muted-foreground">
                Planning review
              </p>
              <h2 className="mt-1 text-sm font-semibold text-foreground">
                {verdict.label}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {verdict.summary}
              </p>
            </div>
            <Badge variant={displayVariant(verdict.tone)}>
              {snapshot.readiness.serviceReadyPercentage}%
            </Badge>
          </div>
        </section>

        <ReadinessPanel snapshot={snapshot} />

        <LockReadinessPanel
          isLocking={isLocking}
          onLockPlan={onLockPlan}
          snapshot={snapshot}
        />

        <section className="border-b border-border">
          <div className="flex items-center gap-2 px-4 py-3">
            <Icon name="CheckCircle2" size={16} />
            <h2 className="text-xs font-semibold uppercase text-foreground">
              Review queue
            </h2>
          </div>
          <ReviewQueue snapshot={snapshot} />
        </section>

        <section className="border-b border-border">
          <div className="flex items-center gap-2 px-4 py-3">
            <Icon name="AlertTriangle" size={16} />
            <h2 className="text-xs font-semibold uppercase text-foreground">
              Warnings
            </h2>
          </div>
          <WarningPanel warnings={snapshot.warnings} />
        </section>

        <section>
          <h2 className="px-4 py-3 text-xs font-semibold uppercase text-foreground">
            Services
          </h2>
          <div>
            {snapshot.services.map((service) => (
              <Link
                className="block border-t border-border bg-card p-3 text-xs transition-colors hover:bg-muted"
                href={`/events/${snapshot.eventPlan.id}/planning/services/${service.id}`}
                key={service.id}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">
                      {service.label}
                    </p>
                    <p className="mt-1 line-clamp-2 text-[0.7rem] text-muted-foreground">
                      {service.timing.replace("_", " ")} ·{" "}
                      {service.display.summary}
                    </p>
                  </div>
                  <Badge variant={displayVariant(service.display.tone)}>
                    {service.display.label}
                  </Badge>
                </div>
                {service.blockedReasons.length > 0 ? (
                  <div className="mt-3 space-y-1 border border-border bg-muted/30 p-2 text-[0.7rem]">
                    {service.blockedReasons.map((reason) => (
                      <p
                        className="text-muted-foreground"
                        key={`${service.id}-${reason.dependencyId ?? reason.reason}`}
                      >
                        {reason.reason} Resolve: {reason.action}
                      </p>
                    ))}
                  </div>
                ) : null}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function ServiceInsightPanel({
  isChangingStatus,
  onChangeServiceStatus,
  readOnly,
  service,
  snapshot,
}: {
  readonly isChangingStatus: boolean;
  readonly onChangeServiceStatus: (
    serviceId: string,
    status: ServiceStatus,
  ) => void;
  readonly readOnly: boolean;
  readonly service: PlanningSnapshot["services"][number];
  readonly snapshot: PlanningSnapshot;
}) {
  const missingRequirements = service.readinessRequirements.filter(
    (requirement) => !requirement.satisfied,
  );
  const statusActions = readOnly ? [] : serviceStatusActions(service);

  const waitingFor = snapshot.dependencies
    .filter(
      (dependency) =>
        dependency.targetServiceId === service.id &&
        !dependency.sourceSatisfied,
    )
    .map((dependency) => {
      const source = snapshot.services.find(
        (item) => item.id === dependency.sourceServiceId,
      );
      return {
        dependency,
        service: source,
      };
    });
  const readyPrerequisites = snapshot.dependencies
    .filter(
      (dependency) =>
        dependency.targetServiceId === service.id &&
        dependency.sourceSatisfied,
    )
    .map((dependency) => {
      const source = snapshot.services.find(
        (item) => item.id === dependency.sourceServiceId,
      );
      return {
        dependency,
        service: source,
      };
    });
  const neededBy = snapshot.dependencies
    .filter((dependency) => dependency.sourceServiceId === service.id)
    .map((dependency) => {
      const target = snapshot.services.find(
        (item) => item.id === dependency.targetServiceId,
      );
      return {
        dependency,
        service: target,
      };
    });

  return (
    <div className="h-full overflow-y-auto">
      <div>
        <section className="border-b border-border bg-transparent p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[0.68rem] font-semibold uppercase text-muted-foreground">
                Service insight
              </p>
              <h2 className="mt-1 text-sm font-semibold text-foreground">
                {service.label}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {service.display.summary}
              </p>
            </div>
            <Badge variant={displayVariant(service.display.tone)}>
              {service.display.label}
            </Badge>
          </div>
          {service.display.action ? (
            <div className="mt-4 border rounded-lg border-border bg-card p-3 text-xs">
              <p className="font-semibold text-foreground">Next action</p>
              <p className="mt-1 text-muted-foreground">
                {service.display.action}
              </p>
            </div>
          ) : null}
          {service.confirmationRequirements.length > 0 ? (
            <div className="mt-3 border rounded-lg border-border bg-warning-50 p-3 text-xs text-warning">
              <p className="font-semibold">Before confirmation</p>
              <ul className="mt-2 space-y-1">
                {service.confirmationRequirements.map((requirement) => (
                  <li key={`${service.id}-${requirement}`}>
                    {requirement}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button asChild size="sm" variant="outline">
              <Link
                href={`/events/${snapshot.eventPlan.id}/planning/services/${service.id}`}
              >
                <Icon name="Eye" size={14} />
                Open
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link
                href={`/events/${snapshot.eventPlan.id}/planning/services/${service.id}/edit`}
              >
                <Icon name="Pencil" size={14} />
                Edit
              </Link>
            </Button>
          </div>
          {readOnly ? (
            <div className="mt-3 rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              Plan is locked. Service status changes are disabled from the graph.
            </div>
          ) : null}
          {statusActions.length > 0 ? (
            <div className="mt-3 grid gap-2">
              {statusActions.map((action) => (
                <Button
                  disabled={isChangingStatus}
                  key={`${service.id}-${action.status}`}
                  onClick={() => onChangeServiceStatus(service.id, action.status)}
                  size="sm"
                  variant={action.variant}
                >
                  <Icon name={action.icon} size={14} />
                  {isChangingStatus ? "Updating..." : action.label}
                </Button>
              ))}
            </div>
          ) : null}
        </section>

        <section className="border-b border-border">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <h3 className="text-xs font-semibold uppercase text-foreground">
                Readiness requirements
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {missingRequirements.length > 0
                  ? `${missingRequirements.length} requirement${
                      missingRequirements.length === 1 ? "" : "s"
                    } still needs planner action.`
                  : "Every readiness requirement is currently satisfied."}
              </p>
            </div>
            <Badge
              variant={missingRequirements.length > 0 ? "warning" : "success"}
            >
              {service.readinessRequirements.length - missingRequirements.length}
              /{service.readinessRequirements.length}
            </Badge>
          </div>
          <div>
            {service.readinessRequirements.map((requirement) => (
              <div
                className="border-t border-border bg-card p-3 text-xs"
                key={`${service.id}-${requirement.type}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">
                      {requirement.label}
                    </p>
                    {requirement.message ? (
                      <p className="mt-1 text-muted-foreground">
                        {requirement.message}
                      </p>
                    ) : null}
                    {requirement.action ? (
                      <p className="mt-2 font-semibold text-foreground">
                        Resolve: {requirement.action}
                      </p>
                    ) : null}
                  </div>
                  <Badge
                    variant={requirement.satisfied ? "success" : "warning"}
                  >
                    {requirement.satisfied ? "Ready" : "Needed"}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </section>

        {service.blockedReasons.length > 0 ? (
          <section className="border-b border-border">
            <h3 className="px-4 py-3 text-xs font-semibold uppercase text-foreground">
              Why this is blocked
            </h3>
            {service.blockedReasons.map((reason) => (
              <div
                className="border-t border-border bg-card p-3 text-xs"
                key={`${service.id}-${reason.dependencyId ?? reason.reason}`}
              >
                <p className="text-muted-foreground">{reason.reason}</p>
                <p className="mt-2 font-semibold text-foreground">
                  Resolve: {reason.action}
                </p>
              </div>
            ))}
          </section>
        ) : null}

        <section>
          <div className="border-b border-border bg-card p-3">
            <p className="text-[0.68rem] font-semibold uppercase text-muted-foreground">
              Waiting for
            </p>
            {waitingFor.length > 0 ? (
              <div className="mt-2 space-y-2">
                {waitingFor.map((item) => (
                  <p
                    className="text-xs text-foreground"
                    key={item.dependency.id}
                  >
                    {item.service?.label ?? "Unknown service"}
                  </p>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">
                Nothing is holding this service back.
              </p>
            )}
          </div>

          {readyPrerequisites.length > 0 ? (
            <div className="border-b border-border bg-card p-3">
              <p className="text-[0.68rem] font-semibold uppercase text-muted-foreground">
                Already ready
              </p>
              <div className="mt-2 space-y-2">
                {readyPrerequisites.map((item) => (
                  <p
                    className="text-xs text-foreground"
                    key={item.dependency.id}
                  >
                    {item.service?.label ?? "Unknown service"}
                  </p>
                ))}
              </div>
            </div>
          ) : null}

          <div className="border-b border-border bg-card p-3">
            <p className="text-[0.68rem] font-semibold uppercase text-muted-foreground">
              Needed by
            </p>
            {neededBy.length > 0 ? (
              <div className="mt-2 space-y-2">
                {neededBy.map((item) => (
                  <p
                    className="text-xs text-foreground"
                    key={item.dependency.id}
                  >
                    {item.service?.label ?? "Unknown service"}
                  </p>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">
                No other service is waiting for this one.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function DependencyInsightPanel({
  dependency,
  isRemoving,
  onRemoveDependency,
  readOnly,
  snapshot,
}: {
  readonly dependency: PlanningSnapshot["dependencies"][number];
  readonly isRemoving: boolean;
  readonly onRemoveDependency: (dependencyId: string) => void;
  readonly readOnly: boolean;
  readonly snapshot: PlanningSnapshot;
}) {
  const source = snapshot.services.find(
    (service) => service.id === dependency.sourceServiceId,
  );
  const target = snapshot.services.find(
    (service) => service.id === dependency.targetServiceId,
  );
  const blockingState = dependency.activeBlocking
    ? {
        label: "Blocks progress",
        variant: "danger" as const,
        summary: `${target?.label ?? "This service"} is still waiting for ${
          source?.label ?? "the upstream service"
        }.`,
      }
    : dependency.blocking
      ? {
          label: "Block lifted",
          variant: "success" as const,
          summary: `${source?.label ?? "The upstream service"} is ready, so this dependency is not holding progress.`,
        }
      : {
          label: blockingLabel(false),
          variant: "outline" as const,
          summary: "This connection does not block progress.",
        };

  return (
    <div className="h-full overflow-y-auto">
      <div>
        <section className="border-b border-border bg-transparent p-4">
          <p className="font-mono text-[0.68rem] font-semibold uppercase text-muted-foreground">
            Dependency insight
          </p>
          <h2 className="mt-1 text-sm font-semibold text-foreground">
            {target?.label ?? "This service"} waits for{" "}
            {source?.label ?? "another service"}
          </h2>
          {dependency.reason ? (
            <p className="mt-2 text-xs text-muted-foreground">
              {dependency.reason}
            </p>
          ) : (
            <div className="mt-2 rounded-md border border-warning-50 bg-warning-50 p-2 text-xs text-warning">
              No reason provided — edit this dependency to add one.
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge variant={dependency.critical ? "danger" : "info"}>
              {criticalLabel(dependency.critical)}
            </Badge>
            <Badge variant={blockingState.variant}>
              {blockingState.label}
            </Badge>
            <Badge variant="outline">
              {dependencyTypeLabel(dependency.dependencyType)}
            </Badge>
          </div>
          {dependency.lagDays > 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">
              {lagLabel(dependency.lagDays)}
            </p>
          ) : null}
          <p className="mt-3 text-xs text-muted-foreground">
            {blockingState.summary}
          </p>
          <div className="mt-4 grid gap-2">
            <div className="grid grid-cols-2 gap-2">
              {source ? (
                <Button asChild size="sm" variant="outline">
                  <Link
                    href={`/events/${snapshot.eventPlan.id}/planning/services/${source.id}`}
                  >
                    <Icon name="Eye" size={14} />
                    Upstream
                  </Link>
                </Button>
              ) : null}
              {target ? (
                <Button asChild size="sm" variant="outline">
                  <Link
                    href={`/events/${snapshot.eventPlan.id}/planning/services/${target.id}`}
                  >
                    <Icon name="Eye" size={14} />
                    Waiting
                  </Link>
                </Button>
              ) : null}
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href={`/events/${snapshot.eventPlan.id}/planning/dependencies`}>
                <Icon name="Settings" size={14} />
                Manage dependencies
              </Link>
            </Button>
            {!readOnly ? (
              <Button
                disabled={isRemoving}
                onClick={() => onRemoveDependency(dependency.id)}
                size="sm"
                variant="destructiveOutline"
              >
                <Icon name="Trash2" size={14} />
                {isRemoving ? "Removing..." : "Remove dependency"}
              </Button>
            ) : (
              <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                Plan is locked. Dependency changes are disabled from the graph.
              </div>
            )}
          </div>
        </section>

        <section>
          <div className="border-b border-border bg-card p-3">
            <p className="text-[0.68rem] font-semibold uppercase text-muted-foreground">
              Service that must be ready first
            </p>
            <p className="mt-2 text-xs font-semibold text-foreground">
              {source?.label ?? "Unknown service"}
            </p>
            {source ? (
              <p className="mt-1 text-[0.7rem] text-muted-foreground">
                {source.display.label} · {source.display.summary}
              </p>
            ) : null}
          </div>

          <div className="border-b border-border bg-card p-3">
            <p className="text-[0.68rem] font-semibold uppercase text-muted-foreground">
              Service that is waiting
            </p>
            <p className="mt-2 text-xs font-semibold text-foreground">
              {target?.label ?? "Unknown service"}
            </p>
            {target ? (
              <p className="mt-1 text-[0.7rem] text-muted-foreground">
                {target.display.label} · {target.display.summary}
              </p>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}

function PlanningPanel({
  isChangingStatus,
  isLocking,
  isRemovingDependency,
  onChangeServiceStatus,
  onLockPlan,
  onRemoveDependency,
  readOnly,
  selection,
  snapshot,
}: {
  readonly isChangingStatus: boolean;
  readonly isLocking: boolean;
  readonly isRemovingDependency: boolean;
  readonly onChangeServiceStatus: (
    serviceId: string,
    status: ServiceStatus,
  ) => void;
  readonly onLockPlan: () => void;
  readonly onRemoveDependency: (dependencyId: string) => void;
  readonly readOnly: boolean;
  readonly selection: PanelSelection;
  readonly snapshot: PlanningSnapshot;
}) {
  if (selection.type === "service") {
    const service = snapshot.services.find((item) => item.id === selection.id);
    if (service) {
      return (
        <ServiceInsightPanel
          isChangingStatus={isChangingStatus}
          onChangeServiceStatus={onChangeServiceStatus}
          readOnly={readOnly}
          service={service}
          snapshot={snapshot}
        />
      );
    }
  }
  if (selection.type === "dependency") {
    const dependency = snapshot.dependencies.find(
      (item) => item.id === selection.id,
    );
    if (dependency) {
      return (
        <DependencyInsightPanel
          dependency={dependency}
          isRemoving={isRemovingDependency}
          onRemoveDependency={onRemoveDependency}
          readOnly={readOnly}
          snapshot={snapshot}
        />
      );
    }
  }
  return (
    <SnapshotPanel
      isLocking={isLocking}
      onLockPlan={onLockPlan}
      snapshot={snapshot}
    />
  );
}

function GraphFocusControls({
  focusMode,
  onFocusModeChange,
}: {
  readonly focusMode: GraphFocusMode;
  readonly onFocusModeChange: (mode: GraphFocusMode) => void;
}) {
  return (
    <div className="flex max-w-[calc(100vw-2rem)] flex-wrap items-center gap-1 rounded-lg border border-border bg-card/95 p-1 shadow-sm backdrop-blur">
      {focusModes.map((mode) => (
        <Button
          aria-pressed={focusMode === mode.value}
          className={[
            "h-8 gap-1.5 border px-2 text-[0.7rem]",
            focusMode === mode.value ? mode.activeClassName : "",
          ].join(" ")}
          key={mode.value}
          onClick={() => onFocusModeChange(mode.value)}
          size="sm"
          variant={focusMode === mode.value ? "outline" : "ghost"}
        >
          <Icon name={mode.icon} size={14} />
          {mode.label}
        </Button>
      ))}
    </div>
  );
}

function PlanningGraphCanvas({
  focusMode,
  isMutating,
  mode,
  onConnect,
  onDeleteEdge,
  onFocusModeChange,
  onSelectDependency,
  onSelectService,
  readOnly,
  selection,
  snapshot,
}: {
  readonly focusMode: GraphFocusMode;
  readonly isMutating: boolean;
  readonly mode: PlanningGraphMode;
  readonly onConnect: (connection: Connection) => void;
  readonly onDeleteEdge: (dependencyId: string) => void;
  readonly onFocusModeChange: (mode: GraphFocusMode) => void;
  readonly onSelectDependency: (dependencyId: string) => void;
  readonly onSelectService: (serviceId: string) => void;
  readonly readOnly?: boolean;
  readonly selection: PanelSelection;
  readonly snapshot: PlanningSnapshot;
}) {
  return (
    <section className="relative size-full min-h-0 overflow-hidden bg-muted/20">
      {readOnly ? (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/60 backdrop-blur-[1px]">
          <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground shadow-sm">
            <Icon name="CheckCircle2" size={16} />
            Plan is locked — graph is read-only
          </div>
        </div>
      ) : null}
      <div className="absolute left-4 top-4 z-10">
        <GraphFocusControls
          focusMode={focusMode}
          onFocusModeChange={onFocusModeChange}
        />
      </div>
      {isMutating ? (
        <div className="absolute left-4 top-16 z-10 flex flex-wrap items-center gap-2 rounded-lg border bg-card/95 px-3 py-2 shadow-sm backdrop-blur">
          <Badge variant="info">...saving graph change</Badge>
        </div>
      ) : null}
      <TooltipProvider delayDuration={200}>
        <PlanningReactFlowGraph
          focusMode={focusMode}
          isMutating={isMutating}
          mode={mode}
          onConnect={onConnect}
          onDeleteEdge={onDeleteEdge}
          onSelectDependency={onSelectDependency}
          onSelectService={onSelectService}
          selection={selection}
          snapshot={snapshot}
        />
      </TooltipProvider>
    </section>
  );
}

export function GraphView({ mode }: GraphViewProperties) {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const snapshotQuery = usePlanningSnapshot(eventId);
  const addDependencyMutation = useAddPlanningDependencyMutation();
  const changeStatusMutation = useChangePlanningServiceStatusMutation();
  const removeDependencyMutation = useRemovePlanningDependencyMutation();
  const lockPlanMutation = useLockPlanningSnapshotMutation();
  const snapshot = snapshotQuery.data;
  const isMobile = useIsMobile();
  const [panelOpen, setPanelOpen] = useState(true);
  const [panelSelection, setPanelSelection] = useState<PanelSelection>({
    type: "review",
  });
  const [focusMode, setFocusMode] = useState<GraphFocusMode>("all");
  const [mobileView, setMobileView] = useState<MobileView>("review");
  const [proposedConnection, setProposedConnection] = useState<{
    source: string;
    target: string;
  } | null>(null);

  const isPlanLocked = snapshot?.lockReadiness.status === "LOCKED";
  const existingDependencyIds = useMemo(() => {
    if (!snapshot) return new Set<string>();
    return new Set(
      snapshot.dependencies.map(
        (dep) => `${dep.sourceServiceId}-${dep.targetServiceId}`,
      ),
    );
  }, [snapshot]);

  const isMutating =
    addDependencyMutation.isPending ||
    changeStatusMutation.isPending ||
    removeDependencyMutation.isPending;
  const isChangingStatus = changeStatusMutation.isPending;
  const isRemovingDependency = removeDependencyMutation.isPending;
  const isLocking = lockPlanMutation.isPending;

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      if (connection.source === connection.target) return;
      if (connection.source === "event-plan-root") return;
      if (isPlanLocked) return;

      setProposedConnection({
        source: connection.source,
        target: connection.target,
      });
    },
    [isPlanLocked],
  );

  const handleConnectConfirm = useCallback(
    (data: {
      readonly upstreamServiceId: string;
      readonly downstreamServiceId: string;
      readonly dependencyType: DependencyType;
      readonly isBlocking: boolean;
      readonly lagDays: number;
      readonly critical: boolean;
      readonly reason: string;
    }) => {
      addDependencyMutation.mutate({ eventId, data });
      setProposedConnection(null);
    },
    [addDependencyMutation, eventId],
  );

  const handleConnectCancel = useCallback(() => {
    setProposedConnection(null);
  }, []);

  const handleDeleteEdge = useCallback(
    (dependencyId: string) => {
      if (isPlanLocked) return;
      removeDependencyMutation.mutate({ eventId, dependencyId });
    },
    [eventId, isPlanLocked, removeDependencyMutation],
  );
  const handleLockPlan = useCallback(() => {
    lockPlanMutation.mutate({ eventId });
  }, [eventId, lockPlanMutation]);
  const handleChangeServiceStatus = useCallback(
    (serviceId: string, status: ServiceStatus) => {
      if (isPlanLocked) return;
      changeStatusMutation.mutate({
        eventId,
        serviceId,
        data: { status },
      });
    },
    [changeStatusMutation, eventId, isPlanLocked],
  );
  const handleFocusModeChange = useCallback((nextFocusMode: GraphFocusMode) => {
    setFocusMode(nextFocusMode);
    if (nextFocusMode === "all") {
      setPanelSelection({ type: "review" });
    }
  }, []);
  const handleSelectDependency = useCallback(
    (dependencyId: string) => {
      setPanelSelection({ type: "dependency", id: dependencyId });
      if (isMobile) {
        return;
      }
      setPanelOpen(true);
    },
    [isMobile],
  );
  const handleSelectService = useCallback(
    (serviceId: string) => {
      setPanelSelection({ type: "service", id: serviceId });
      if (isMobile) {
        return;
      }
      setPanelOpen(true);
    },
    [isMobile],
  );
  const selectedPanelTitle = useMemo(() => {
    if (!snapshot) return "Open planning review";
    if (panelSelection.type === "service") {
      const service = snapshot.services.find(
        (item) => item.id === panelSelection.id,
      );
      return service ? `Review ${service.label}` : "Open planning review";
    }
    if (panelSelection.type === "dependency") {
      return "Review dependency";
    }
    return "Open planning review";
  }, [panelSelection, snapshot]);

  return (
    <main className="flex h-svh flex-col overflow-hidden bg-background text-foreground md:h-screen">
      <header className="flex shrink-0 flex-col gap-3 border-b bg-card px-4 py-3 md:flex-row md:items-center md:justify-between md:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <Button asChild size="sm" variant="outline">
            <Link href={`/events/${eventId}/planning`}>
              <Icon name="ArrowLeft" size={16} />
              Planning
            </Link>
          </Button>
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold">
              {snapshot?.eventPlan.name ?? "Service dependency graph"}
            </h1>
            <p className="text-xs text-muted-foreground">
              {titleMap[mode]} · Backend planning snapshot
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {modeLinks.map((link) => (
            <Button
              asChild
              key={link.mode}
              size="sm"
              variant={mode === link.mode ? "default" : "outline"}
            >
              <Link href={link.href(eventId)}>{link.label}</Link>
            </Button>
          ))}
          <ThemeSwitcher />
        </div>
      </header>

      {snapshotQuery.isLoading ? <GraphLoadingState /> : null}

      {snapshotQuery.isError ? (
        <div className="flex flex-1 items-center justify-center bg-muted/20 p-8">
          <div className="flex items-center gap-2 rounded-lg border border-danger bg-danger-50 px-4 py-3 text-sm text-danger">
            <Icon name="AlertTriangle" size={16} />
            Planning snapshot could not be loaded.
          </div>
        </div>
      ) : null}

      {snapshot && snapshot.graph.nodes.length === 0 ? (
        <GraphEmptyState />
      ) : null}

      {snapshot && snapshot.graph.nodes.length > 0 && isMobile ? (
        <Tabs
          className="min-h-0 flex-1 gap-0 overflow-hidden bg-background"
          onValueChange={(value) => setMobileView(value as MobileView)}
          value={mobileView}
        >
          <div className="shrink-0 border-b border-border bg-card px-3 py-2">
            <TabsList className="h-9 w-full border-border">
              <TabsTrigger className="text-xs" value="review">
                Review
              </TabsTrigger>
              <TabsTrigger className="text-xs" value="graph">
                Graph
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent
            className="m-0 min-h-0 overflow-y-auto bg-background"
            value="review"
          >
            <div className="border-b border-border bg-card px-3 py-2">
              <p className="font-mono text-[0.68rem] font-semibold uppercase text-muted-foreground">
                Planning panel
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {selectedPanelTitle}
              </p>
            </div>
            <PlanningPanel
              isChangingStatus={isChangingStatus}
              isLocking={isLocking}
              isRemovingDependency={isRemovingDependency}
              onChangeServiceStatus={handleChangeServiceStatus}
              onLockPlan={handleLockPlan}
              onRemoveDependency={handleDeleteEdge}
              readOnly={!!isPlanLocked}
              selection={panelSelection}
              snapshot={snapshot}
            />
          </TabsContent>
          <TabsContent
            className="m-0 min-h-0 overflow-y-auto bg-background"
            value="graph"
          >
            <div className="h-96 min-h-0 border-b border-border">
              <PlanningGraphCanvas
                focusMode={focusMode}
                isMutating={isMutating}
                mode={mode}
                onConnect={handleConnect}
                onDeleteEdge={handleDeleteEdge}
                onFocusModeChange={handleFocusModeChange}
                onSelectDependency={handleSelectDependency}
                onSelectService={handleSelectService}
                readOnly={isPlanLocked}
                selection={panelSelection}
                snapshot={snapshot}
              />
            </div>
            {panelSelection.type === "review" ? (
              <div className="bg-card px-3 py-2 text-xs text-muted-foreground">
                Tap a service or connection to review what needs attention.
              </div>
            ) : (
              <div>
                <div className="border-b border-border bg-card px-3 py-2">
                  <p className="font-mono text-[0.68rem] font-semibold uppercase text-muted-foreground">
                    Selected insight
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {selectedPanelTitle}
                  </p>
                </div>
                <PlanningPanel
                  isChangingStatus={isChangingStatus}
                  isLocking={isLocking}
                  isRemovingDependency={isRemovingDependency}
                  onChangeServiceStatus={handleChangeServiceStatus}
                  onLockPlan={handleLockPlan}
                  onRemoveDependency={handleDeleteEdge}
                  readOnly={!!isPlanLocked}
                  selection={panelSelection}
                  snapshot={snapshot}
                />
              </div>
            )}
          </TabsContent>
        </Tabs>
      ) : null}

      {snapshot && snapshot.graph.nodes.length > 0 && !isMobile ? (
        <div
          className={[
            "grid min-h-0 flex-1 transition-[grid-template-columns] duration-200",
            panelOpen
              ? "grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)]"
              : "grid-cols-[minmax(0,1fr)_0rem]",
          ].join(" ")}
        >
          <div className="relative min-h-0 overflow-hidden">
            {!panelOpen ? (
              <div className="absolute right-4 top-4 z-10">
                <Button
                  aria-label={selectedPanelTitle}
                  className="shadow-sm"
                  onClick={() => {
                    setPanelSelection({ type: "review" });
                    setPanelOpen(true);
                  }}
                  size="icon"
                  variant="outline"
                >
                  <Icon name="MoreVertical" size={16} />
                </Button>
              </div>
            ) : null}
            <PlanningGraphCanvas
              focusMode={focusMode}
              isMutating={isMutating}
              mode={mode}
              onConnect={handleConnect}
              onDeleteEdge={handleDeleteEdge}
              onFocusModeChange={handleFocusModeChange}
              onSelectDependency={handleSelectDependency}
              onSelectService={handleSelectService}
              readOnly={isPlanLocked}
              selection={panelSelection}
              snapshot={snapshot}
            />
          </div>
          <aside
            className={[
              "min-h-0 overflow-hidden border-l border-border bg-background transition-opacity duration-200",
              panelOpen ? "opacity-100" : "pointer-events-none opacity-0",
            ].join(" ")}
          >
            <div className="flex h-full flex-col">
              <div className="flex shrink-0 items-center justify-between border-b border-border px-3 py-2">
                <div className="min-w-0">
                  <p className="font-mono text-[0.68rem] font-semibold uppercase text-muted-foreground">
                    Planning panel
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {selectedPanelTitle}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    aria-label="Open planning review"
                    onClick={() => setPanelSelection({ type: "review" })}
                    size="icon"
                    variant="ghost"
                  >
                    <Icon name="LayoutDashboard" size={16} />
                  </Button>
                  <Button
                    aria-label="Close planning panel"
                    onClick={() => setPanelOpen(false)}
                    size="icon"
                    variant="ghost"
                  >
                    <Icon name="ChevronRight" size={16} />
                  </Button>
                </div>
              </div>
              <div className="min-h-0 flex-1">
                <PlanningPanel
                  isChangingStatus={isChangingStatus}
                  isLocking={isLocking}
                  isRemovingDependency={isRemovingDependency}
                  onChangeServiceStatus={handleChangeServiceStatus}
                  onLockPlan={handleLockPlan}
                  onRemoveDependency={handleDeleteEdge}
                  readOnly={!!isPlanLocked}
                  selection={panelSelection}
                  snapshot={snapshot}
                />
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      {proposedConnection && snapshot ? (
        <DependencyConnectDialog
          existingDependencyIds={existingDependencyIds}
          onCancel={handleConnectCancel}
          onConfirm={handleConnectConfirm}
          open={!!proposedConnection}
          services={snapshot.services}
          sourceServiceId={proposedConnection.source}
          targetServiceId={proposedConnection.target}
        />
      ) : null}
    </main>
  );
}
