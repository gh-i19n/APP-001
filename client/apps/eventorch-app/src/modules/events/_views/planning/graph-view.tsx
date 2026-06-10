"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@eventorch/ui/components/toggle-group";
import { Gantt } from "@eventorch/ui/lib/gantt";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import { usePlanningDashboardSnapshotByEvent } from "../../hooks/use-corporate-plan";
import {
  ArrangementToggle,
  OrientationToggle,
  OverlayToggle,
  type GraphArrangement,
  type GraphOrientation,
  type GraphOverlay,
} from "./graph-arrangement";
import { PlanningGraph } from "./planning-graph";
import { buildSchedule } from "./scheduling-engine";

type ViewMode = "graph" | "gantt";

export function GraphView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const snapshot = snapshotQuery.data;
  const [arrangement, setArrangement] =
    useState<GraphArrangement>("critical-path");
  const [orientation, setOrientation] = useState<GraphOrientation>("TB");
  const searchParams = useSearchParams();
  const [overlays, setOverlays] = useState<GraphOverlay[]>([
    "risks",
    "blockers",
  ]);
  const [viewMode, setViewMode] = useState<ViewMode>("graph");

  const schedule = useMemo(
    () => (snapshot ? buildSchedule(snapshot, new Date()) : null),
    [snapshot],
  );

  return (
    <main className="flex h-svh flex-col overflow-hidden bg-paper text-ink md:h-screen">
      <header className="flex shrink-0 flex-col gap-3 border-b border-rule bg-eo-card px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex w-full min-w-0 items-center gap-3 lg:w-auto">
          <Button asChild size="sm" variant="outline">
            <Link href={`/events/${eventId}/planning`}>
              <Icon name="ArrowLeft" size={14} />
              Planning
            </Link>
          </Button>
          <div className="min-w-0">
            <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase">
              04 - Service dependency graph
            </div>
            <h1 className="truncate font-serif text-[18px] font-medium tracking-[-0.01em] text-ink">
              {snapshot?.overview.eventName ?? "Planning graph"}
            </h1>
          </div>
        </div>
        <div className="flex w-full shrink-0 items-center gap-2 overflow-x-auto pb-1 lg:w-auto lg:gap-3 lg:pb-0">
          <ToggleGroup
            onValueChange={(next) => {
              if (next) setViewMode(next as ViewMode);
            }}
            size="sm"
            type="single"
            value={viewMode}
            variant="outline"
          >
            <ToggleGroupItem
              aria-label="Graph view"
              className="px-3"
              value="graph"
            >
              <Icon name="Diagram" size={13} />
              <span className="text-[12px]">Graph</span>
            </ToggleGroupItem>
            <ToggleGroupItem
              aria-label="Timeline view"
              className="px-3"
              value="gantt"
            >
              <Icon name="Calendar" size={13} />
              <span className="text-[12px]">Timeline</span>
            </ToggleGroupItem>
          </ToggleGroup>
          {viewMode === "graph" ? (
            <>
              <ArrangementToggle
                onChange={setArrangement}
                value={arrangement}
              />
              <OrientationToggle
                onChange={setOrientation}
                value={orientation}
              />
              <OverlayToggle onChange={setOverlays} value={overlays} />
            </>
          ) : null}
          {snapshot ? (
            <Badge className="shrink-0" variant="outline">
              {snapshot.serviceGraph.nodes.length} services ·{" "}
              {snapshot.dependencyGraph.edges.length} dependencies
            </Badge>
          ) : null}
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1">
        {viewMode === "gantt" && schedule ? (
          <Gantt
            className="absolute inset-0 !h-auto !min-h-0 rounded-none border-0"
            range={schedule.range}
            lanes={schedule.lanes}
            items={schedule.items}
            nowMarker={schedule.nowMarker}
            granularity="day"
            laneColumnLabel="Service"
          />
        ) : viewMode === "gantt" ? (
          <div className="flex w-full items-center justify-center p-6">
            <div className="p-4 rounded-lg bg-eo-card border border-rule text-center">
              <p className="text-ink-4 text-[12.5px] leading-[1.45] m-0">
                {!snapshot
                  ? "Planning snapshot unavailable."
                  : "Event dates not set — set the event start and end dates to view the timeline."}
              </p>
            </div>
          </div>
        ) : (
          <PlanningGraph
            arrangement={arrangement}
            eventId={eventId}
            orientation={orientation}
            overlays={overlays}
          />
        )}
      </div>
    </main>
  );
}
