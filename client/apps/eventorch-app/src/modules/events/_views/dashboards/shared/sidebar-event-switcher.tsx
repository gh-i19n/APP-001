"use client";

import { EventSwitcher } from "@eventorch/ui/lib/event-switcher";
import { useRouter } from "next/navigation";
import { useEventList } from "../../../hooks/use-planner-event";
import { getEventLifecyclePath } from "../../../lib/event-routing";
import { useEventorchDesignData } from "./use-design-dashboard-data";

/**
 * Self-contained event switcher for the sidebar rail. Wires the shared
 * @eventorch/ui EventSwitcher to the planner's event list and navigation so
 * the EventSidebar itself stays a thin, prop-driven component. Styled for the
 * dark sidebar surface rather than the light top bar.
 */
export function SidebarEventSwitcher() {
  const router = useRouter();
  const { data: designData, eventId } = useEventorchDesignData();
  const { data: eventList } = useEventList({ size: 50 });

  const eventName = designData?.event.name ?? "Select an event";
  const eventClient = designData?.event.client ?? "Eventorch";

  return (
    <EventSwitcher
      badge={eventClient.slice(0, 2).toUpperCase()}
      className="h-auto w-full max-w-none border-sidebar-foreground/15 bg-sidebar-foreground/[0.06] px-2 py-2 hover:border-sidebar-foreground/25 hover:bg-sidebar-foreground/10 [&_.text-ink]:text-sidebar-foreground [&_.text-ink-4]:text-sidebar-foreground/55 [&>svg]:text-sidebar-foreground/45"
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
        if (ev) {
          router.push(
            getEventLifecyclePath(ev.id, ev.status ?? "PLANNING", ev.slug),
          );
        }
      }}
      sublabel={eventName}
    />
  );
}
