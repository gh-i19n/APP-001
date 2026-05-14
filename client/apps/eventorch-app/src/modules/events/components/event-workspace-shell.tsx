"use client";

import {
  DashboardShell,
  type DashboardNavItem,
} from "@eventorch/ui/lib/dashboard";
import { EventSidebarContent } from "./event-sidebar-content";
import { LifecycleRail } from "./lifecycle-rail";
import { OrchestrationDashboardHeader } from "./orchestration-dashboard-header";
import { OrchestrationSidebarHeader } from "./orchestration-sidebar-slots";
import { eventBlueprint as fallbackBlueprint } from "../_views/orchestration-dashboard/data";
import { usePlannerEventBlueprint } from "../hooks/use-planner-event";
import type { EventBlueprint, EventStatus } from "../types/orchestration";
import type { ReactNode } from "react";

interface EventWorkspaceShellProperties {
  readonly activeStage: EventStatus;
  readonly eventId?: string;
  readonly children: (context: {
    readonly blueprint: EventBlueprint;
    readonly isFetching: boolean;
  }) => ReactNode;
}

export function EventWorkspaceShell({
  activeStage,
  eventId,
  children,
}: EventWorkspaceShellProperties) {
  const selectedEventId = eventId ?? fallbackBlueprint.id;
  const {
    data: blueprint,
    isError,
    isFetching,
  } = usePlannerEventBlueprint(selectedEventId);
  const eventBlueprint = blueprint ?? fallbackBlueprint;
  const stageNavItems: ReadonlyArray<
    Omit<DashboardNavItem, "isActive"> & { readonly key: EventStatus }
  > = [
    {
      key: "PLANNING",
      name: "Planning",
      url: `/events/${selectedEventId}/planning`,
      icon: "DocumentText",
    },
    {
      key: "COORDINATION",
      name: "Coordination",
      url: `/events/${selectedEventId}/coordination`,
      icon: "Profile2User",
    },
    {
      key: "EXECUTION",
      name: "Execution",
      url: `/events/${selectedEventId}/execution`,
      icon: "Element3",
    },
  ];
  const stageNav = stageNavItems.map(({ key, ...item }) => ({
    ...item,
    isActive: key === activeStage,
  }));

  return (
    <DashboardShell
      showSidebarTrigger={true}
      sidebar={{
        collapsible: `icon`,
        variant: `floating`,
        children: (
          <EventSidebarContent
            activeStage={activeStage}
            blueprint={eventBlueprint}
            eventId={selectedEventId}
          />
        ),
        headerContent: (
          <OrchestrationSidebarHeader
            blueprint={eventBlueprint}
            eventId={selectedEventId}
          />
        ),
        navMain: stageNav,
        navMainTitle: "Lifecycle",
      }}
    >
      {/*<main className={`bg-gray/30 m-5 ml-0 overflow-hidden rounded-2xl h-screen`}>*/}
      <OrchestrationDashboardHeader
        activeStage={activeStage}
        blueprint={eventBlueprint}
        isFetching={isFetching}
      />
      <LifecycleRail activeStatus={activeStage} />
      <section className="p-6">
        {isError ? (
          <div className="mb-4 rounded-lg border border-danger-100 bg-danger-50 px-4 py-3 text-sm text-danger">
            Unable to refresh event data. Showing the planner defaults for now.
          </div>
        ) : null}
        {children({ blueprint: eventBlueprint, isFetching })}
      </section>
      {/*</main>*/}
    </DashboardShell>
  );
}
