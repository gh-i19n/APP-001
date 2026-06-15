"use client";

import { Button } from "@eventorch/ui/components/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { Gantt } from "@eventorch/ui/lib/gantt";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { DesignShell } from "../dashboards/shared/design-shell";

export function DeliveryScheduleView() {
  const router = useRouter();
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  return (
    <DesignShell active="delivery" useRail={false}>
      {(data) => (
        <section className="w-full px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pb-14">
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-accent">
              Delivery
            </p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
              Schedule
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-4">
              Review service timing, dependencies, progress, and the critical
              path against the event date.
            </p>
          </div>

          <div className="space-y-3 sm:hidden">
            {(data.schedule?.items ?? []).length > 0 ? (
              data.schedule?.items.map((item) => (
                <ScheduleItemCard eventId={eventId} item={item} key={item.id} />
              ))
            ) : (
              <ScheduleEmptyState
                eventId={eventId}
                hasEventDates={data.event.dates !== null}
              />
            )}
          </div>

          <Card className="hidden border border-rule bg-eo-card py-0 sm:flex">
            <CardContent className="p-0">
              <Gantt
                emptyState={
                  <ScheduleEmptyState
                    eventId={eventId}
                    hasEventDates={data.event.dates !== null}
                  />
                }
                granularity="week"
                items={data.schedule?.items ?? []}
                lanes={data.schedule?.lanes ?? []}
                nowMarker={data.schedule?.nowMarker}
                onItemClick={(item) => {
                  if (eventId) {
                    router.push(`/events/${eventId}/services/${item.id}`);
                  }
                }}
                range={
                  data.schedule?.range ?? {
                    start: new Date(),
                    end: new Date(),
                  }
                }
              />
            </CardContent>
          </Card>
        </section>
      )}
    </DesignShell>
  );
}

export function DeliveryRunOfShowView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  return (
    <DesignShell active="delivery" useRail={false}>
      {(data) => {
        const scheduledItems = [...(data.schedule?.items ?? [])].sort(
          (left, right) => left.start.getTime() - right.start.getTime(),
        );

        return (
          <section className="mx-auto w-full max-w-5xl px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pb-14">
            <div className="mb-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-accent">
                Delivery
              </p>
              <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
                Run of Show
              </h1>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-4">
                A chronological delivery sequence generated from the current
                service schedule. Open a service to refine its execution work.
              </p>
            </div>

            {scheduledItems.length === 0 ? (
              <ScheduleEmptyState
                eventId={eventId}
                hasEventDates={data.event.dates !== null}
              />
            ) : (
              <ol className="space-y-3">
                {scheduledItems.map((item, index) => (
                  <li key={item.id}>
                    <Card className="border border-rule bg-eo-card py-4">
                      <CardContent className="flex flex-col items-stretch gap-3 px-4 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-tint font-mono text-xs font-semibold text-accent">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">
                            {item.label}
                          </p>
                          <p className="mt-1 text-xs text-ink-5">
                            {formatDateRange(item.start, item.end)}
                            {item.critical ? " · Critical path" : ""}
                          </p>
                        </div>
                        {eventId ? (
                          <Button
                            asChild
                            className="w-full border-rule text-accent sm:w-auto"
                            size="sm"
                            variant="outline"
                          >
                            <Link
                              href={`/events/${eventId}/services/${item.id}`}
                            >
                              Open service
                              <Icon name="ChevronRight" size={13} />
                            </Link>
                          </Button>
                        ) : null}
                      </CardContent>
                    </Card>
                  </li>
                ))}
              </ol>
            )}
          </section>
        );
      }}
    </DesignShell>
  );
}

function ScheduleItemCard({
  eventId,
  item,
}: {
  readonly eventId: string | undefined;
  readonly item: {
    readonly id: string;
    readonly label: string;
    readonly start: Date;
    readonly end: Date;
    readonly progress?: number;
    readonly critical?: boolean;
  };
}) {
  return (
    <Card className="border border-rule bg-eo-card py-4">
      <CardContent className="px-4">
        <div className="flex items-start gap-3">
          <span className="mt-1 size-2 shrink-0 rounded-full bg-accent" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink">{item.label}</p>
            <p className="mt-1 text-xs text-ink-5">
              {formatDateRange(item.start, item.end)}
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

function ScheduleEmptyState({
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
          ? "Add service timing to build the schedule"
          : "Set the event dates to build the schedule"}
      </h2>
      <p className="mt-1 max-w-md text-sm text-ink-4">
        The delivery schedule is generated from event dates, service timing, and
        dependencies.
      </p>
      {eventId ? (
        <Button asChild className="mt-4" size="sm">
          <Link href={`/events/${eventId}/delivery/services`}>
            Review services
          </Link>
        </Button>
      ) : null}
    </div>
  );
}

function formatDateRange(start: Date, end: Date): string {
  const formatter = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const startLabel = formatter.format(start);
  const endLabel = formatter.format(end);
  return startLabel === endLabel ? startLabel : `${startLabel} - ${endLabel}`;
}
