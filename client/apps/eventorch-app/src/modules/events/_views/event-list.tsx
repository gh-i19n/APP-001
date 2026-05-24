"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { Progress } from "@eventorch/ui/components/progress";
import { Empty, EmptyContent, EmptyDescription, EmptyTitle } from "@eventorch/ui/components/empty";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useState } from "react";
import { DeleteEventDialog } from "../components/delete-event-dialog";
import { StatCard } from "../components/feature-card";
import { useEventList } from "../hooks/use-planner-event";
import { getEventLifecyclePath } from "../lib/event-routing";
import { eventTypeOptions, type EventStatus } from "../types/orchestration";
import { EventPromptInput } from "./event-prompt-input";

const PAGE_SIZE = 20;

const stageBadge: Record<string, { variant: "info" | "warning" | "danger" | "success" | "outline"; label: string }> = {
  PLANNING: { variant: "info", label: "Planning" },
  COORDINATION: { variant: "warning", label: "Coordination" },
  EXECUTION: { variant: "danger", label: "Execution" },
  COMPLETED: { variant: "success", label: "Completed" },
  CANCELLED: { variant: "outline", label: "Cancelled" },
};

const stageFilters: { label: string; value: EventStatus | null }[] = [
  { label: "All", value: null },
  { label: "Planning", value: "PLANNING" as EventStatus },
  { label: "Coordination", value: "COORDINATION" as EventStatus },
  { label: "Execution", value: "EXECUTION" as EventStatus },
  { label: "Completed", value: "COMPLETED" as EventStatus },
];

type ProgressTone = "default" | "success" | "warning" | "danger";

function computeProgressTone(pct: number): ProgressTone {
  if (pct >= 100) return "success";
  if (pct >= 50) return "warning";
  return "danger";
}

const progressToneClass: Record<ProgressTone, string> = {
  default: "[&>div]:bg-primary",
  success: "[&>div]:bg-success",
  warning: "[&>div]:bg-warning",
  danger: "[&>div]:bg-danger",
};

function stageCounts(items: readonly { status: EventStatus | null }[]) {
  let planning = 0;
  let active = 0;
  let completed = 0;

  for (const item of items) {
    if (item.status === "PLANNING") planning++;
    else if (item.status === "COORDINATION" || item.status === "EXECUTION") active++;
    else if (item.status === "COMPLETED") completed++;
  }

  return { planning, active, completed };
}

export function EventListView() {
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<EventStatus | null>(null);
  const [page, setPage] = useState(0);
  const [isPlanGenerating, setIsPlanGenerating] = useState(false);

  const { data: paginated, isLoading, isError, error } = useEventList({
    search: search || undefined,
    status: stageFilter ?? undefined,
    page,
    size: PAGE_SIZE,
  });

  const items = paginated?.content ?? [];
  const totalPages = paginated?.totalPages ?? 0;
  const totalElements = paginated?.totalElements ?? 0;
  const isTableBusy = isLoading || isPlanGenerating;
  const visibleItems = isPlanGenerating ? [] : items;

  const counts = stageCounts(visibleItems);

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 py-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-foreground">Events</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your event plans, coordinate services, and track delivery.
          </p>
        </div>
        <Button asChild size="sm" variant="primary">
          <Link href="/events/new">
            <Icon name="Plus" size={16} />
            New event
          </Link>
        </Button>
      </div>

      {visibleItems.length > 0 && !isTableBusy ? (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon="Folder"
            label="Total events"
            tone="default"
            value={totalElements}
          />
          <StatCard
            icon="Calendar"
            label="Planning"
            tone="info"
            value={counts.planning}
          />
          <StatCard
            icon="Play"
            label="Active"
            tone="warning"
            value={counts.active}
          />
          <StatCard
            icon="CheckCircle2"
            label="Completed"
            tone="success"
            value={counts.completed}
          />
        </div>
      ) : null}

      <section className="flex-1 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-sm">
            <Icon
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              name="Search"
              size={16}
            />
            <input
              className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20"
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              placeholder="Search events by name"
              type="search"
              value={search}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {stageFilters.map((f) => {
              const active = stageFilter === f.value;
              return (
                <button
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:border-primary/30 hover:text-foreground"
                  }`}
                  key={f.value ?? "all"}
                  onClick={() => { setStageFilter(f.value); setPage(0); }}
                  type="button"
                >
                  {f.label}
                </button>
              );
            })}
            {isTableBusy ? (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Icon className="animate-spin" name="Loader2" size={12} />
                {isPlanGenerating ? "Generating plan" : "Syncing"}
              </span>
            ) : null}
          </div>
        </div>

        {isError ? (
          <Card className="rounded-xl border p-0">
            <CardContent className="flex items-center gap-3 px-5 py-4">
              <Icon className="shrink-0 text-danger" name="AlertTriangle" size={18} />
              <p className="text-sm text-muted-foreground">
                {(error as Error)?.message ?? "Failed to load events"}
              </p>
            </CardContent>
          </Card>
        ) : visibleItems.length === 0 && !isTableBusy ? (
          <Card className="rounded-xl border p-0">
            <CardContent className="px-0 py-0">
              <Empty>
                <EmptyContent>
                  <Icon
                    className="mb-3 text-muted-foreground/40"
                    name="Folder"
                    size={48}
                  />
                  <EmptyTitle>
                    {stageFilter
                      ? `No ${stageBadge[stageFilter]?.label ?? stageFilter} events`
                      : "No events yet"}
                  </EmptyTitle>
                  <EmptyDescription>
                    {stageFilter
                      ? "Try another stage filter or clear the filter to see all events."
                      : "Create your first event from the prompt below to get started."}
                  </EmptyDescription>
                </EmptyContent>
              </Empty>
            </CardContent>
          </Card>
        ) : (
          <Card className="overflow-hidden rounded-xl border p-0">
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/30">
                      <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Name</th>
                      <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Type</th>
                      <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Status</th>
                      <th className="hidden px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground md:table-cell">Dates</th>
                      <th className="hidden px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:table-cell">Progress</th>
                      <th className="w-10 px-5 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {isTableBusy ? (
                      <tr className="border-b border-border/50">
                        <td className="px-5 py-8 text-center" colSpan={6}>
                          <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                            <Icon className="animate-spin" name="Loader2" size={16} />
                            {isPlanGenerating
                              ? "Generating plan and syncing the event table..."
                              : "Loading events..."}
                          </span>
                        </td>
                      </tr>
                    ) : null}
                    {visibleItems.map((item) => (
                      <tr className="border-b border-border/50 last:border-b-0 transition-colors hover:bg-muted/20" key={item.id}>
                        <td className="px-5 py-3.5">
                          <Link
                            className="font-medium text-foreground hover:text-primary hover:underline"
                            href={getEventLifecyclePath(item.id, item.status ?? "PLANNING")}
                          >
                            {item.name}
                          </Link>
                        </td>
                        <td className="px-5 py-3.5 text-muted-foreground">
                          {item.eventType ? (eventTypeOptions.find((o) => o.value === item.eventType)?.label ?? item.eventType) : "\u2014"}
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge variant={item.status ? (stageBadge[item.status]?.variant ?? "outline") : "outline"}>
                            {item.status ? (stageBadge[item.status]?.label ?? item.status) : "\u2014"}
                          </Badge>
                        </td>
                        <td className="hidden px-5 py-3.5 text-muted-foreground md:table-cell">
                          {formatDateRange(item.startDate, item.endDate)}
                        </td>
                        <td className="hidden px-5 py-3.5 sm:table-cell">
                          {item.totalServices > 0 ? (
                            <div className="flex items-center gap-2.5">
                              <Progress
                                className={`h-1.5 w-20 ${progressToneClass[computeProgressTone(Math.round((item.completedServices / item.totalServices) * 100))]}`}
                                value={Math.round((item.completedServices / item.totalServices) * 100)}
                              />
                              <span className="text-xs tabular-nums text-muted-foreground">
                                {item.completedServices}/{item.totalServices}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">\u2014</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <DeleteEventDialog eventId={item.id} eventName={item.name ?? ""} status={item.status ?? "PLANNING"} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {totalPages > 1 ? (
                <div className="flex items-center justify-between border-t border-border px-5 py-3">
                  <p className="text-xs text-muted-foreground">
                    Page {page + 1} of {totalPages}
                  </p>
                  <div className="flex gap-2">
                    <Button disabled={page <= 0} onClick={() => setPage((p) => p - 1)} size="sm" variant="outline">
                      <Icon name="ChevronLeft" size={14} />
                      Previous
                    </Button>
                    <Button disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)} size="sm" variant="outline">
                      Next
                      <Icon name="ChevronRight" size={14} />
                    </Button>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        )}
      </section>

      <div className="pb-8 pt-6">
        <EventPromptInput onGeneratingChange={setIsPlanGenerating} />
      </div>
    </div>
  );
}

function formatDateRange(start: string | null | undefined, end: string | null | undefined): string {
  if (!start && !end) return "\u2014";
  const fmt = (d: string) =>
    new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
      .format(new Date(d + "T00:00:00Z"));
  if (start && end && start !== end) return `${fmt(start)} - ${fmt(end)}`;
  return fmt(start ?? end ?? "");
}
