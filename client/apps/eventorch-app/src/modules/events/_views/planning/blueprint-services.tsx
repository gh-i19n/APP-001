"use client";

import { Card, CardContent } from "@eventorch/ui/components/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { AnyIconName } from "@eventorch/ui/lib/icons/types";
import { useParams } from "next/navigation";

import { EventWorkspaceShell } from "../../components/event-workspace-shell";
import { usePlanningDashboardSnapshotByEvent } from "../../hooks/use-corporate-plan";
import type {
  PlanningServiceNode,
  ServiceTiming,
} from "../../types/corporate-planning";
import { KanbanServiceColumn } from "./kanban-service-column";

interface TimingColumnConfig {
  readonly key: ServiceTiming;
  readonly label: string;
  readonly description: string;
  readonly icon: AnyIconName;
  readonly accentClassName: string;
}

const timingColumns: readonly TimingColumnConfig[] = [
  {
    key: "PRE_EVENT",
    label: "Pre-Event Setup",
    description: "Services prepared before the event day.",
    icon: "Calendar",
    accentClassName: "border-t-info",
  },
  {
    key: "EVENT_DAY",
    label: "Event Day",
    description: "Live operations during the event.",
    icon: "Element3",
    accentClassName: "border-t-warning",
  },
  {
    key: "HYBRID",
    label: "Hybrid",
    description: "Spans setup and event day.",
    icon: "Diagram",
    accentClassName: "border-t-accent",
  },
  {
    key: "POST_EVENT",
    label: "Post-Event Wrap-up",
    description: "Activities after the event concludes.",
    icon: "CheckCircle2",
    accentClassName: "border-t-success",
  },
];

function groupByTiming(
  services: readonly PlanningServiceNode[],
): Record<ServiceTiming, PlanningServiceNode[]> {
  const groups: Record<ServiceTiming, PlanningServiceNode[]> = {
    PRE_EVENT: [],
    EVENT_DAY: [],
    HYBRID: [],
    POST_EVENT: [],
  };
  for (const service of services) {
    const key = service.timing ?? "PRE_EVENT";
    groups[key].push(service);
  }
  return groups;
}

export function BlueprintServicesView() {
  const { eventId } = useParams<{ eventId: string }>();
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const services = snapshotQuery.data?.serviceGraph.nodes ?? [];
  const servicesByTiming = groupByTiming(services);

  return (
    <EventWorkspaceShell
      activeStage="PLANNING"
      eventId={eventId}
      planningProgress={snapshotQuery.data?.readiness.planning}
    >
      {() => (
        <div className="space-y-6 px-6 py-8">
          <header>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Services
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {services.length} service
              {services.length === 1 ? "" : "s"} grouped by event timing.
            </p>
          </header>

          {snapshotQuery.isLoading ? <KanbanLoadingState /> : null}

          {snapshotQuery.isError ? (
            <Card className="border-danger">
              <CardContent className="flex items-center gap-3 py-5">
                <Icon
                  className="shrink-0 text-danger"
                  name="AlertTriangle"
                  size={18}
                />
                <p className="text-sm text-danger">Failed to load services.</p>
              </CardContent>
            </Card>
          ) : null}

          {!snapshotQuery.isLoading &&
          !snapshotQuery.isError &&
          services.length === 0 ? (
            <Empty className="border border-dashed bg-card">
              <EmptyHeader>
                <EmptyTitle>No services yet</EmptyTitle>
                <EmptyDescription>
                  Generate a plan from the AI planner on the home page.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : null}

          {!snapshotQuery.isLoading && services.length > 0 ? (
            <div
              aria-label="Service timing board"
              className="flex w-full items-stretch gap-4 overflow-x-auto pb-3"
              role="list"
            >
              {timingColumns.map((column) => (
                <KanbanServiceColumn
                  accentClassName={column.accentClassName}
                  description={column.description}
                  eventId={eventId}
                  icon={column.icon}
                  key={column.key}
                  services={servicesByTiming[column.key]}
                  title={column.label}
                />
              ))}
            </div>
          ) : null}
        </div>
      )}
    </EventWorkspaceShell>
  );
}

function KanbanLoadingState() {
  return (
    <div className="flex w-full items-stretch gap-4 overflow-x-auto pb-3">
      {[0, 1, 2, 3].map((index) => (
        <div
          className="flex min-w-72 flex-1 basis-0 flex-col gap-3 rounded-xl border border-border bg-muted/20 p-3"
          key={index}
        >
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ))}
    </div>
  );
}
