"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@eventorch/ui/components/dropdown-menu';
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useState } from "react";
import { useSession } from '@/lib/session';
import { useLogout } from '../../auth/hooks/use-logout';
import { DeleteEventDialog } from "../components/delete-event-dialog";
import { PlanGenerationLoader } from "../components/plan-generation-loader";
import { useEventList } from "../hooks/use-planner-event";
import { getEventLifecyclePath } from "../lib/event-routing";
import { eventTypeOptions, type EventStatus } from "../types/orchestration";
import type { PlanGenerationPhase } from "../types/plan-generation";
import { EventPromptInput } from "./event-prompt-input";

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
  const userName = session?.user?.employee?.fullName ?? "Planner";
  const userEmail = session?.user?.employee?.email;
  const userInitials = userName
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("");

  return (
    <div className="min-h-dvh bg-paper flex flex-col">
      {/* Top spine header */}
      <header className="sticky top-0 z-50 flex items-center justify-between h-[64px] px-6 border-b border-rule bg-paper/90 backdrop-blur-sm">
        <Link className="inline-flex items-center gap-2.5" href="/events">
          <span className="grid place-items-center w-7 h-7 rounded-md bg-ink text-paper font-serif text-[17px] italic">
            e
          </span>
          <span className="font-serif text-[19px] italic font-medium tracking-[-0.015em] text-ink">
            Event<span className="text-accent not-italic font-normal">orch</span>
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                aria-label="User menu"
                className="grid place-items-center w-7 h-7 rounded-full bg-accent-tint border border-rule text-accent-ink text-[10.5px] font-semibold cursor-pointer hover:bg-accent-ink/10 transition-[background] duration-160"
                title={userName}
                type="button"
              >
                {userInitials}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[13px] font-medium text-ink">{userName}</span>
                  {userEmail ? (
                    <span className="text-[11.5px] text-ink-4 font-normal">{userEmail}</span>
                  ) : null}
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => logout()} className="text-risk cursor-pointer">
                <Icon name="LogoutCurve" size={15} />
                <span>Log out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="flex-1 flex flex-col mx-auto w-full max-w-[1120px] px-6 py-8">
        {/* Page header */}
        <div className="mb-8">
          <p className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-2">
            Event Management
          </p>
          <h1 className="font-serif text-[32px] font-normal tracking-[-0.015em] text-ink m-0">
            Events
          </h1>
          <p className="text-ink-4 text-[13.5px] mt-1.5 max-w-[680px]">
            Create a new event from a brief or browse existing ones.
          </p>
        </div>

        {isGenerating ? (
          <section className="flex-1 flex items-center justify-center">
            <PlanGenerationLoader phase={generationPhase} />
          </section>
        ) : (
          <section className="flex-1 space-y-6">
            {/* Sub-header + search + filter */}
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-serif text-[22px] font-medium tracking-[-0.01em] text-ink">
                  Existing events
                </h2>
                <p className="text-ink-4 text-[13px] mt-1">
                  Open a previous event blueprint or manage its lifecycle stage.
                </p>
              </div>
              <Link
                className="inline-flex items-center justify-center gap-2 h-[32px] px-3 rounded-[5px] text-[12.5px] font-medium bg-eo-card border border-rule-2 text-ink hover:bg-paper-2 hover:border-ink-5 transition-[background,border-color] duration-160"
                href="/events/new"
              >
                <Icon name="Plus" size={14} />
                Manual create
              </Link>
            </div>

            {/* Search + filter row */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-0 sm:w-72">
                <Icon className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-4 pointer-events-none" name="Search" size={14} />
                <input
                  className="w-full h-[34px] rounded-[5px] border border-rule bg-eo-card pl-8 pr-3 text-[13px] text-ink placeholder:text-ink-5 focus:outline-none focus:ring-1 focus:ring-accent"
                  onChange={(e) => { setSearch(e.target.value); setPage(0); }}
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
                      className={`inline-flex items-center h-[26px] px-2.5 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors ${
                        active
                          ? "bg-ink text-paper border border-ink"
                          : "bg-eo-card text-ink-4 border border-rule hover:border-ink-4 hover:text-ink"
                      }`}
                      key={f.value ?? "all"}
                      onClick={() => { setStageFilter(f.value); setPage(0); }}
                      type="button"
                    >
                      {f.label}
                    </button>
                  );
                })}
                {isLoading ? (
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-4 ml-1">
                    <span className="inline-block w-3 h-3 rounded-full border-2 border-ink-4/30 border-t-ink-4 animate-spin" />
                    Syncing
                  </span>
                ) : null}
              </div>
            </div>

            {/* Content: error / empty / table */}
            {isError ? (
              <div className="p-3 px-4 rounded-md bg-risk-tint border border-risk/26 text-risk text-[13px]">
                {(error as Error)?.message ?? "Failed to load events"}
              </div>
            ) : items.length === 0 && !isLoading ? (
              <div className="flex flex-col items-center justify-center py-20 text-center rounded-lg border border-rule bg-eo-card">
                <Icon className="text-ink-5/50 mb-4" name="Calendar" size={44} />
                <h2 className="font-serif text-[22px] font-medium text-ink">No events yet</h2>
                <p className="mt-1.5 max-w-md text-[13px] text-ink-4">
                  Describe the event below to create the event and generate its first service plan.
                </p>
              </div>
            ) : (
              <div className="border border-rule rounded-lg bg-eo-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px]">
                    <thead>
                      <tr className="border-b border-rule bg-paper-2">
                        <th className="px-4 py-[11px] text-left font-semibold text-ink-4 text-[10.5px] uppercase tracking-[0.12em]">Name</th>
                        <th className="px-4 py-[11px] text-left font-semibold text-ink-4 text-[10.5px] uppercase tracking-[0.12em]">Type</th>
                        <th className="px-4 py-[11px] text-left font-semibold text-ink-4 text-[10.5px] uppercase tracking-[0.12em]">Status</th>
                        <th className="hidden md:table-cell px-4 py-[11px] text-left font-semibold text-ink-4 text-[10.5px] uppercase tracking-[0.12em]">Dates</th>
                        <th className="hidden sm:table-cell px-4 py-[11px] text-left font-semibold text-ink-4 text-[10.5px] uppercase tracking-[0.12em]">Services</th>
                        <th className="px-4 py-[11px]" />
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => {
                        const progress = item.totalServices > 0
                          ? Math.round((item.completedServices / item.totalServices) * 100)
                          : 0;
                        return (
                          <tr className="border-b border-rule last:border-b-0 hover:bg-paper transition-[background] duration-160" key={item.id}>
                            <td className="px-4 py-3.5">
                              <Link
                                className="font-semibold text-[13.5px] text-ink hover:text-accent transition-colors duration-160"
                                href={getEventLifecyclePath(item.id, item.status ?? "PLANNING")}
                              >
                                {item.name}
                              </Link>
                            </td>
                            <td className="px-4 py-3.5 text-ink-4">
                              {item.eventType
                                ? (eventTypeOptions.find((o) => o.value === item.eventType)?.label ?? item.eventType)
                                : "\u2014"}
                            </td>
                            <td className="px-4 py-3.5">
                              <span className={`inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-[11px] font-medium whitespace-nowrap ${statusPill[item.status ?? "CANCELLED"] ?? "bg-paper-2 border-rule text-ink-4"}`}>
                                {item.status === "PLANNING" ? "Planning" :
                                 item.status === "COORDINATION" ? "Coordination" :
                                 item.status === "EXECUTION" ? "Execution" :
                                 item.status === "COMPLETED" ? "Completed" :
                                 item.status === "CANCELLED" ? "Cancelled" : "\u2014"}
                              </span>
                            </td>
                            <td className="hidden md:table-cell px-4 py-3.5 text-ink-4 font-mono text-[12px]">
                              {formatDateRange(item.startDate, item.endDate)}
                            </td>
                            <td className="hidden sm:table-cell px-4 py-3.5">
                              <div className="flex items-center gap-2.5">
                                <div className="h-1 rounded-full overflow-hidden bg-rule w-20">
                                  <span className="block h-full rounded-full bg-ink" style={{ width: `${progress}%` }} />
                                </div>
                                <span className="font-mono tabular-nums text-[12px] text-ink-4">
                                  {item.completedServices}/{item.totalServices}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <DeleteEventDialog eventId={item.id} eventName={item.name ?? ""} status={item.status ?? "PLANNING"} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {totalPages > 1 ? (
                  <div className="flex items-center justify-between border-t border-rule px-4 py-3">
                    <span className="text-[12px] text-ink-4">Page {page + 1} of {totalPages}</span>
                    <div className="flex gap-2">
                      <button
                        className="inline-flex items-center justify-center gap-1.5 h-[28px] px-3 rounded-[5px] text-[12px] font-medium bg-eo-card border border-rule text-ink-4 hover:border-ink-4 hover:text-ink transition-[background,border-color] duration-160 disabled:opacity-40 disabled:cursor-not-allowed"
                        disabled={page <= 0}
                        onClick={() => setPage((p) => p - 1)}
                        type="button"
                      >
                        <Icon name="ChevronLeft" size={12} /> Previous
                      </button>
                      <button
                        className="inline-flex items-center justify-center gap-1.5 h-[28px] px-3 rounded-[5px] text-[12px] font-medium bg-eo-card border border-rule text-ink-4 hover:border-ink-4 hover:text-ink transition-[background,border-color] duration-160 disabled:opacity-40 disabled:cursor-not-allowed"
                        disabled={page >= totalPages - 1}
                        onClick={() => setPage((p) => p + 1)}
                        type="button"
                      >
                        Next <Icon name="ChevronRight" size={12} />
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </section>
        )}

        {/* AI prompt input */}
        <div className="pt-6 pb-8">
          <EventPromptInput onPhaseChange={setGenerationPhase} />
        </div>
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
