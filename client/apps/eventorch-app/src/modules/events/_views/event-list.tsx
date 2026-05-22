"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { Progress } from "@eventorch/ui/components/progress";
import { SearchInput } from "@eventorch/ui/lib/inputs";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { DeleteEventDialog } from "../components/delete-event-dialog";
import { useEventList } from "../hooks/use-planner-event";
import { getEventLifecyclePath } from "../lib/event-routing";
import {
  eventTypeOptions,
  type EventApiListItem,
  type EventStatus,
  type EventType,
} from "../types/orchestration";
import { EventPlanAgentComposer } from "./event-plan-agent-composer";
import { PlanAgentPendingHandoff } from "./plan-agent-pending-handoff";

const PAGE_SIZE = 20;

const stageBadge: Record<
  EventStatus,
  {
    variant: "info" | "warning" | "danger" | "success" | "outline";
    label: string;
  }
> = {
  PLANNING: { variant: "info", label: "Planning" },
  COORDINATION: { variant: "warning", label: "Coordination" },
  EXECUTION: { variant: "danger", label: "Execution" },
  COMPLETED: { variant: "success", label: "Completed" },
  CANCELLED: { variant: "outline", label: "Cancelled" },
};

const stageFilters: readonly { label: string; value: EventStatus | null }[] = [
  { label: "All", value: null },
  { label: "Planning", value: "PLANNING" },
  { label: "Coordination", value: "COORDINATION" },
  { label: "Execution", value: "EXECUTION" },
  { label: "Completed", value: "COMPLETED" },
];

const eventTypeLabelLookup: Record<EventType, string> = Object.fromEntries(
  eventTypeOptions.map((o) => [o.value, o.label]),
) as Record<EventType, string>;

const formatEventDate = (date: string | null): string => {
  if (!date) return "";
  return new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));
};

const formatDateRange = (start: string | null, end: string | null): string => {
  if (!start && !end) return "—";
  if (start && end && start !== end) {
    return `${formatEventDate(start)} - ${formatEventDate(end)}`;
  }
  return formatEventDate(start ?? end ?? "");
};

const computeReadiness = (completed: number, total: number): number => {
  if (total <= 0) return 0;
  return Math.round((completed / total) * 100);
};

interface EventTableRow {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly dateRange: string;
  readonly status: EventStatus;
  readonly totalServices: number;
  readonly completedServices: number;
  readonly blockedServices: number;
}

const toTableRow = (item: EventApiListItem): EventTableRow => ({
  id: item.id,
  name: item.name ?? "Untitled event",
  category:
    (item.eventType ? eventTypeLabelLookup[item.eventType] : null) ?? "General",
  dateRange: formatDateRange(item.startDate, item.endDate),
  status: item.status ?? "PLANNING",
  totalServices: item.totalServices,
  completedServices: item.completedServices,
  blockedServices: item.blockedServices,
});

export function EventListView() {
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<EventStatus | null>(null);
  const [page, setPage] = useState(0);

  const handleSearch = useCallback((query: string) => {
    setSearch(query);
    setPage(0);
  }, []);

  const listParameters = useMemo(
    () => ({
      page,
      size: PAGE_SIZE,
      sort: "createdAt,desc",
      ...(stageFilter ? { status: stageFilter } : {}),
      ...(search ? { search } : {}),
    }),
    [page, stageFilter, search],
  );

  const { data: paginated, isFetching } = useEventList(listParameters);

  const events: readonly EventTableRow[] = useMemo(
    () => (paginated?.content ?? []).map(toTableRow),
    [paginated],
  );

  const totalElements = paginated?.totalElements ?? 0;
  const totalPages = paginated?.totalPages ?? 0;

  return (
    <div className="grid h-screen grid-cols-1 overflow-hidden lg:grid-cols-[26rem_1fr]">
      <div className="hidden h-full min-h-0 overflow-hidden lg:block">
        <EventPlanAgentComposer />
      </div>
      <div className="min-w-0 overflow-y-auto px-4 py-5 sm:px-6 lg:pr-8">
        <div className="mx-auto max-w-7xl">
          <PlanAgentPendingHandoff />
          <section className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  Existing events
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Open a previous event blueprint or manage its lifecycle stage.
                </p>
              </div>
              <Link href="/events/new">
                <Button variant="outline">
                  <Icon name="Plus" size={16} />
                  Manual create
                </Button>
              </Link>
            </div>

            {/* Search and filters */}
            <div className="flex flex-wrap items-center gap-3">
              <SearchInput
                aria-label="Search events"
                className="min-w-0 sm:w-72 bg-card border-none"
                inputClassName={`placeholder:text-sm`}
                onSearch={handleSearch}
                placeholder="Search events"
              />
              <div className="flex flex-wrap gap-1.5">
                {stageFilters.map((f) => {
                  const isActive = stageFilter === f.value;
                  return (
                    <button
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        isActive
                          ? "border-default bg-default text-default-foreground"
                          : "border-border bg-background text-muted-foreground hover:border-default/50 hover:text-foreground"
                      }`}
                      key={f.label}
                      onClick={() => {
                        setStageFilter(f.value);
                        setPage(0);
                      }}
                      type="button"
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
              {isFetching ? (
                <span className="text-xs text-muted-foreground">Syncing…</span>
              ) : null}
            </div>

            {/* Result count */}
            {totalElements > 0 ? (
              <p className="text-xs text-muted-foreground">
                {totalElements} event{totalElements !== 1 ? "s" : ""}
                {totalPages > 1 ? ` — page ${page + 1} of ${totalPages}` : ""}
              </p>
            ) : null}

            {/* Event list */}
            {!isFetching && events.length === 0 ? (
              <Card className="rounded-lg border py-0 shadow-sm">
                <CardContent className="flex flex-col items-center justify-center px-4 py-16 text-center">
                  <Icon
                    className="mb-3 size-12 text-muted-foreground/50"
                    name="Calendar"
                    size={48}
                  />
                  <h2 className="text-lg font-semibold text-foreground">
                    {search || stageFilter
                      ? "No events found"
                      : "No events yet"}
                  </h2>
                  <p className="mt-1 max-w-md text-sm text-muted-foreground">
                    {search || stageFilter
                      ? "Try adjusting your search or filter criteria."
                      : "Describe the event above to create the event and generate its first service plan."}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <Card className="rounded-lg border py-0 shadow-sm">
                <CardContent className="p-0">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="px-4 py-3 text-left font-semibold">
                          Event
                        </th>
                        <th className="px-4 py-3 text-left font-semibold">
                          Dates
                        </th>
                        <th className="px-4 py-3 text-left font-semibold">
                          Stage
                        </th>
                        <th className="px-4 py-3 text-left font-semibold">
                          Services
                        </th>
                        <th className="px-4 py-3 text-left font-semibold">
                          Readiness
                        </th>
                        <th className="px-4 py-3 text-left font-semibold">
                          Blocked
                        </th>
                        <th className="px-4 py-3 text-right font-semibold" />
                      </tr>
                    </thead>
                    <tbody>
                      {events.map((event) => {
                        const readiness = computeReadiness(
                          event.completedServices,
                          event.totalServices,
                        );
                        const stage = stageBadge[event.status];
                        const eventHref = getEventLifecyclePath(
                          event.id,
                          event.status,
                        );

                        return (
                          <tr
                            className="border-b last:border-0 hover:bg-muted/30"
                            key={event.id}
                          >
                            <td className="px-4 py-3">
                              <Link
                                className="font-medium text-foreground hover:underline"
                                href={eventHref}
                              >
                                {event.name}
                              </Link>
                              <p className="text-xs text-muted-foreground">
                                {event.category}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {event.dateRange}
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant={stage.variant}>
                                {stage.label}
                              </Badge>
                            </td>
                            <td className="px-4 py-3">
                              {event.totalServices} services
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <Progress
                                  className="h-1.5 w-16"
                                  value={readiness}
                                />
                                <span className="text-xs text-muted-foreground">
                                  {readiness}%
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {event.blockedServices > 0 ? (
                                <span className="text-danger">
                                  {event.blockedServices}
                                </span>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <Link href={eventHref}>
                                  <Button size="sm" variant="outline">
                                    Open
                                  </Button>
                                </Link>
                                <DeleteEventDialog
                                  eventId={event.id}
                                  eventName={event.name}
                                  status={event.status}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            )}

            {/* Pagination */}
            {totalPages > 1 ? (
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">
                  Showing {page * PAGE_SIZE + (events.length > 0 ? 1 : 0)}
                  {" – "}
                  {page * PAGE_SIZE + events.length} of {totalElements}
                </p>
                <div className="flex gap-2">
                  <Button
                    disabled={page <= 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    size="sm"
                    variant="outline"
                  >
                    Previous
                  </Button>
                  <Button
                    disabled={page >= totalPages - 1}
                    onClick={() => setPage((p) => p + 1)}
                    size="sm"
                    variant="outline"
                  >
                    Next
                  </Button>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
