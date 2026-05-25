"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { Progress } from "@eventorch/ui/components/progress";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useState } from "react";
import { DeleteEventDialog } from "../components/delete-event-dialog";
import { PlanGenerationLoader } from "../components/plan-generation-loader";
import { useEventList } from "../hooks/use-planner-event";
import { getEventLifecyclePath } from "../lib/event-routing";
import { eventTypeOptions, type EventStatus } from "../types/orchestration";
import type { PlanGenerationPhase } from "../types/plan-generation";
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

export function EventListView() {
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<EventStatus | null>(null);
  const [page, setPage] = useState(0);
  const [generationPhase, setGenerationPhase] = useState<PlanGenerationPhase | null>(null);

  const { data: paginated, isLoading, isError, error } = useEventList({
    search: search || undefined,
    status: stageFilter ?? undefined,
    page,
    size: PAGE_SIZE,
  });

  const items = paginated?.content ?? [];
  const totalPages = paginated?.totalPages ?? 0;
  const isGenerating = generationPhase !== null;

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 py-6">
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-foreground">Events</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Create a new event from a brief or browse existing ones.
        </p>
      </div>

      {isGenerating ? (
        <section className="flex-1">
          <PlanGenerationLoader phase={generationPhase} />
        </section>
      ) : (
      <section className="flex-1 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Existing events</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Open a previous event blueprint or manage its lifecycle stage.
            </p>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/events/new">
              <Icon name="Plus" size={16} />
              Manual create
            </Link>
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            className="min-w-0 rounded-md border border-border bg-muted/20 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring sm:w-72"
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            placeholder="Search events"
            type="search"
            value={search}
          />
          <div className="flex flex-wrap gap-1.5">
            {stageFilters.map((f) => {
              const active = stageFilter === f.value;
              return (
                <button
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
                  }`}
                  key={f.value ?? "all"}
                  onClick={() => { setStageFilter(f.value); setPage(0); }}
                  type="button"
                >
                  {f.label}
                </button>
              );
            })}
            {isLoading ? <span className="text-xs text-muted-foreground">Syncing\u2026</span> : null}
          </div>
        </div>

        {isError ? (
          <p className="text-sm text-danger">{(error as Error)?.message ?? "Failed to load events"}</p>
        ) : items.length === 0 && !isLoading ? (
          <Card className="rounded-lg border py-0 shadow-sm">
            <CardContent className="flex flex-col items-center justify-center px-4 py-16 text-center">
              <Icon className="mb-3 text-muted-foreground/50" name="Calendar" size={48} />
              <h2 className="text-lg font-semibold text-foreground">No events yet</h2>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                Describe the event below to create the event and generate its first service plan.
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card className="rounded-lg border py-0 shadow-sm">
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-4 py-3 text-left font-semibold text-foreground">Name</th>
                    <th className="px-4 py-3 text-left font-semibold text-foreground">Type</th>
                    <th className="px-4 py-3 text-left font-semibold text-foreground">Status</th>
                    <th className="hidden px-4 py-3 text-left font-semibold text-foreground md:table-cell">Dates</th>
                    <th className="hidden px-4 py-3 text-left font-semibold text-foreground sm:table-cell">Progress</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr className="border-b last:border-b-0 hover:bg-muted/20" key={item.id}>
                      <td className="px-4 py-3">
                        <Link
                          className="font-medium text-foreground hover:text-primary hover:underline"
                          href={getEventLifecyclePath(item.id, item.status ?? "PLANNING")}
                        >
                          {item.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {item.eventType ? (eventTypeOptions.find((o) => o.value === item.eventType)?.label ?? item.eventType) : "\u2014"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={item.status ? (stageBadge[item.status]?.variant ?? "outline") : "outline"}>
                          {item.status ? (stageBadge[item.status]?.label ?? item.status) : "\u2014"}
                        </Badge>
                      </td>
                      <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">
                        {formatDateRange(item.startDate, item.endDate)}
                      </td>
                      <td className="hidden px-4 py-3 sm:table-cell">
                        <div className="flex items-center gap-2">
                          <Progress className="h-2 w-20" value={item.totalServices > 0 ? Math.round((item.completedServices / item.totalServices) * 100) : 0} />
                          <span className="text-xs text-muted-foreground">{item.completedServices}/{item.totalServices}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <DeleteEventDialog eventId={item.id} eventName={item.name ?? ""} status={item.status ?? "PLANNING"} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {totalPages > 1 ? (
                <div className="flex items-center justify-between border-t px-4 py-3">
                  <p className="text-xs text-muted-foreground">Page {page + 1} of {totalPages}</p>
                  <div className="flex gap-2">
                    <Button disabled={page <= 0} onClick={() => setPage((p) => p - 1)} size="sm" variant="outline">
                      <Icon name="ChevronLeft" size={14} /> Previous
                    </Button>
                    <Button disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)} size="sm" variant="outline">
                      Next <Icon name="ChevronRight" size={14} />
                    </Button>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        )}
      </section>
      )}

      <div className="pb-8 pt-6">
        <EventPromptInput onPhaseChange={setGenerationPhase} />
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
