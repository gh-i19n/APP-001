"use client";

import { useSidebar } from "@eventorch/ui/components/sidebar";
import { FallbackValue } from "@eventorch/ui/lib/utils/fallback-value";
import { EventSwitcher } from "./event-switcher";
import type { EventBlueprint } from "../types/orchestration";

interface OrchestrationSidebarHeaderProperties {
  readonly blueprint: EventBlueprint;
  readonly eventId: string;
}

export function OrchestrationSidebarHeader({
  blueprint,
  eventId,
}: OrchestrationSidebarHeaderProperties) {
  const { state } = useSidebar();
  const isCollapsed = state === "collapsed";

  return (
    <div className={isCollapsed ? "w-full" : "w-full space-y-2"}>
      <EventSwitcher blueprint={blueprint} eventId={eventId} />
      {isCollapsed ? null : (
        <FallbackValue
          className="block truncate px-2 text-xs text-sidebar-foreground/60"
          isFallback={blueprint.fallbackFields.includes("organizer")}
        >
          {blueprint.organizer}
        </FallbackValue>
      )}
    </div>
  );
}
