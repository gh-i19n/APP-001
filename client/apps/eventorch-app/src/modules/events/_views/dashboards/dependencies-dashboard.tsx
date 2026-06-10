"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useParams } from "next/navigation";
import { PlanningGraph } from "../planning/planning-graph";
import { DesignShell } from "./shared/design-shell";

export function EventorchDependenciesDashboard() {
  const params = useParams<{ eventId: string }>();
  const eventId = params?.eventId ?? null;

  return (
    <DesignShell active="war-room" useRail={false}>
      {(data) => (
        <div className="animate-[eo-fade-in_180ms_ease-out]">
          <div className="border-b border-rule px-4 pb-5 pt-6 sm:px-6 lg:px-10 lg:pb-6 lg:pt-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-2">
                  04 - Service relationships
                </div>
                <h1 className="font-serif text-[32px] font-normal tracking-[-0.015em] text-ink mb-1.5 m-0">
                  Dependencies
                </h1>
                <p className="text-ink-4 text-[13.5px] max-w-[680px]">
                  {data.dependencyEdges.length} dependency relationships across{" "}
                  {data.services.length} services, grouped by workstream lane.
                  Arrows point from a prerequisite to the service that depends
                  on it.
                </p>
              </div>
              {eventId ? (
                <Link
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[5px] border border-rule-2 bg-eo-card px-3 text-xs font-medium text-ink transition-[background,border-color,transform] duration-160 hover:border-ink-5 hover:bg-paper-2 sm:h-[26px] sm:w-auto sm:px-2.5 sm:text-[11px]"
                  href={`/events/${eventId}/planning/graph`}
                >
                  <Icon name="Diagram" size={12} />
                  Open full screen
                </Link>
              ) : null}
            </div>
          </div>

          <div className="px-4 pb-8 pt-5 sm:px-6 lg:px-10 lg:pb-10 lg:pt-6">
            <div className="h-[62svh] min-h-[440px] overflow-hidden rounded-lg border border-rule bg-eo-card sm:h-[calc(100svh-260px)] sm:min-h-[480px]">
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
        </div>
      )}
    </DesignShell>
  );
}
