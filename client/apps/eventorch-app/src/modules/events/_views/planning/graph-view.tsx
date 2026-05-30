"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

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

export function GraphView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const snapshot = snapshotQuery.data;
  const [arrangement, setArrangement] = useState<GraphArrangement>("workstream");
  const [orientation, setOrientation] = useState<GraphOrientation>("LR");
  const [overlays, setOverlays] = useState<GraphOverlay[]>([]);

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
              04 - Service dependency graph
            </div>
            <h1 className="truncate font-serif text-[18px] font-medium tracking-[-0.01em] text-ink">
              {snapshot?.overview.eventName ?? "Planning graph"}
            </h1>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <ArrangementToggle onChange={setArrangement} value={arrangement} />
          <OrientationToggle onChange={setOrientation} value={orientation} />
          <OverlayToggle onChange={setOverlays} value={overlays} />
          {snapshot ? (
            <Badge variant="outline">
              {snapshot.serviceGraph.nodes.length} services ·{" "}
              {snapshot.dependencyGraph.edges.length} dependencies
            </Badge>
          ) : null}
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1">
        <PlanningGraph
          arrangement={arrangement}
          eventId={eventId}
          orientation={orientation}
          overlays={overlays}
        />
      </div>
    </main>
  );
}
