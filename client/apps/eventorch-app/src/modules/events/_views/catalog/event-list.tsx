"use client";

import { UserMenu } from "@eventorch/ui/lib/user-menu";
import { DataTable } from "@eventorch/ui/lib/data-table";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/lib/session";
import { OrgSwitcher } from "@/modules/auth/components/org-switcher";
import { useLogout } from "@/modules/auth";
import { DeleteEventDialog } from "../../components/delete-event-dialog";
import { useEventList } from "../../hooks/use-planner-event";
import { getEventLifecyclePath } from "../../lib/event-routing";
import { eventTypeOptions, type EventStatus } from "../../types/orchestration";
import { AttentionPlaceholder } from "./attention-placeholder";
import { eventListColumns } from "./event-list-columns";
import { PortfolioSnapshot } from "./portfolio-snapshot";
import { UpcomingEvents } from "./upcoming-events";
import { formatDateRange } from "@eventorch/ui/lib/utils";

const PORTFOLIO_SIZE = 100;

const PAGE_SIZE = 20;

const stageFilters: { label: string; value: EventStatus | null }[] = [
  { label: "All", value: null },
  { label: "Planning", value: "PLANNING" as EventStatus },
  { label: "Coordination", value: "COORDINATION" as EventStatus },
  { label: "Execution", value: "EXECUTION" as EventStatus },
  { label: "Completed", value: "COMPLETED" as EventStatus },
];

const statusPill: Record<string, string> = {
  PLANNING: "bg-info-tint border-transparent text-info",
  COORDINATION: "bg-warn-tint border-transparent text-warn",
  EXECUTION: "bg-risk-tint border-transparent text-risk",
  COMPLETED: "bg-ok-tint border-transparent text-ok",
  CANCELLED: "bg-paper-2 border-rule text-ink-4",
};

export function EventListView() {
  const { data: session } = useSession();
  const logout = useLogout();
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<EventStatus | null>(null);
  const [page, setPage] = useState(0);

  const {
    data: paginated,
    isLoading,
    isError,
    error,
  } = useEventList({
    search: search || undefined,
    status: stageFilter ?? undefined,
    page,
    size: PAGE_SIZE,
  });
  const { data: portfolio } = useEventList({ size: PORTFOLIO_SIZE });

  const items = paginated?.content ?? [];
  const totalPages = paginated?.totalPages ?? 0;
  const portfolioItems = portfolio?.content ?? [];
  const userName = session?.user?.employee?.fullName ?? "Planner";
  const userEmail = session?.user?.employee?.email;

  return (
    <div className="min-h-dvh bg-paper flex flex-col">
      {/* Top spine header */}
      <header className="sticky top-0 z-50 flex h-16 items-center justify-between border-b border-rule bg-paper/90 px-4 backdrop-blur-sm sm:px-6">
        <Link className="inline-flex items-center gap-2.5" href="/events">
          <span className="grid place-items-center w-7 h-7 rounded-md bg-ink text-paper font-serif text-lg italic">
            e
          </span>
          <span className="font-serif text-xl italic font-medium tracking-tight text-ink">
            Event
            <span className="text-accent not-italic font-normal">orch</span>
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <OrgSwitcher />
          <UserMenu
            email={userEmail}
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

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8">
        {/* Page header */}
        <div className="mb-8">
          <p className="text-ink-4 text-xs font-medium tracking-widest uppercase mb-2">
            Event Management
          </p>
          <h1 className="font-serif text-3xl font-normal tracking-tight text-ink m-0">
            Events
          </h1>
          <p className="text-ink-4 text-sm mt-1.5 max-w-170">
            Create a new event from a brief or browse existing ones.
          </p>
        </div>

        <div className="mb-10 space-y-8">
          <PortfolioSnapshot items={portfolioItems} />

          <section>
            <h2 className="font-serif text-2xl font-medium tracking-tight text-ink mb-3">
              Upcoming events
            </h2>
            <UpcomingEvents items={portfolioItems} />
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section>
              <h2 className="font-serif text-2xl font-medium tracking-tight text-ink mb-3">
                Needs your attention
              </h2>
              <AttentionPlaceholder
                description="This will surface overdue approvals, budget variances, and at-risk services across every event once it's wired up."
                icon="AlertCircle"
                title="Not available yet"
              />
            </section>
            <section>
              <h2 className="font-serif text-2xl font-medium tracking-tight text-ink mb-3">
                Your open items
              </h2>
              <AttentionPlaceholder
                description="This will collect clarifications and tasks assigned to you across every event once it's wired up."
                icon="ClipboardList"
                title="Not available yet"
              />
            </section>
          </div>
        </div>

        <section className="flex-1 space-y-6">
          {/* Sub-header + search + filter */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl font-medium tracking-tight text-ink">
                Existing events
              </h2>
              <p className="text-ink-4 text-sm mt-1">
                Open a previous event blueprint or manage its lifecycle stage.
              </p>
            </div>
            <Link
              data-tour="create-event"
              className="inline-flex items-center justify-center gap-2 h-8 px-3 rounded-md text-sm font-medium bg-accent text-paper hover:bg-accent/90 transition-[background,border-color] duration-160"
              href="/events/new"
            >
              <Icon name="Plus" size={14} />
              New event
            </Link>
          </div>

          {/* Search + filter row */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full min-w-0 sm:w-72">
              <Icon
                className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-4 pointer-events-none"
                name="Search"
                size={14}
              />
              <input
                className="w-full h-8.5 rounded-md border border-rule bg-eo-card pl-8 pr-3 text-sm text-ink placeholder:text-ink-5 focus:outline-none focus:ring-1 focus:ring-accent"
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Search events"
                type="search"
                value={search}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {stageFilters.map((f) => {
                const active = stageFilter === f.value;
                return (
                  <button
                    className={`inline-flex items-center h-6.5 px-2.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? "bg-ink text-paper border border-ink"
                        : "bg-eo-card text-ink-4 border border-rule hover:border-ink-4 hover:text-ink"
                    }`}
                    key={f.value ?? "all"}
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
              {isLoading ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-ink-4 ml-1">
                  <span className="inline-block w-3 h-3 rounded-full border-2 border-ink-4/30 border-t-ink-4 animate-spin" />
                  Syncing
                </span>
              ) : null}
            </div>
          </div>

          {/* Content: error / empty / table */}
          {isError ? (
            <div className="p-3 px-4 rounded-md bg-risk-tint border border-risk/26 text-risk text-sm">
              {(error as Error)?.message ?? "Failed to load events"}
            </div>
          ) : items.length === 0 && !isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 text-center rounded-lg border border-rule bg-eo-card">
              <Icon className="text-ink-5/50 mb-4" name="Calendar" size={44} />
              <h2 className="font-serif text-2xl font-medium text-ink">
                No events yet
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-ink-4">
                Describe the event below to create the event and generate its
                first service plan.
              </p>
            </div>
          ) : (
            <div data-tour="event-list">
              <div className="space-y-2 sm:hidden">
                {items.map((item) => {
                  const progress =
                    item.totalServices > 0
                      ? Math.round(
                          (item.completedServices / item.totalServices) * 100,
                        )
                      : 0;
                  const eventTypeLabel = item.eventType
                    ? (eventTypeOptions.find(
                        (option) => option.value === item.eventType,
                      )?.label ?? item.eventType)
                    : "Event";
                  const statusLabel =
                    item.status === "PLANNING"
                      ? "Planning"
                      : item.status === "COORDINATION"
                        ? "Coordination"
                        : item.status === "EXECUTION"
                          ? "Execution"
                          : item.status === "COMPLETED"
                            ? "Completed"
                            : item.status === "CANCELLED"
                              ? "Cancelled"
                              : "Unknown";

                  return (
                    <article
                      className="rounded-lg border border-rule bg-eo-card p-4"
                      key={item.id}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            className="text-sm font-semibold leading-snug text-ink transition-colors hover:text-accent"
                            href={getEventLifecyclePath(
                              item.id,
                              item.status ?? "PLANNING",
                              item.slug,
                            )}
                          >
                            {item.name && item.name !== "Drafting event\u2026"
                              ? item.name
                              : "Untitled event"}
                          </Link>
                          <div className="mt-1 text-xs text-ink-4">
                            {eventTypeLabel}
                          </div>
                        </div>
                        <DeleteEventDialog
                          eventId={item.id}
                          eventName={
                            item.name && item.name !== "Drafting event\u2026"
                              ? item.name
                              : "Untitled event"
                          }
                          status={item.status ?? "PLANNING"}
                        />
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-3">
                        <span
                          className={`inline-flex h-6 items-center rounded-full px-2 text-xs font-medium ${statusPill[item.status ?? "CANCELLED"] ?? "bg-paper-2 text-ink-4"}`}
                        >
                          {statusLabel}
                        </span>
                        <span className="font-mono text-xs text-ink-4">
                          {formatDateRange(item.startDate, item.endDate)}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center gap-3">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-rule">
                          <span
                            className="block h-full rounded-full bg-ink"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs tabular-nums text-ink-4">
                          {item.completedServices}/{item.totalServices}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="hidden min-w-0 max-w-full sm:block">
                <DataTable
                  columns={eventListColumns}
                  data={items}
                  enableRowSelection={false}
                  getRowId={(event) => event.id}
                  manualPagination
                  onPaginationChange={(pagination) =>
                    setPage(pagination.pageIndex)
                  }
                  pageCount={totalPages}
                  pagination={{ pageIndex: page, pageSize: PAGE_SIZE }}
                  showPageSizeSelector={false}
                  showPagination={totalPages > 1}
                  tableClassName="table-fixed [&_th]:px-3 [&_td]:overflow-hidden [&_td]:px-3"
                  tableContainerClassName="overflow-x-hidden"
                />
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
