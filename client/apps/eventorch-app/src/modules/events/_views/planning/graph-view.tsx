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
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { Connection } from "@xyflow/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback } from "react";

import {
  useAddPlanningDependencyMutation,
  usePlanningSnapshot,
  useRemovePlanningDependencyMutation,
} from "../../hooks/use-planning-snapshot";
import type { PlanningGraphMode } from "../../types/orchestration";
import type {
  PlanningSnapshot,
  PlanningSnapshotWarning,
} from "../../types/planning-snapshot";
import { PlanningReactFlowGraph } from "./planning-react-flow-graph";

interface GraphViewProperties {
  readonly mode: PlanningGraphMode;
}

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

function displayVariant(tone: PlanningSnapshot["services"][number]["display"]["tone"]) {
  if (tone === "danger") return "danger";
  if (tone === "warning") return "warning";
  if (tone === "info") return "info";
  return "success";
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
    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-lg border bg-card p-3">
        <p className="text-xs font-medium text-muted-foreground">
          Service-ready
        </p>
        <p className="mt-1 text-2xl font-semibold text-foreground">
          {snapshot.readiness.serviceReadyPercentage}%
        </p>
      </div>
      <div className="rounded-lg border bg-card p-3">
        <p className="text-xs font-medium text-muted-foreground">Services</p>
        <p className="mt-1 text-2xl font-semibold text-foreground">
          {snapshot.readiness.serviceReadyServices}/
          {snapshot.readiness.totalServices}
        </p>
      </div>
      <div className="rounded-lg border bg-card p-3">
        <p className="text-xs font-medium text-muted-foreground">Blocked</p>
        <p className="mt-1 text-2xl font-semibold text-foreground">
          {snapshot.readiness.blockedServices}
        </p>
      </div>
      <div className="rounded-lg border bg-card p-3">
        <p className="text-xs font-medium text-muted-foreground">Graph</p>
        <p className="mt-1 text-2xl font-semibold text-foreground">
          {snapshot.readiness.graphValid ? "Valid" : "Invalid"}
        </p>
      </div>
    </div>
  );
}

function WarningPanel({
  warnings,
}: {
  readonly warnings: readonly PlanningSnapshotWarning[];
}) {
  if (warnings.length === 0) {
    return (
      <div className="rounded-lg border bg-success-50 p-3 text-sm text-success">
        No planning warnings in the current snapshot.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {warnings.map((warning) => (
        <div
          className="rounded-lg border bg-card p-3 text-sm"
          key={`${warning.severity}-${warning.message}`}
        >
          <Badge variant={warningVariant(warning)}>{warning.severity}</Badge>
          <p className="mt-2 text-muted-foreground">{warning.message}</p>
          {warning.action ? (
            <p className="mt-2 font-medium text-foreground">
              Resolve: {warning.action}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function GraphView({ mode }: GraphViewProperties) {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const snapshotQuery = usePlanningSnapshot(eventId);
  const addDependencyMutation = useAddPlanningDependencyMutation();
  const removeDependencyMutation = useRemovePlanningDependencyMutation();
  const snapshot = snapshotQuery.data;

  const isMutating =
    addDependencyMutation.isPending || removeDependencyMutation.isPending;

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      if (connection.source === connection.target) return;
      if (connection.source === "event-plan-root") return;

      addDependencyMutation.mutate({
        eventId,
        data: {
          upstreamServiceId: connection.source,
          downstreamServiceId: connection.target,
          dependencyType: "FS",
          isBlocking: true,
          lagDays: 0,
          critical: false,
          reason: "Dependency added from planning graph.",
        },
      });
    },
    [addDependencyMutation, eventId],
  );

  const handleDeleteEdge = useCallback(
    (dependencyId: string) => {
      removeDependencyMutation.mutate({ eventId, dependencyId });
    },
    [eventId, removeDependencyMutation],
  );

  return (
    <main className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
      <header className="flex shrink-0 items-center justify-between gap-4 border-b bg-card px-5 py-3">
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

        <div className="flex shrink-0 items-center gap-2">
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

      {snapshot && snapshot.graph.nodes.length > 0 ? (
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <section className="relative min-h-0 overflow-hidden bg-muted/20">
            {isMutating ? (
              <div
                className="absolute left-4 top-4 z-10 flex flex-wrap items-center gap-2 rounded-lg border
             bg-card/95 px-3 py-2 shadow-sm backdrop-blur"
              >
                <Badge variant="info">...saving graph change</Badge>
              </div>
            ) : null}
            <PlanningReactFlowGraph
              isMutating={isMutating}
              mode={mode}
              onConnect={handleConnect}
              onDeleteEdge={handleDeleteEdge}
              snapshot={snapshot}
            />
          </section>

          <aside className="min-h-0 overflow-y-auto border-l bg-background p-4">
            <div className="space-y-5">
              <section>
                <h2 className="text-sm font-semibold text-foreground">
                  Snapshot
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {snapshot.services.length} services ·{" "}
                  {snapshot.dependencies.length} dependencies
                </p>
              </section>

              <ReadinessPanel snapshot={snapshot} />

              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <Icon name="AlertTriangle" size={16} />
                  <h2 className="text-sm font-semibold text-foreground">
                    Warnings
                  </h2>
                </div>
                <WarningPanel warnings={snapshot.warnings} />
              </section>

              <section className="space-y-3">
                <h2 className="text-sm font-semibold text-foreground">
                  Services
                </h2>
                <div className="space-y-2">
                  {snapshot.services.map((service) => (
                    <Link
                      className="block rounded-lg border bg-card p-3 text-sm transition-colors hover:bg-muted"
                      href={`/events/${eventId}/planning/services/${service.id}`}
                      key={service.id}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">
                            {service.label}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {service.timing.replace("_", " ")} ·{" "}
                            {service.display.summary}
                          </p>
                        </div>
                        <Badge
                          variant={displayVariant(service.display.tone)}
                        >
                          {service.display.label}
                        </Badge>
                      </div>
                      {service.blockedReasons.length > 0 ? (
                        <div className="mt-3 space-y-1 rounded-lg border bg-muted p-2 text-xs">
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
          </aside>
        </div>
      ) : null}
    </main>
  );
}
