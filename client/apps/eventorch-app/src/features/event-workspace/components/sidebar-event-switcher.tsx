"use client";

import { EventSwitcher } from "@/features/event-workspace/components/workspace-event-switcher";
import { useEventorchDesignData } from "@/features/event-workspace/hooks/use-design-dashboard-data";
import { useEventList } from "@/features/event-workspace/hooks/use-planner-event";
import { mapPathToEvent } from "@/features/event-workspace/utilities/event-routing";
import { cn } from "@eventorch/ui/lib/utils";
import { usePathname, useRouter } from "next/navigation";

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
      className={cn(
        "h-11 w-full max-w-none rounded-md border-transparent bg-transparent px-2 py-1.5 hover:border-transparent hover:bg-sidebar-accent/60 [&_.text-foreground-muted]:text-sidebar-foreground/55 [&_.text-foreground]:text-sidebar-foreground [&>svg]:text-sidebar-foreground/45",
        "group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:p-1 group-data-[collapsible=icon]:[&>span:not(:first-child)]:hidden group-data-[collapsible=icon]:[&>svg]:hidden",
      )}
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
        if (!ev) return;
        router.push(
          eventId
            ? mapPathToEvent(pathname, eventId, ev.slug ?? ev.id)
            : `/events/${ev.slug ?? ev.id}/overview`,
        );
      }}
      sublabel={eventName}
    />
  );
}
