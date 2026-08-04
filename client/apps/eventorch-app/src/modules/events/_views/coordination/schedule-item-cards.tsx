"use client";

import { MainButton } from "@eventorch/ui/lib/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Icon } from "@eventorch/ui/lib/icons/icon";

export interface ScheduleCardItem {
  readonly id: string;
  readonly label: string;
  readonly start: Date;
  readonly end: Date;
  readonly progress?: number;
  readonly critical?: boolean;
}

export function formatScheduleDateRange(start: Date, end: Date): string {
  const formatter = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const startLabel = formatter.format(start);
  const endLabel = formatter.format(end);
  return startLabel === endLabel ? startLabel : `${startLabel} - ${endLabel}`;
}

/**
 * Renders one row of the Master Plan's read-only timeline: a schedule item's
 * label, date range, critical-path flag, and rough completion percentage,
 * with a link into its service detail page when an event is known.
 */
export function ScheduleItemCard({
  eventId,
  item,
}: {
  readonly eventId: string | undefined;
  readonly item: ScheduleCardItem;
}) {
  return (
    <Card className="border border-border-strong bg-surface py-4">
      <CardContent className="px-4">
        <div className="flex items-start gap-3">
          <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">{item.label}</p>
            <p className="mt-1 text-xs text-foreground-muted">
              {formatScheduleDateRange(item.start, item.end)}
              {item.critical ? " · Critical path" : ""}
            </p>
            <p className="mt-2 text-xs text-foreground-muted">
              {Math.round(item.progress ?? 0)}% complete
            </p>
          </div>
        </div>
        {eventId ? (
          <MainButton
            className="mt-4 w-full border-border text-primary"
            href={`/events/${eventId}/services/${item.id}`}
            icon={<Icon name="ChevronRight" size={13} />}
            isRightIconVisible
            size="sm"
            variant="outline"
          >
            Open service
          </MainButton>
        ) : null}
      </CardContent>
    </Card>
  );
}

/**
 * Explains why the timeline has nothing to show yet — either the event has
 * no dates set, or dates exist but no service has timing recorded against
 * them — and points the planner at the next screen that would fix it.
 */
export function ScheduleEmptyState({
  eventId,
  hasEventDates,
}: {
  readonly eventId: string | undefined;
  readonly hasEventDates: boolean;
}) {
  return (
    <Empty className="min-h-80">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon name="Calendar" size={20} />
        </EmptyMedia>
        <EmptyTitle>
          {hasEventDates
            ? "Add service timing to build the timeline"
            : "Set the event dates to build the timeline"}
        </EmptyTitle>
        <EmptyDescription>
          The master plan timeline is generated from event dates, service
          timing, and dependencies.
        </EmptyDescription>
      </EmptyHeader>
      {eventId ? (
        <EmptyContent>
          <MainButton
            href={`/events/${eventId}/coordination/services`}
            size="sm"
          >
            Review services
          </MainButton>
        </EmptyContent>
      ) : null}
    </Empty>
  );
}
