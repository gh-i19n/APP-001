"use client";

import { useEventList } from "@/features/event-workspace/hooks/use-planner-event";
import { mapPathToEvent } from "@/features/event-workspace/utilities/event-routing";
import type {
  EventApiListItem,
  EventBlueprint,
} from "@eventorch/api/contracts/orchestration";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { cn } from "@eventorch/ui/lib/utils";
import { formatViewerCalendarDate } from "@eventorch/ui/lib/utils/date-time";
import {
  ActionMenuRoot,
  ActionMenuContent,
  ActionMenuItem,
  ActionMenuLabel,
  ActionMenuSeparator,
  ActionMenuTrigger,
} from "@eventorch/ui/components/menu-composition";
import { useWorkspaceSidebarState } from "@eventorch/ui/components/workspace-sidebar";
import { usePathname, useRouter } from "next/navigation";

interface EventSwitcherProperties {
  readonly blueprint: EventBlueprint;
  readonly eventId: string;
}

const formatEventDate = (event: EventApiListItem): string => {
  const date = event.startDate ?? event.endDate;

  if (!date) return "Date not set";

  return (
    formatViewerCalendarDate(date, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }) ?? date
  );
};

/**
 * Sidebar-menu event switcher. Selecting an event keeps the planner on the
 * section they were already viewing (see mapPathToEvent) instead of routing
 * them back to that event's overview page.
 */
export function EventSwitcher({ blueprint, eventId }: EventSwitcherProperties) {
  const router = useRouter();
  const pathname = usePathname();
  const { isMobile, collapsed, closeMobileNavigation } =
    useWorkspaceSidebarState();
  const { data } = useEventList({
    page: 0,
    size: 20,
    sort: "createdAt,desc",
  });
  const events = data?.content ?? [];
  const activeEvent = events.find((event) => event.id === eventId);
  const activeName = activeEvent?.name ?? blueprint.name;
  const activeMeta = activeEvent
    ? `${formatEventDate(activeEvent)} · ${activeEvent.totalServices} services`
    : `${blueprint.dateRange} · ${blueprint.totalServices} services`;

  const switchEvent = (event: EventApiListItem) => {
    if (isMobile) closeMobileNavigation();
    router.push(mapPathToEvent(pathname, eventId, event.slug ?? event.id));
  };

  return (
    <div className="flex w-full justify-center">
        <ActionMenuRoot>
          <ActionMenuTrigger asChild>
            <ActionButton
              type="button"
              variant="ghost"
              size="lg"
              ariaLabel={`Switch event. Current event: ${activeName}`}
              className={cn(
                "h-auto w-full justify-start gap-3 px-2 py-2 text-sidebar-foreground data-[state=open]:bg-sidebar-accent",
                "data-[state=open]:text-sidebar-accent-foreground",
              )}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-surface-subtle text-xl italic text-foreground">
                e
              </span>
              <span
                className={cn(
                  "min-w-0 flex-1 text-left",
                  collapsed && "hidden",
                )}
              >
                <span className="block truncate text-sm font-semibold">
                  {activeName}
                </span>
                <span className="block truncate text-xs text-sidebar-foreground/60">
                  {activeMeta}
                </span>
              </span>
              <Icon
                className={cn("shrink-0", collapsed && "hidden")}
                name="ArrowSwapVertical"
                size={14}
              />
            </ActionButton>
          </ActionMenuTrigger>
          <ActionMenuContent
            align="start"
            className="w-(--radix-dropdown-menu-trigger-width) min-w-64 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            sideOffset={12}
          >
            <ActionMenuLabel className="text-xs text-foreground-muted">
              Events
            </ActionMenuLabel>
            {events.map((event) => {
              const isSelected = event.id === eventId;

              return (
                <ActionMenuItem
                  className="gap-2 p-2"
                  key={event.id}
                  onClick={() => switchEvent(event)}
                >
                  <div className="grid size-7 shrink-0 place-items-center rounded-md border bg-sidebar">
                    <Icon
                      name={isSelected ? "TickCircle" : "Calendar"}
                      size={15}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {event.name ?? "Untitled event"}
                    </p>
                    <p className="truncate text-xs text-foreground-muted">
                      {formatEventDate(event)} · {event.status ?? "Planning"}
                    </p>
                  </div>
                </ActionMenuItem>
              );
            })}
            <ActionMenuSeparator />
            <ActionMenuItem
              className="gap-2 p-2"
              onClick={() => {
                if (isMobile) closeMobileNavigation();
                router.push("/events");
              }}
            >
              <div className="grid size-7 place-items-center rounded-md border bg-transparent">
                <Icon name="Calendar" size={15} />
              </div>
              <span className="font-medium text-foreground-muted">
                View all events
              </span>
            </ActionMenuItem>
          </ActionMenuContent>
        </ActionMenuRoot>
    </div>
  );
}
