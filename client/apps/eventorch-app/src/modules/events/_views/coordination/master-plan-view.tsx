"use client";

import { Card, CardContent } from "@eventorch/ui/components/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@eventorch/ui/components/tabs";
import { Gantt } from "@eventorch/ui/lib/gantt";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { DesignShell } from "../dashboards/shared/design-shell";
import { PlanningGraph } from "../planning/planning-graph";
import { ScheduleEmptyState, ScheduleItemCard } from "./schedule-item-cards";

type MasterPlanViewId = "timeline" | "dependencies";

function resolveInitialView(value: string | null): MasterPlanViewId {
  return value === "dependencies" ? "dependencies" : "timeline";
}

/**
 * Master Plan: the Coordination stage's composite planning surface with
 * timeline and dependency views over the same service records.
 */
export function MasterPlanView() {
  const router = useRouter();
  const params = useParams<{ readonly eventId?: string }>();
  const searchParams = useSearchParams();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const initialView = resolveInitialView(searchParams.get("view"));

  return (
    <DesignShell active="coordination">
      {(data) => (
        <section className="w-full px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pb-14">
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-accent">
              Coordination
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
              Master Plan
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-4">
              The deliverable plan over time: service timing, progress, the
              critical path, and the dependencies between services.
            </p>
          </div>

          <Tabs defaultValue={initialView}>
            <TabsList>
              <TabsTrigger value="timeline">Timeline</TabsTrigger>
              <TabsTrigger value="dependencies">Dependencies</TabsTrigger>
            </TabsList>

            <TabsContent value="timeline">
              <div className="mt-4 space-y-3 sm:hidden">
                {(data.schedule?.items ?? []).length > 0 ? (
                  data.schedule?.items.map((item) => (
                    <ScheduleItemCard
                      eventId={eventId}
                      item={item}
                      key={item.id}
                    />
                  ))
                ) : (
                  <ScheduleEmptyState
                    eventId={eventId}
                    hasEventDates={data.event.dates !== null}
                  />
                )}
              </div>

              <Card className="mt-4 hidden border border-rule bg-eo-card py-0 sm:flex">
                <CardContent className="p-0">
                  <Gantt
                    emptyState={
                      <ScheduleEmptyState
                        eventId={eventId}
                        hasEventDates={data.event.dates !== null}
                      />
                    }
                    granularity="week"
                    items={data.schedule?.items ?? []}
                    lanes={data.schedule?.lanes ?? []}
                    nowMarker={data.schedule?.nowMarker}
                    onItemClick={(item) => {
                      if (eventId) {
                        router.push(`/events/${eventId}/services/${item.id}`);
                      }
                    }}
                    range={
                      data.schedule?.range ?? {
                        start: new Date(),
                        end: new Date(),
                      }
                    }
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="dependencies">
              <div className="mt-4 flex flex-col gap-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="m-0 max-w-2xl text-sm text-ink-4">
                    {data.dependencyEdges.length} dependency relationships
                    across {data.services.length} services, grouped by
                    workstream lane. Arrows point from a prerequisite to the
                    service that depends on it.
                  </p>
                  {eventId ? (
                    <Link
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border border-rule-2 bg-eo-card px-3 text-xs font-medium text-ink transition-colors hover:border-ink-5 hover:bg-paper-2 sm:h-6 sm:w-auto sm:px-2.5"
                      href={`/events/${eventId}/coordination/master-plan/fullscreen`}
                    >
                      <Icon name="Diagram" size={12} />
                      Open full screen
                    </Link>
                  ) : null}
                </div>
                <div className="h-[calc(100vh-14rem)] min-h-[30rem] overflow-hidden rounded-lg border border-rule bg-eo-card">
                  {eventId ? (
                    <PlanningGraph
                      eventId={eventId}
                      arrangement="critical-path"
                      orientation="TB"
                      overlays={["risks", "blockers"]}
                    />
                  ) : null}
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </section>
      )}
    </DesignShell>
  );
}
