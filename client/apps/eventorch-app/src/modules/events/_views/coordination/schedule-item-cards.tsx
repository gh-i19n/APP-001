"use client";

import { Button } from "@eventorch/ui/components/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";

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

export function ScheduleItemCard({
  eventId,
  item,
}: {
  readonly eventId: string | undefined;
  readonly item: ScheduleCardItem;
}) {
  return (
    <Card className="border border-rule-2 bg-eo-card py-4">
      <CardContent className="px-4">
        <div className="flex items-start gap-3">
          <span className="mt-1 size-2 shrink-0 rounded-full bg-accent" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">{item.label}</p>
            <p className="mt-1 text-xs text-ink-5">
              {formatScheduleDateRange(item.start, item.end)}
              {item.critical ? " · Critical path" : ""}
            </p>
            <p className="mt-2 text-xs text-ink-4">
              {Math.round(item.progress ?? 0)}% complete
            </p>
          </div>
        </div>
        {eventId ? (
          <Button
            asChild
            className="mt-4 w-full border-rule text-accent"
            size="sm"
            variant="outline"
          >
            <Link href={`/events/${eventId}/services/${item.id}`}>
              Open service
              <Icon name="ChevronRight" size={13} />
            </Link>
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function ScheduleEmptyState({
  eventId,
  hasEventDates,
}: {
  readonly eventId: string | undefined;
  readonly hasEventDates: boolean;
}) {
  return (
    <div className="flex min-h-80 flex-col items-center justify-center p-6 text-center">
      <span className="grid size-10 place-items-center rounded-full bg-accent-tint text-accent">
        <Icon name="Calendar" size={18} />
      </span>
      <h2 className="mt-3 font-serif text-lg font-semibold text-ink">
        {hasEventDates
          ? "Add service timing to build the timeline"
          : "Set the event dates to build the timeline"}
      </h2>
      <p className="mt-1 max-w-md text-sm text-ink-4">
        The master plan timeline is generated from event dates, service timing,
        and dependencies.
      </p>
      {eventId ? (
        <Button asChild className="mt-4" size="sm">
          <Link href={`/events/${eventId}/coordination/services`}>
            Review services
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
