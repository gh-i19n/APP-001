"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Gantt } from "@eventorch/ui/lib/gantt";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo } from "react";

import { usePlanningDashboardSnapshotByEvent } from "../../hooks/use-corporate-plan";
import { buildSchedule } from "./scheduling-engine";

interface TimelineViewProperties {
  readonly mode: "planning" | "coordination";
}

export function TimelineView({ mode }: TimelineViewProperties) {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const snapshot = snapshotQuery.data;

  const schedule = useMemo(
    () => (snapshot ? buildSchedule(snapshot, new Date()) : null),
    [snapshot],
  );

  const eyebrow = mode === "planning" ? "04 - Schedule" : "Coordination - Schedule";
  const serviceCount = snapshot?.serviceGraph.nodes.length ?? 0;

  return (
    <main className="flex h-svh flex-col overflow-hidden bg-paper text-ink md:h-screen">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-rule bg-eo-card px-6 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button asChild size="sm" variant="outline">
            <Link href={`/events/${eventId}/planning`}>
              <Icon name="ArrowLeft" size={14} />
              Planning
            </Link>
          </Button>
          <div className="min-w-0">
            <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase">
              {eyebrow}
            </div>
            <h1 className="truncate font-serif text-[18px] font-medium tracking-[-0.01em] text-ink">
              {snapshot?.overview.eventName ?? "Planning timeline"}
            </h1>
          </div>
        </div>
        {snapshot ? <Badge variant="outline">{serviceCount} services</Badge> : null}
      </header>

      <div className="min-h-0 flex-1 overflow-auto p-6">
        {snapshotQuery.isLoading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-8 w-72" />
            <Skeleton className="h-[420px] w-full rounded-lg" />
          </div>
        ) : snapshotQuery.isError || !snapshot ? (
          <TimelinePanel
            title="Planning snapshot unavailable"
            body="The planning snapshot could not be loaded. The plan may not be generated yet."
            href={`/events/${eventId}/planning`}
          />
        ) : serviceCount === 0 ? (
          <TimelinePanel
            title="No services to schedule yet"
            body="Generate or add services to this plan before viewing the timeline."
            href={`/events/${eventId}/planning`}
          />
        ) : schedule === null ? (
          <TimelinePanel
            title="Event dates not set"
            body="Set the event start and end dates to position services on the calendar."
            href={`/events/${eventId}/planning`}
          />
        ) : (
          <Gantt
            range={schedule.range}
            lanes={schedule.lanes}
            items={schedule.items}
            nowMarker={schedule.nowMarker}
            granularity="day"
          />
        )}
      </div>
    </main>
  );
}

function TimelinePanel({
  title,
  body,
  href,
}: {
  readonly title: string;
  readonly body: string;
  readonly href: string;
}) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-start gap-3 rounded-lg border border-dashed border-rule bg-eo-card p-6">
      <h2 className="font-serif text-[18px] font-medium text-ink">{title}</h2>
      <p className="text-[13px] text-ink-4">{body}</p>
      <Button asChild variant="outline">
        <Link href={href}>Back to planning</Link>
      </Button>
    </div>
  );
}
