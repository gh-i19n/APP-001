"use client";

import { Button } from "@eventorch/ui/components/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DesignShell } from "../dashboards/shared/design-shell";
import {
  ScheduleEmptyState,
  formatScheduleDateRange,
} from "../coordination/schedule-item-cards";
import { LiveTasksPanel } from "./live-tasks-panel";

export function RunOfShowView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  return (
    <DesignShell active="culmination">
      {(data) => {
        const scheduledItems = [...(data.schedule?.items ?? [])].sort(
          (left, right) => left.start.getTime() - right.start.getTime(),
        );

        return (
          <section className="mx-auto w-full max-w-5xl px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pb-14">
            <div className="mb-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                Culmination
              </p>
              <h1 className="mt-1 font-sans text-3xl font-semibold text-foreground">
                Run of Show
              </h1>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-foreground-muted">
                A chronological delivery sequence generated from the current
                service schedule. Open a service to refine its execution work.
              </p>
            </div>

            <LiveTasksPanel eventId={eventId} />

            {scheduledItems.length === 0 ? (
              <ScheduleEmptyState
                eventId={eventId}
                hasEventDates={data.event.dates !== null}
              />
            ) : (
              <ol className="space-y-3">
                {scheduledItems.map((item, index) => (
                  <li key={item.id}>
                    <Card className="border border-border-strong bg-surface py-4">
                      <CardContent className="flex flex-col items-stretch gap-3 px-4 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-subtle font-mono text-xs font-semibold text-primary">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {item.label}
                          </p>
                          <p className="mt-1 text-xs text-foreground-muted">
                            {formatScheduleDateRange(item.start, item.end)}
                            {item.critical ? " · Critical path" : ""}
                          </p>
                        </div>
                        {eventId ? (
                          <Button
                            asChild
                            className="w-full border-border text-primary sm:w-auto"
                            size="sm"
                            variant="outline"
                          >
                            <Link
                              href={`/events/${eventId}/coordination/services`}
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
