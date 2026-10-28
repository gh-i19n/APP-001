"use client";

import {
  DeleteEventDialog } from "@/features/event-catalog/components/delete-event-dialog";
import { EventCatalogShell } from "@/features/event-catalog/components/event-catalog-shell";
import {
  getEventLifecycleStatus,
  getEventStatusLabel,
  statusPill,
  type LifecycleStatus,
  } from "@/features/event-catalog/components/event-list-columns";
import { NeedsAttentionWidget } from "@/features/event-catalog/components/needs-attention-widget";
import { OpenItemsWidget } from "@/features/event-catalog/components/open-items-widget";
import { UpcomingEvents } from "@/features/event-catalog/components/upcoming-events";
import {
  useEventList,
  useEventPortfolioSnapshot,
  } from "@/features/event-workspace/hooks/use-planner-event";
import { getEventLifecyclePath } from "@/features/event-workspace/utilities/event-routing";
import {
  eventTypeOptions,
  type EventApiListItem,
  type EventPortfolioSnapshot,
  } from "@eventorch/api/contracts/orchestration";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { cn } from "@eventorch/ui/lib/utils";
import {
  formatDateRange,
  viewerTodayCalendarDate,
  } from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  ContentPanel,
  ContentPanelBody,
  ContentPanelHeader,
  ContentPanelTitle,
  } from "@eventorch/ui/components/content-panel";
import { TextInput } from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
  } from "@eventorch/ui/components/select-control";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import {
  RecordTable,
  RecordTableCell,
  RecordTableHeading,
  RecordTableHeader,
} from "@eventorch/ui/components/record-table";
import Link from "next/link";
import { useEffect, useState } from "react";

const PORTFOLIO_SIZE = 100;
const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 250;

const stageOptions: { label: string; value: LifecycleStatus }[] = [
  { label: "Concept", value: "CONCEPT" },
  { label: "Coordination", value: "COORDINATION" },
  { label: "Control", value: "CONTROL" },
  { label: "Culmination", value: "CULMINATION" },
  { label: "Closeout", value: "CLOSEOUT" },
  { label: "Cancelled", value: "CANCELLED" },
];

/** Returns the planner-facing name used consistently across the portfolio. */
function displayName(name: string | null): string {
  return name && name !== "Drafting event…" ? name : "Untitled event";
}

function isPastEvent(item: EventApiListItem, asOf: string | null): boolean {
  const lastEventDate = item.endDate ?? item.startDate;
  return Boolean(lastEventDate && asOf && lastEventDate < asOf);
}

function canManageEventFromDirectory(item: EventApiListItem): boolean {
  const terminal = item.status === "COMPLETED" || item.status === "CANCELLED";
  return (item.myPermissions ?? []).includes(
    terminal ? "MANAGE_TEAM" : "APPROVE_PLAN",
  );
}

/** Summarises the portfolio without introducing a chart whose segments repeat the directory below. */
function PortfolioSummary({
  snapshot,
}: {
  readonly snapshot: EventPortfolioSnapshot;
}) {
  const nextDate = snapshot.upcomingEvents[0];

  const metrics = [
    {
      label: "Events",
      value: String(snapshot.activeEvents),
      context: "In progress",
      icon: "Briefcase",
    },
    {
      label: "Concept",
      value: String(snapshot.conceptEvents),
      context: "In the concept stage",
      icon: "ClipboardText",
    },
    {
      label: "Coordination",
      value: String(snapshot.coordinationEvents),
      context: "In the coordination stage",
      icon: "ArrowRotateRight",
    },
    {
      label: "Next event",
      value: nextDate ? displayName(nextDate.name) : "None scheduled",
      context: nextDate
        ? formatDateRange(nextDate.startDate, null)
        : "Add a start date to an event to see it here",
      icon: "Calendar",
    },
  ] as const;

  return (
    <section aria-labelledby="portfolio-summary-title">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2
          id="portfolio-summary-title"
          className="text-lg font-semibold tracking-tight"
        >
          At a glance
        </h2>
        <p className="m-0 text-sm text-foreground-muted">
          {snapshot.totalEvents}{" "}
          {snapshot.totalEvents === 1 ? "event" : "events"}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <ContentPanel key={metric.label} className={cn("min-h-36 px-0")}>
            <ContentPanelBody className="flex flex-1 flex-col justify-between gap-6">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-sm font-normal text-foreground-muted">
                  {metric.label}
                </h3>
                <div className="bg-muted p-2 rounded-lg">
                  <Icon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-foreground-muted"
                    name={metric.icon}
                  />
                </div>
              </div>
              <div className="min-w-0">
                <p
                  className={cn(
                    "font-semibold tracking-tight text-foreground tabular-nums",
                    metric.label === "Next event"
                      ? "line-clamp-2 break-words text-base leading-snug"
                      : "truncate text-2xl",
                  )}
                  title={metric.value}
                >
                  {metric.value}
                </p>
                <p className="mt-1 text-sm text-foreground-muted">
                  {metric.context}
                </p>
              </div>
            </ContentPanelBody>
          </ContentPanel>
        ))}
      </div>
    </section>
  );
}

/** Gives the directory a stable shape while event data is loading. */
function EventDirectorySkeleton() {
  return (
    <div
      aria-label="Loading events"
      className="flex flex-col gap-2 rounded-xl bg-surface"
    >
      {[0, 1, 2].map((row) => (
        <div
          className="flex items-center justify-between gap-6 px-6 py-5"
          key={row}
        >
          <div className="flex-1 space-y-3">
            <LoadingSkeleton className="h-5 w-2/5" />
            <LoadingSkeleton className="h-4 w-3/5" />
          </div>
          <LoadingSkeleton className="h-8 w-24" />
        </div>
      ))}
    </div>
  );
}

/** The organisation-level events workspace: orient, find an event, and act on portfolio signals. */
export function EventListView() {
  const viewerTime = useViewerDateTimeContext();
  const asOf = viewerTodayCalendarDate(new Date(), viewerTime);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<LifecycleStatus | null>(null);
  const [page, setPage] = useState(0);
  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedSearch(search.trim()),
      SEARCH_DEBOUNCE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [search]);
  const currentStage =
    stageFilter && stageFilter !== "CANCELLED" ? stageFilter : undefined;
  const eventStatus = stageFilter === "CANCELLED" ? "CANCELLED" : undefined;
  const {
    data: paginated,
    isLoading,
    isError,
    error,
    refetch,
  } = useEventList({
    search: debouncedSearch || undefined,
    status: eventStatus,
    currentStage,
    page,
    size: PAGE_SIZE,
  });
  const portfolioSnapshot = useEventPortfolioSnapshot(asOf);
  const {
    data: snapshot,
    isLoading: isPortfolioLoading,
    isError: isSnapshotError,
    refetch: refetchSnapshot,
  } = portfolioSnapshot;
  const isSnapshotLoading = !asOf || isPortfolioLoading;
  const {
    data: recentEvents,
    isLoading: areRecentEventsLoading,
    isError: recentEventsError,
    refetch: refetchRecentEvents,
  } = useEventList({ size: PORTFOLIO_SIZE });
  const items = paginated?.content ?? [];
  const hasAvailableActions = items.some(canManageEventFromDirectory);
  const recentItems = recentEvents?.content ?? [];
  useEffect(() => {
    const totalPages = paginated?.totalPages ?? 0;
    if (page > 0 && page >= totalPages) {
      setPage(Math.max(0, totalPages - 1));
    }
  }, [page, paginated?.totalPages]);
  const isFirstEventState =
    !isLoading &&
    !isError &&
    !search.trim() &&
    !stageFilter &&
    paginated?.totalElements === 0;
  return (
    <EventCatalogShell contentClassName="mx-auto flex w-full max-w-7xl flex-1 flex-col space-y-8 px-4 py-8 sm:px-6 lg:py-10">
      <PageHeader
        display
        title="Events Overview"
        actions={
          !isFirstEventState ? (
            <ActionButton
              type="button"
              data-tour="create-event"
              href="/events/new"
              icon={<Icon name="Add" />}
              isLeftIconVisible
              variant="primary"
            >
              Create event
            </ActionButton>
          ) : undefined
        }
      />
      {isFirstEventState ? (
        <EmptyState
          className="min-h-[28rem] bg-surface"
          icon={<Icon name="Calendar" />}
          title="Create your first event"
          titleAs="h2"
          description="Start with a brief and Eventorch will guide the event from Concept through Closeout."
          actions={
            <ActionButton type="button" href="/events/new" variant="primary">
              Create your first event
            </ActionButton>
          }
        />
      ) : null}

      {!isFirstEventState && isSnapshotLoading ? (
        <section
          aria-label="Loading portfolio snapshot"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {[0, 1, 2, 3].map((item) => (
            <LoadingSkeleton className="h-36 rounded-xl" key={item} />
          ))}
        </section>
      ) : null}
      {!isFirstEventState && isSnapshotError ? (
        <InlineNotice
          title={
            snapshot
              ? "Event overview could not be refreshed"
              : "Event overview could not be loaded"
          }
          tone="danger"
        >
          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm">
            <span>
              {snapshot
                ? "Showing the last counts and dates we loaded. Your events and work are still here."
                : "We could not load the counts or upcoming dates. Your events and work are still available."}
            </span>
            <ActionButton
              type="button"
              onClick={() => void refetchSnapshot()}
              size="sm"
              variant="outline"
            >
              Try again
            </ActionButton>
          </div>
        </InlineNotice>
      ) : null}
      {!isFirstEventState && snapshot ? (
        <PortfolioSummary snapshot={snapshot} />
      ) : null}
      {!isFirstEventState ? (
        <section aria-label="Portfolio signals">
          <div
            className={cn(
              "grid auto-rows-[20rem] items-stretch gap-6 lg:auto-rows-[22rem]",
              snapshot ? "lg:grid-cols-3" : "lg:grid-cols-2",
            )}
          >
            <NeedsAttentionWidget
              items={recentItems}
              itemsLoading={areRecentEventsLoading}
              itemsError={recentEventsError}
              retryItems={() => void refetchRecentEvents()}
            />
            {snapshot ? (
              <UpcomingEvents
                items={snapshot.upcomingEvents}
                asOf={snapshot.asOf}
              />
            ) : null}
            <OpenItemsWidget />
          </div>
        </section>
      ) : null}

      {!isFirstEventState ? (
        <section className="flex flex-col gap-4">
          {isError && items.length > 0 ? (
            <InlineNotice title="Events could not be refreshed" tone="danger">
              <div className="mt-1 flex flex-wrap items-center gap-3 text-sm">
                <span>Showing the results we loaded earlier.</span>
                <ActionButton
                  type="button"
                  onClick={() => void refetch()}
                  size="sm"
                  variant="outline"
                >
                  Try again
                </ActionButton>
              </div>
            </InlineNotice>
          ) : null}
          <ContentPanel className="overflow-hidden">
            <ContentPanelHeader className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div>
                <ContentPanelTitle className="text-xl font-semibold tracking-tight text-foreground">
                  Events
                </ContentPanelTitle>
                {snapshot ? (
                  <p className="mt-1 text-xs text-foreground-muted">
                    {snapshot.scope === "ORGANIZATION"
                      ? "All events in your organization"
                      : "Events where you're on the team"}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-3">
                <SelectControl
                  onValueChange={(value) => {
                    setStageFilter(
                      value === "ALL" ? null : (value as LifecycleStatus),
                    );
                    setPage(0);
                  }}
                  value={stageFilter ?? "ALL"}
                >
                  <SelectControlTrigger
                    aria-label="Filter events by lifecycle stage"
                    className="w-full sm:w-64"
                  >
                    <SelectControlValue placeholder="Filter by stage" />
                  </SelectControlTrigger>
                  <SelectControlContent>
                    <SelectControlItem value="ALL">
                      All stages
                    </SelectControlItem>
                    {stageOptions.map((option) => (
                      <SelectControlItem
                        key={option.value}
                        value={option.value}
                      >
                        {option.label}
                      </SelectControlItem>
                    ))}
                  </SelectControlContent>
                </SelectControl>
                <div className="relative w-full sm:w-72">
                  <Icon
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                    name="SearchNormal"
                    size={15}
                  />
                  <TextInput
                    aria-label="Search events"
                    className="pl-9 placeholder:font-light"
                    id="event-search"
                    name="search"
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setPage(0);
                    }}
                    placeholder="Search by event name"
                    type="search"
                    value={search}
                  />
                </div>
              </div>
            </ContentPanelHeader>

            <ContentPanelBody className="p-0" data-tour="event-list">
              {isLoading ? (
                <EventDirectorySkeleton />
              ) : isError && items.length === 0 ? (
                <InlineNotice title="Events could not be loaded" tone="danger">
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-sm">
                    <span>
                      {(error as Error)?.message ||
                        "Check your connection and try again."}
                    </span>
                    <ActionButton
                      type="button"
                      onClick={() => void refetch()}
                      size="sm"
                      variant="outline"
                    >
                      Try again
                    </ActionButton>
                  </div>
                </InlineNotice>
              ) : items.length === 0 ? (
                <EmptyState
                  className="min-h-80 rounded-none border-0 bg-surface"
                  icon={<Icon name="SearchNormal" />}
                  title="No events match this view"
                  description="Try another lifecycle stage or clear the current search."
                  actions={
                    <ActionButton
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setDebouncedSearch("");
                        setStageFilter(null);
                        setPage(0);
                      }}
                      variant="outline"
                    >
                      Clear filters
                    </ActionButton>
                  }
                />
              ) : (
                <RecordTable
                  className="min-w-[720px] table-fixed"
                  containerClassName="rounded-none border-0 bg-surface shadow-none"
                >
                  <RecordTableHeader className="bg-muted">
                    <tr>
                      <RecordTableHeading className="w-[30%] text-xs font-medium text-muted-foreground">
                        Event
                      </RecordTableHeading>
                      <RecordTableHeading className="w-[18%] text-xs font-medium text-muted-foreground">
                        Services
                      </RecordTableHeading>
                      <RecordTableHeading className="w-[16%] text-xs font-medium text-muted-foreground">
                        Stage
                      </RecordTableHeading>
                      <RecordTableHeading className="w-[15%] text-xs font-medium text-muted-foreground">
                        Start date
                      </RecordTableHeading>
                      <RecordTableHeading className="w-[15%] text-xs font-medium text-muted-foreground">
                        End date
                      </RecordTableHeading>
                      {hasAvailableActions ? (
                        <RecordTableHeading className="w-[6%] text-right text-xs font-medium text-muted-foreground">
                          <span className="sr-only">Actions</span>
                        </RecordTableHeading>
                      ) : null}
                    </tr>
                  </RecordTableHeader>
                  <tbody>
                    {items.map((item) => {
                      const status = getEventLifecycleStatus(item);
                      const pastEvent = isPastEvent(item, asOf);
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-muted/50"
                        >
                          <RecordTableCell className="py-4">
                            <Link
                              className="no-underline"
                              href={getEventLifecyclePath(
                                item.id,
                                item.status ?? "PLANNING",
                                item.slug,
                              )}
                            >
                              <span className="block truncate font-medium text-primary">
                                {displayName(item.name)}
                              </span>
                              <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-foreground-muted/50">
                                <span>
                                  {eventTypeOptions.find(
                                    (option) => option.value === item.eventType,
                                  )?.label ??
                                    item.eventType ??
                                    "Event"}
                                </span>
                                {pastEvent ? (
                                  <StatusPill
                                    className="h-5 px-1.5 text-[11px]"
                                    variant="danger"
                                  >
                                    Past event
                                  </StatusPill>
                                ) : null}
                              </span>
                            </Link>
                          </RecordTableCell>
                          <RecordTableCell className="py-4">
                            {item.totalServices > 0 ? (
                              <span className="text-xs">
                                {item.completedServices} of {item.totalServices}{" "}
                                services
                              </span>
                            ) : (
                              <span className="text-xs text-foreground-muted/50">
                                No services yet
                              </span>
                            )}
                          </RecordTableCell>
                          <RecordTableCell className="py-4">
                            <StatusPill
                              className={cn(
                                "inline-flex h-6 items-center rounded-md px-2 text-xs font-light!",
                                statusPill[status],
                              )}
                            >
                              {getEventStatusLabel(status)}
                            </StatusPill>
                          </RecordTableCell>
                          <RecordTableCell
                            className={cn(
                              "py-4",
                              pastEvent && "text-foreground-muted",
                            )}
                          >
                            <div className="flex flex-col items-start gap-1">
                              <span>
                                {formatDateRange(item.startDate, null)}
                              </span>
                            </div>
                          </RecordTableCell>
                          <RecordTableCell
                            className={cn("py-4", pastEvent && "text-danger")}
                          >
                            <div className="flex flex-col items-start gap-1">
                              <span className={cn(pastEvent && "font-medium")}>
                                {formatDateRange(item.endDate, null)}
                              </span>
                            </div>
                          </RecordTableCell>
                          {hasAvailableActions ? (
                            <RecordTableCell className="py-4 text-right">
                              <DeleteEventDialog
                                eventId={item.id}
                                eventName={displayName(item.name)}
                                status={item.status ?? "PLANNING"}
                                permissions={item.myPermissions ?? []}
                              />
                            </RecordTableCell>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </RecordTable>
              )}
            </ContentPanelBody>
          </ContentPanel>
        </section>
      ) : null}

      {(paginated?.totalPages ?? 0) > 1 ? (
        <div className="mt-4 flex items-center justify-between">
          <p className="m-0 text-xs text-foreground-muted">
            Showing {page * PAGE_SIZE + 1}–
            {Math.min((page + 1) * PAGE_SIZE, paginated?.totalElements ?? 0)} of{" "}
            {paginated?.totalElements ?? 0} events · Page {page + 1} of{" "}
            {paginated?.totalPages}
          </p>
          <div className="flex gap-2">
            <ActionButton
              type="button"
              isDisabled={page === 0}
              onClick={() => setPage((current) => Math.max(0, current - 1))}
              size="sm"
              variant="outline"
            >
              Previous
            </ActionButton>
            <ActionButton
              type="button"
              isDisabled={page + 1 >= (paginated?.totalPages ?? 0)}
              onClick={() => setPage((current) => current + 1)}
              size="sm"
              variant="outline"
            >
              Next
            </ActionButton>
          </div>
        </div>
      ) : null}
    </EventCatalogShell>
  );
}
