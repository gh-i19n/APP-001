"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AiGeneratedMarker } from "@eventorch/ui/components/ai-generated-marker";
import { Gantt } from "@eventorch/ui/components/gantt/index";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  SegmentedControl,
  SegmentedControlOption,
} from "@eventorch/ui/components/workflow-controls";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";

import { usePlanningDashboardSnapshotByEvent } from "@/features/event-workspace/hooks/use-planning";
import {
  ArrangementToggle,
  OrientationToggle,
  OverlayToggle,
  type GraphArrangement,
  type GraphOrientation,
  type GraphOverlay,
} from "@/features/service-engagements/components/graph-arrangement";
import { PlanningGraph } from "@/features/service-engagements/components/planning-graph";
import { buildSchedule } from "@/features/service-engagements/utilities/scheduling-engine";

type ViewMode = "graph" | "gantt";

export function GraphView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const snapshot = snapshotQuery.data;
  const [arrangement, setArrangement] =
    useState<GraphArrangement>("critical-path");
  const [orientation, setOrientation] = useState<GraphOrientation>("TB");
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
    <main className="flex h-svh flex-col overflow-hidden bg-surface text-foreground md:h-screen">
      <header className="flex shrink-0 flex-col gap-3 border-b border-border bg-surface px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex w-full min-w-0 items-center gap-3 lg:w-auto">
          <ActionButton
            type="button"
            size="sm"
            variant="outline"
            href={`/events/${eventId}/coordination/master-plan?view=dependencies`}
            icon={<Icon name="ArrowLeft2" size={14} />}
            isLeftIconVisible
          >
            Master Plan
          </ActionButton>
          <div className="min-w-0">
            <AiGeneratedMarker label="Service dependency graph" />
            <h1 className="truncate font-sans text-lg font-medium tracking-tight text-foreground">
              {snapshot?.overview.eventName ?? "Planning graph"}
            </h1>
          </div>
        </div>
        <div className="flex w-full shrink-0 items-center gap-2 overflow-x-auto pb-1 lg:w-auto lg:gap-3 lg:pb-0">
          <SegmentedControl
            onValueChange={(next) => {
              if (next) setViewMode(next as ViewMode);
            }}
            size="sm"
            type="single"
            value={viewMode}
            variant="outline"
          >
            <SegmentedControlOption
              aria-label="Graph view"
              className="px-3"
              value="graph"
            >
              <Icon name="Diagram" size={13} />
              <span className="text-xs">Graph</span>
            </SegmentedControlOption>
            <SegmentedControlOption
              aria-label="Timeline view"
              className="px-3"
              value="gantt"
            >
              <Icon name="Calendar" size={13} />
              <span className="text-xs">Timeline</span>
            </SegmentedControlOption>
          </SegmentedControl>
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
            <StatusPill className="shrink-0" variant="outline">
              {snapshot.serviceGraph.nodes.length} services ·{" "}
              {snapshot.dependencyGraph.edges.length} dependencies
            </StatusPill>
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
            <div className="p-4 rounded-lg bg-surface border border-border text-center">
              <p className="text-foreground-muted text-xs leading-normal m-0">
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
