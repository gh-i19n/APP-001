"use client";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { formatDateRange } from "@eventorch/ui/lib/utils";
import Link from "next/link";
import { getEventLifecyclePath } from "../../lib/event-routing";
import {
  eventTypeOptions,
  type EventApiListItem,
} from "../../types/orchestration";

interface UpcomingEventsProps {
  readonly items: readonly EventApiListItem[];
}

const MS_PER_DAY = 1000 * 60 * 60 * 24;

/** Calculates whole calendar days so the countdown does not drift with the current time of day. */
function daysUntil(startDate: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(`${startDate}T00:00:00`);
  return Math.round((start.getTime() - today.getTime()) / MS_PER_DAY);
}

/** Shows the nearest dated events as a quiet timeline instead of duplicating full event cards. */
export function UpcomingEvents({ items }: UpcomingEventsProps) {
  const upcoming = items
    .filter(
      (item) =>
        item.startDate &&
        item.status !== "COMPLETED" &&
        item.status !== "CANCELLED" &&
        daysUntil(item.startDate) >= 0,
    )
    .sort(
      (left, right) => daysUntil(left.startDate!) - daysUntil(right.startDate!),
    )
    .slice(0, 3);

  if (upcoming.length === 0) {
    return (
      <Empty className="min-h-48 bg-surface p-6 shadow-xs">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon name="Calendar" />
          </EmptyMedia>
          <EmptyTitle>No upcoming dates</EmptyTitle>
          <EmptyDescription>
            Dated active events will appear here.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="divide-y divide-border rounded-xl bg-surface px-5 shadow-xs">
      {upcoming.map((item) => {
        const days = daysUntil(item.startDate!);
        const typeLabel =
          eventTypeOptions.find((option) => option.value === item.eventType)
            ?.label ?? "Event";
        const name =
          item.name && item.name !== "Drafting event…"
            ? item.name
            : "Untitled event";
        const start = new Date(`${item.startDate}T00:00:00`);

        return (
          <Link
            className="group flex gap-4 py-4 no-underline"
            href={getEventLifecyclePath(
              item.id,
              item.status ?? "PLANNING",
              item.slug,
            )}
            key={item.id}
          >
            <div className="w-14 shrink-0 text-center">
              <span className="block text-xl font-semibold text-foreground">
                {start.getDate()}
              </span>
              <span className="block text-xs font-medium uppercase text-foreground-muted">
                {start.toLocaleDateString(undefined, { month: "short" })}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-foreground transition-colors group-hover:text-primary">
                {name}
              </div>
              <div className="mt-1 text-xs text-foreground-muted">
                {typeLabel} · {formatDateRange(item.startDate, item.endDate)}
              </div>
              <div className="mt-2 text-xs font-medium text-primary">
                {days === 0
                  ? "Today"
                  : `${days} day${days === 1 ? "" : "s"} away`}
              </div>
            </div>
            <Icon
              className="mt-1 shrink-0 text-foreground-muted"
              name="ChevronRight"
              size={14}
            />
          </Link>
        );
      })}
    </div>
  );
}
