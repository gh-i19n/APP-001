"use client";

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { Input } from "@eventorch/ui/components/input";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { UserMenu } from "@eventorch/ui/lib/user-menu";
import { cn, formatDateRange } from "@eventorch/ui/lib/utils";
import Link from "next/link";
import { useState } from "react";
import { useLogout } from "@/modules/auth";
import { OrgSwitcher } from "@/modules/auth/components/org-switcher";
import { useSession } from "@/lib/session";
import { DeleteEventDialog } from "../../components/delete-event-dialog";
import { useEventList } from "../../hooks/use-planner-event";
import { getEventLifecyclePath } from "../../lib/event-routing";
import {
  eventTypeOptions,
  type EventApiListItem,
} from "../../types/orchestration";
import { NotificationBell } from "../collaboration/notification-bell";
import {
  getEventLifecycleStatus,
  getEventStatusLabel,
  statusPill,
  type LifecycleStatus,
} from "./event-list-columns";
import { NeedsAttentionWidget } from "./needs-attention-widget";
import { OpenItemsWidget } from "./open-items-widget";
import { UpcomingEvents } from "./upcoming-events";

const PORTFOLIO_SIZE = 100;
const PAGE_SIZE = 20;

const stageFilters: { label: string; value: LifecycleStatus | null }[] = [
  { label: "All", value: null },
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

/** Formats a count with a singular or plural label without hiding zero values. */
function countLabel(count: number, singular: string): string {
  return `${count} ${singular}${count === 1 ? "" : "s"}`;
}

/** Summarises the portfolio without introducing a chart whose segments repeat the directory below. */
function PortfolioSummary({
  items,
}: {
  readonly items: readonly EventApiListItem[];
}) {
  const active = items.filter(
    (item) => getEventLifecycleStatus(item) !== "CANCELLED",
  );
  const coordination = active.filter(
    (item) => getEventLifecycleStatus(item) === "COORDINATION",
  );
  const concept = active.filter(
    (item) => getEventLifecycleStatus(item) === "CONCEPT",
  );
  const nextDate = active
    .filter(
      (item) =>
        item.startDate &&
        new Date(item.startDate) >= new Date(new Date().toDateString()),
    )
    .sort((left, right) => left.startDate!.localeCompare(right.startDate!))[0];

  return (
    <section
      aria-label="Portfolio summary"
      className="grid gap-5 rounded-xl bg-surface-subtle p-5 shadow-xs sm:grid-cols-2 lg:grid-cols-4 lg:p-6"
    >
      <div>
        <p className="m-0 text-xs font-medium text-foreground-muted">
          Active portfolio
        </p>
        <p className="m-0 mt-2 text-2xl font-semibold tracking-tight text-foreground">
          {countLabel(active.length, "event")}
        </p>
      </div>
      <div>
        <p className="m-0 text-xs font-medium text-foreground-muted">
          Shaping the concept
        </p>
        <p className="m-0 mt-2 text-2xl font-semibold tracking-tight text-foreground">
          {concept.length}
        </p>
      </div>
      <div>
        <p className="m-0 text-xs font-medium text-foreground-muted">
          In coordination
        </p>
        <p className="m-0 mt-2 text-2xl font-semibold tracking-tight text-foreground">
          {coordination.length}
        </p>
      </div>
      <div>
        <p className="m-0 text-xs font-medium text-foreground-muted">
          Next event
        </p>
        <p className="m-0 mt-2 truncate text-sm font-semibold text-foreground">
          {nextDate ? displayName(nextDate.name) : "No date scheduled"}
        </p>
        {nextDate ? (
          <p className="m-0 mt-1 text-xs text-foreground-muted">
            {formatDateRange(nextDate.startDate, nextDate.endDate)}
          </p>
        ) : null}
      </div>
    </section>
  );
}

/** Renders one event as a scannable portfolio record with its current lifecycle context. */
function EventPortfolioRow({ item }: { readonly item: EventApiListItem }) {
  const status = getEventLifecycleStatus(item);
  const typeLabel = item.eventType
    ? (eventTypeOptions.find((option) => option.value === item.eventType)
        ?.label ?? item.eventType)
    : "Event";
  const href = getEventLifecyclePath(
    item.id,
    item.status ?? "PLANNING",
    item.slug,
  );

  return (
    <article className="group grid gap-4 px-5 py-5 transition-colors hover:bg-surface-subtle sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center lg:px-6">
      <Link className="min-w-0 no-underline" href={href}>
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="m-0 truncate text-base font-semibold tracking-tight text-foreground transition-colors group-hover:text-primary">
            {displayName(item.name)}
          </h3>
          <span
            className={cn(
              "inline-flex h-6 items-center rounded-md px-2 text-xs font-medium",
              statusPill[status],
            )}
          >
            {getEventStatusLabel(status)}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-foreground-muted">
          <span>{typeLabel}</span>
          <span className="inline-flex items-center gap-1.5">
            <Icon name="Calendar" size={14} />
            {formatDateRange(item.startDate, item.endDate)}
          </span>
          {item.attendeeCount ? (
            <span>{item.attendeeCount.toLocaleString()} attendees</span>
          ) : null}
        </div>
      </Link>
      <div className="flex items-center justify-between gap-4 sm:justify-end">
        {item.totalServices > 0 ? (
          <div className="text-right">
            <p className="m-0 text-xs font-medium text-foreground">
              {item.completedServices} of {item.totalServices} services ready
            </p>
            <div className="mt-2 h-1.5 w-24 overflow-hidden rounded-full bg-border">
              <span
                className="block h-full rounded-full bg-primary"
                style={{
                  width: `${Math.round((item.completedServices / item.totalServices) * 100)}%`,
                }}
              />
            </div>
          </div>
        ) : (
          <span className="text-xs text-foreground-muted">Planning setup</span>
        )}
        <DeleteEventDialog
          eventId={item.id}
          eventName={displayName(item.name)}
          status={item.status ?? "PLANNING"}
        />
      </div>
    </article>
  );
}

/** Gives the directory a stable shape while event data is loading. */
function EventDirectorySkeleton() {
  return (
    <div
      aria-label="Loading events"
      className="divide-y divide-border rounded-xl bg-surface shadow-xs"
    >
      {[0, 1, 2].map((row) => (
        <div
          className="flex items-center justify-between gap-6 px-6 py-5"
          key={row}
        >
          <div className="flex-1 space-y-3">
            <Skeleton className="h-5 w-2/5" />
            <Skeleton className="h-4 w-3/5" />
          </div>
          <Skeleton className="h-8 w-24" />
        </div>
      ))}
    </div>
  );
}

/** The organisation-level events workspace: orient, find an event, and act on portfolio signals. */
export function EventListView() {
  const { data: session } = useSession();
  const logout = useLogout();
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<LifecycleStatus | null>(null);
  const [page, setPage] = useState(0);
  const {
    data: paginated,
    isLoading,
    isError,
    error,
    refetch,
  } = useEventList({ search: search || undefined, page, size: PAGE_SIZE });
  const { data: portfolio } = useEventList({ size: PORTFOLIO_SIZE });
  const allItems = paginated?.content ?? [];
  const items = stageFilter
    ? allItems.filter((item) => getEventLifecycleStatus(item) === stageFilter)
    : allItems;
  const portfolioItems = portfolio?.content ?? [];
  const userName = session?.user?.employee?.fullName ?? "Planner";

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-50 flex h-16 items-center justify-between border-b border-border bg-background/90 px-4 backdrop-blur-sm sm:px-6">
        <Link className="inline-flex items-center gap-2.5" href="/events">
          <span className="grid size-7 place-items-center rounded-md bg-foreground font-serif text-lg italic text-background">
            e
          </span>
          <span className="font-serif text-xl font-medium italic tracking-tight text-foreground">
            Event
            <span className="font-normal not-italic text-primary">orch</span>
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <OrgSwitcher />
          <NotificationBell eventId={undefined} />
          <UserMenu
            email={session?.user?.employee?.email}
            name={userName}
            onLogout={logout}
            showThemeToggle
            links={[
              {
                label: "View profile",
                href: "/settings/profile",
                icon: "Profile",
              },
              { label: "Settings", href: "/settings", icon: "Settings" },
            ]}
          />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-8 sm:px-6 lg:py-10">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="m-0 text-xs font-semibold text-primary">
              EVENT PORTFOLIO
            </p>
            <h1 className="m-0 mt-2 font-serif text-4xl font-normal tracking-tight text-foreground">
              Plan every event from one place
            </h1>
            <p className="m-0 mt-2 max-w-2xl text-sm text-foreground-muted">
              See what is moving, what needs a decision, and where your team
              should focus next.
            </p>
          </div>
          <MainButton
            data-tour="create-event"
            href="/events/new"
            icon={<Icon name="Plus" />}
            isLeftIconVisible
            variant="primary"
          >
            Create event
          </MainButton>
        </div>

        <div className="mt-8">
          <PortfolioSummary items={portfolioItems} />
        </div>

        <section className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="m-0 text-2xl font-semibold tracking-tight text-foreground">
                Your events
              </h2>
              <p className="m-0 mt-1 text-sm text-foreground-muted">
                Open an event to continue from its current lifecycle stage.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Icon
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted"
                name="Search"
                size={15}
              />
              <Input
                aria-label="Search events"
                className="pl-9"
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

          <div
            className="mt-5 flex gap-1 overflow-x-auto pb-1"
            role="group"
            aria-label="Filter events by lifecycle stage"
          >
            {stageFilters.map((filter) => {
              const active = stageFilter === filter.value;
              return (
                <MainButton
                  aria-pressed={active}
                  className={cn(
                    "shrink-0 shadow-none",
                    active &&
                      "bg-foreground text-background hover:bg-foreground",
                  )}
                  key={filter.value ?? "all"}
                  onClick={() => {
                    setStageFilter(filter.value);
                    setPage(0);
                  }}
                  size="sm"
                  variant={active ? "primary" : "ghost"}
                >
                  {filter.label}
                </MainButton>
              );
            })}
          </div>

          <div className="mt-4" data-tour="event-list">
            {isLoading ? (
              <EventDirectorySkeleton />
            ) : isError ? (
              <InlineNotice
                icon={<Icon name="AlertCircle" size={16} />}
                title="Events could not be loaded"
                tone="risk"
              >
                <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted">
                  <span>
                    {(error as Error)?.message ??
                      "Check your connection and try again."}
                  </span>
                  <MainButton
                    onClick={() => void refetch()}
                    size="sm"
                    variant="outline"
                  >
                    Try again
                  </MainButton>
                </div>
              </InlineNotice>
            ) : items.length === 0 ? (
              <Empty className="min-h-80 bg-surface shadow-xs">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Icon
                      name={portfolioItems.length === 0 ? "Calendar" : "Search"}
                    />
                  </EmptyMedia>
                  <EmptyTitle>
                    {portfolioItems.length === 0
                      ? "Create your first event"
                      : "No events match this view"}
                  </EmptyTitle>
                  <EmptyDescription>
                    {portfolioItems.length === 0
                      ? "Start with a brief and Eventorch will guide the event from Concept through Closeout."
                      : "Try another lifecycle stage or clear the current search."}
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  {portfolioItems.length === 0 ? (
                    <MainButton href="/events/new" variant="primary">
                      Create event
                    </MainButton>
                  ) : (
                    <MainButton
                      onClick={() => {
                        setSearch("");
                        setStageFilter(null);
                        setPage(0);
                      }}
                      variant="outline"
                    >
                      Clear filters
                    </MainButton>
                  )}
                </EmptyContent>
              </Empty>
            ) : (
              <div className="divide-y divide-border rounded-xl bg-surface shadow-xs">
                {items.map((item) => (
                  <EventPortfolioRow item={item} key={item.id} />
                ))}
              </div>
            )}
          </div>

          {(paginated?.totalPages ?? 0) > 1 ? (
            <div className="mt-4 flex items-center justify-between">
              <p className="m-0 text-xs text-foreground-muted">
                Page {page + 1} of {paginated?.totalPages}
              </p>
              <div className="flex gap-2">
                <MainButton
                  isDisabled={page === 0}
                  onClick={() => setPage((current) => Math.max(0, current - 1))}
                  size="sm"
                  variant="outline"
                >
                  Previous
                </MainButton>
                <MainButton
                  isDisabled={page + 1 >= (paginated?.totalPages ?? 0)}
                  onClick={() => setPage((current) => current + 1)}
                  size="sm"
                  variant="outline"
                >
                  Next
                </MainButton>
              </div>
            </div>
          ) : null}
        </section>

        <section className="mt-12 border-t border-border pt-8">
          <div>
            <h2 className="m-0 text-2xl font-semibold tracking-tight text-foreground">
              Planning pulse
            </h2>
            <p className="m-0 mt-1 text-sm text-foreground-muted">
              Upcoming dates, portfolio risks, and work assigned to you.
            </p>
          </div>
          <div className="mt-5 grid gap-6 lg:grid-cols-3">
            <div>
              <h3 className="m-0 mb-3 text-sm font-semibold text-foreground">
                Coming up
              </h3>
              <UpcomingEvents items={portfolioItems} />
            </div>
            <div>
              <h3 className="m-0 mb-3 text-sm font-semibold text-foreground">
                Needs attention
              </h3>
              <NeedsAttentionWidget items={portfolioItems} />
            </div>
            <div>
              <h3 className="m-0 mb-3 text-sm font-semibold text-foreground">
                Your open work
              </h3>
              <OpenItemsWidget />
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
