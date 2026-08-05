"use client";

import { EventSwitcher } from "@eventorch/ui/lib/event-switcher";
import { cn } from "@eventorch/ui/lib/utils";
import { usePathname, useRouter } from "next/navigation";
import { useEventList } from "../../../hooks/use-planner-event";
import { mapPathToEvent } from "../../../lib/event-routing";
import { useEventorchDesignData } from "./use-design-dashboard-data";

/**
 * Self-contained event switcher for the sidebar rail. Wires the shared
 * @eventorch/ui EventSwitcher to the planner's event list and navigation so
 * the EventSidebar itself stays a thin, prop-driven component. Styled for the
 * dark sidebar surface rather than the light top bar.
 *
 * Switching events keeps the planner on the section they were already looking
 * at (see mapPathToEvent) rather than sending them back to the overview page.
 */
export function SidebarEventSwitcher() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: designData, eventId } = useEventorchDesignData();
  const { data: eventList } = useEventList({ size: 50 });

  const eventName = designData?.event.name ?? "Select an event";
  const eventClient = designData?.event.client ?? "Eventorch";

  return (
    <EventSwitcher
      badge={eventClient.slice(0, 2).toUpperCase()}
      className={cn("h-12 w-full max-w-none rounded-xl border-transparent bg-sidebar-foreground/6 px-2.5 py-2 hover:border-transparent hover:bg-sidebar-foreground/10 [&_.text-foreground-muted]:text-sidebar-foreground/55 [&_.text-foreground]:text-sidebar-foreground [&>svg]:text-sidebar-foreground/45")}
      items={(eventList?.content ?? []).map((ev) => ({
        id: ev.id,
        name: ev.name ?? "Untitled event",
        meta: ev.eventType?.replaceAll("_", " ") ?? "Event",
        isActive: ev.id === eventId || ev.slug === eventId,
      }))}
      label={eventClient}
      onBrowseAll={() => router.push("/events")}
      onSelect={(id) => {
        const ev = (eventList?.content ?? []).find((event) => event.id === id);
        if (ev && eventId) {
          router.push(
            mapPathToEvent(pathname, eventId, ev.slug ?? ev.id),
          );
        }
      }}
      sublabel={eventName}
    />
  );
}
