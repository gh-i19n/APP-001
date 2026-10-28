"use client";

import { getEventLifecyclePath } from "@/features/event-workspace/utilities/event-routing";
import {
  eventTypeOptions,
  type EventPortfolioUpcomingEvent,
} from "@eventorch/api/contracts/orchestration";
import { Icon } from "@eventorch/icons";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import {
  asCalendarDate,
  calculateDaysBetween,
  formatViewerCalendarDate,
} from "@eventorch/ui/lib/utils/date-time";
import {
  ContentPanel,
  ContentPanelBody,
  ContentPanelHeader,
  ContentPanelTitle,
} from "@eventorch/ui/components/content-panel";
import Link from "next/link";

interface UpcomingEventsProps {
  readonly items: readonly EventPortfolioUpcomingEvent[];
  readonly asOf: string;
}

/** Calculates whole calendar days so the countdown does not drift with the current time of day. */
function daysUntil(startDate: string, asOf: string): number | null {
  const start = asCalendarDate(startDate);
  const today = asCalendarDate(asOf);
  return start && today ? calculateDaysBetween(today, start) : null;
}

/** Shows the nearest dated events as a quiet timeline instead of duplicating full event cards. */
export function UpcomingEvents({ items, asOf }: UpcomingEventsProps) {
  if (items.length === 0) {
    return (
      <EmptyState
        className="h-full min-h-0 border-solid bg-surface p-6 md:p-6"
        icon={<Icon name="Calendar" />}
        title="No upcoming events"
        description="Add a start date to an event to see it here."
      />
    );
  }

  return (
    <ContentPanel className="h-full min-h-0 overflow-hidden">
      <ContentPanelHeader>
        <div className="flex items-center gap-3">
          <Icon strokeWidth={1.5} name="Calendar" size={16} />
          <ContentPanelTitle className="text-base font-semibold">
            Upcoming events
          </ContentPanelTitle>
        </div>
      </ContentPanelHeader>
      <ContentPanelBody
        aria-label="Upcoming event list"
        className="min-h-0 flex-1 overflow-y-auto"
        role="region"
        tabIndex={0}
      >
        <ul className="m-0 list-none space-y-2">
          {items.map((item) => {
            const days = daysUntil(item.startDate, asOf);
            const typeLabel =
              eventTypeOptions.find((option) => option.value === item.eventType)
                ?.label ?? "Event";
            const name =
              item.name && item.name !== "Drafting event…"
                ? item.name
                : "Untitled event";
            const day = formatViewerCalendarDate(item.startDate, {
              day: "numeric",
            });
            const month = formatViewerCalendarDate(item.startDate, {
              month: "short",
            });

            return (
              <li key={item.id}>
                <Link
                  className="flex items-center gap-3 rounded-lg bg-surface-subtle p-3 border border-transparent hover:border-border"
                  href={getEventLifecyclePath(
                    item.id,
                    item.status ?? "PLANNING",
                    item.slug,
                  )}
                >
                  <div className="w-14 shrink-0 text-center">
                    <span className="block text-xl font-semibold text-foreground">
                      {day}
                    </span>
                    <span className="block text-[10px] font-medium uppercase tracking-[0.08em] text-foreground-muted">
                      {month}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-primary">
                      {name}
                    </div>
                    <div className="mt-1 text-xs text-foreground-muted">
                      {typeLabel} ·{" "}
                      <span>
                        {days === null
                          ? "Date unavailable"
                          : days === 0
                            ? "Today"
                            : `${days} day${days === 1 ? "" : "s"} away`}
                      </span>
                    </div>
                  </div>
                  <Icon
                    className="shrink-0 text-foreground-muted"
                    name="ArrowRight2"
                    size={14}
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </ContentPanelBody>
    </ContentPanel>
  );
}
