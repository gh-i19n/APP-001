"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@eventorch/ui/components/popover";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { Connection } from "@xyflow/react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";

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

type PanelSelection =
  | { readonly type: "review" }
  | { readonly type: "service"; readonly id: string }
  | { readonly type: "dependency"; readonly id: string };

type DisplayTone = PlanningSnapshot["services"][number]["display"]["tone"];
type ReviewQueueItem = {
  readonly id: string;
  readonly label: string;
  readonly action: string;
  readonly tone: DisplayTone;
  readonly href?: string;
};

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

function SnapshotPanel({ snapshot }: { readonly snapshot: PlanningSnapshot }) {
  const verdict = planVerdict(snapshot);

  return (
    <div className="max-h-[min(42rem,calc(100vh-8rem))] w-[min(24rem,calc(100vw-2rem))] overflow-y-auto bg-background">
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
  service,
  snapshot,
}: {
  readonly service: PlanningSnapshot["services"][number];
  readonly snapshot: PlanningSnapshot;
}) {
  const waitingFor = snapshot.dependencies
    .filter((dependency) => dependency.targetServiceId === service.id)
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
    <div className="max-h-[min(42rem,calc(100vh-8rem))] w-[min(24rem,calc(100vw-2rem))] overflow-y-auto bg-background">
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
            <div className="mt-4 border border-border bg-muted/30 p-3 text-xs">
              <p className="font-semibold text-foreground">Next action</p>
              <p className="mt-1 text-muted-foreground">
                {service.display.action}
              </p>
            </div>
          ) : null}
          <Button asChild className="mt-4" size="sm" variant="outline">
            <Link href={`/events/${snapshot.eventPlan.id}/planning/services/${service.id}`}>
              Open service
            </Link>
          </Button>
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
  snapshot,
}: {
  readonly dependency: PlanningSnapshot["dependencies"][number];
  readonly snapshot: PlanningSnapshot;
}) {
  const source = snapshot.services.find(
    (service) => service.id === dependency.sourceServiceId,
  );
  const target = snapshot.services.find(
    (service) => service.id === dependency.targetServiceId,
  );

  return (
    <div className="max-h-[min(42rem,calc(100vh-8rem))] w-[min(24rem,calc(100vw-2rem))] overflow-y-auto bg-background">
      <div>
        <section className="border-b border-border bg-transparent p-4">
          <p className="font-mono text-[0.68rem] font-semibold uppercase text-muted-foreground">
            Dependency insight
          </p>
          <h2 className="mt-1 text-sm font-semibold text-foreground">
            {target?.label ?? "This service"} waits for{" "}
            {source?.label ?? "another service"}
          </h2>
          <p className="mt-2 text-xs text-muted-foreground">
            {dependency.reason ??
              "This dependency needs a reason so planners understand why it exists."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge variant={dependency.critical ? "danger" : "info"}>
              {dependency.critical ? "Critical" : "Dependency"}
            </Badge>
            <Badge variant={dependency.blocking ? "warning" : "outline"}>
              {dependency.blocking ? "Blocks progress" : "Informational"}
            </Badge>
            <Badge variant="outline">{dependency.dependencyType}</Badge>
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
  selection,
  snapshot,
}: {
  readonly selection: PanelSelection;
  readonly snapshot: PlanningSnapshot;
}) {
  if (selection.type === "service") {
    const service = snapshot.services.find((item) => item.id === selection.id);
    if (service) {
      return <ServiceInsightPanel service={service} snapshot={snapshot} />;
    }
  }
  if (selection.type === "dependency") {
    const dependency = snapshot.dependencies.find(
      (item) => item.id === selection.id,
    );
    if (dependency) {
      return (
        <DependencyInsightPanel dependency={dependency} snapshot={snapshot} />
      );
    }
  }
  return <SnapshotPanel snapshot={snapshot} />;
}

export function GraphView({ mode }: GraphViewProperties) {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const snapshotQuery = usePlanningSnapshot(eventId);
  const addDependencyMutation = useAddPlanningDependencyMutation();
  const removeDependencyMutation = useRemovePlanningDependencyMutation();
  const snapshot = snapshotQuery.data;
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelSelection, setPanelSelection] = useState<PanelSelection>({
    type: "review",
  });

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
        <div className="min-h-0 flex-1">
          <section className="relative size-full min-h-0 overflow-hidden bg-muted/20">
            {isMutating ? (
              <div
                className="absolute left-4 top-4 z-10 flex flex-wrap items-center gap-2 rounded-lg border
             bg-card/95 px-3 py-2 shadow-sm backdrop-blur"
              >
                <Badge variant="info">...saving graph change</Badge>
              </div>
            ) : null}
            <div className="absolute right-4 top-4 z-10">
              <Popover onOpenChange={setPanelOpen} open={panelOpen}>
                <PopoverTrigger asChild>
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
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  className="overflow-hidden h-fit rounded-md border border-border bg-background p-0 shadow-md"
                  side="bottom"
                  sideOffset={6}
                >
                  <PlanningPanel
                    selection={panelSelection}
                    snapshot={snapshot}
                  />
                </PopoverContent>
              </Popover>
            </div>
            <PlanningReactFlowGraph
              isMutating={isMutating}
              mode={mode}
              onConnect={handleConnect}
              onDeleteEdge={handleDeleteEdge}
              onSelectDependency={(dependencyId) => {
                setPanelSelection({ type: "dependency", id: dependencyId });
                setPanelOpen(true);
              }}
              onSelectService={(serviceId) => {
                setPanelSelection({ type: "service", id: serviceId });
                setPanelOpen(true);
              }}
              snapshot={snapshot}
            />
          </section>
        </div>
      ) : null}
    </main>
  );
}
