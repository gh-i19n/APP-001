"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { EventSwitcher } from "@eventorch/ui/lib/event-switcher";
import { UserMenu } from "@eventorch/ui/lib/user-menu";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, type ReactNode, useEffect, useState } from "react";
import { useSession } from "@/lib/session";
import { useLogout } from "@/modules/auth";
import { useEventList } from "../../../hooks/use-planner-event";
import {
  canonicalizeEventPath,
  getEventLifecyclePath,
} from "../../../lib/event-routing";
import {
  EVENT_NAVIGATION,
  eventSubNavigation,
  isNavigationPathActive,
} from "../../../lib/event-navigation";
import { useEventorchDesignData } from "./use-design-dashboard-data";
import { OrchestrationRail } from "./orchestration-rail";
import { PlanOpenItemsRail } from "./plan-open-items-rail";
import { CountdownTimer } from "@eventorch/ui/components/countdown-timer";
import type {
  EventPhase,
  EventPhaseStates,
} from "../../../types/orchestration";
import type { EventorchData, EventorchSectionId } from "./design-types";
import { PhaseChip } from "./phase-chip";

const LIFECYCLE_PHASES: ReadonlyArray<{
  readonly id: string;
  readonly label: string;
  readonly phase: EventPhase;
  readonly stateKey: "planning" | "promotion" | "eventDay" | "postEvent";
  readonly href: ((eventId: string) => string) | null;
}> = [
  {
    id: "PLANNING",
    label: "Planning",
    phase: "PLANNING",
    stateKey: "planning",
    href: (id) => `/events/${id}/plan/understanding`,
  },
  {
    id: "PROMOTION",
    label: "Promotion",
    phase: "PROMOTION",
    stateKey: "promotion",
    href: null,
  },
  {
    id: "EVENT_DAY",
    label: "Event Day",
    phase: "EVENT_DAY",
    stateKey: "eventDay",
    href: null,
  },
  {
    id: "POST_EVENT",
    label: "Post Event",
    phase: "POST_EVENT",
    stateKey: "postEvent",
    href: null,
  },
];

function resolvePhaseState(
  stateKey: "planning" | "promotion" | "eventDay" | "postEvent",
  phaseStates: EventPhaseStates | null,
  fallbackStatus: string | null | undefined,
  index: number,
): "INACTIVE" | "ACTIVE" | "COMPLETED" {
  if (phaseStates) return phaseStates[stateKey];
  const legacyIndex = (() => {
    switch (fallbackStatus) {
      case "PROMOTION":
      case "COORDINATION":
        return 1;
      case "EVENT_DAY":
      case "EXECUTION":
        return 2;
      case "POST_EVENT":
      case "COMPLETED":
        return 3;
      default:
        return 0;
    }
  })();
  if (index < legacyIndex) return "COMPLETED";
  if (index === legacyIndex) return "ACTIVE";
  return "INACTIVE";
}

interface DesignShellProperties {
  readonly active: EventorchSectionId;
  readonly children:
    | ReactNode
    | ((
        data: EventorchData,
        actions: { selectWorkstream: (id: string | null) => void },
      ) => ReactNode);
  readonly useRail?: boolean;
  readonly leftRailSlot?: ReactNode;
  readonly showPlanOpenItemsRail?: boolean;
}

export function DesignShell({
  active,
  children,
  useRail = true,
  leftRailSlot,
  showPlanOpenItemsRail = false,
}: DesignShellProperties) {
  const router = useRouter();
  const pathname = usePathname();
  const {
    data: designData,
    eventId,
    eventStatus,
    eventPhaseStates,
    eventStartDate,
    isEmpty,
    isError,
    isFetching,
  } = useEventorchDesignData();
  const { data: session } = useSession();
  const logout = useLogout();
  const { data: eventList } = useEventList({ size: 50 });
  const eventName = designData?.event.name ?? "Select an event";
  const eventClient = designData?.event.client ?? "Eventorch";
  const owner =
    session?.user?.employee?.fullName ?? designData?.event.owner ?? "Planner";
  const userEmail = session?.user?.employee?.email;
  const [selectedWorkstreamId, setSelectedWorkstreamId] = useState<
    string | null
  >(null);
  const [leftRailOpen, setLeftRailOpen] = useState(true);
  const [rightRailOpen, setRightRailOpen] = useState(true);
  const hasLeftRail = showPlanOpenItemsRail && useRail;
  const hasRightRail = useRail;
  const activeSection =
    EVENT_NAVIGATION.find((section) => section.id === active) ??
    EVENT_NAVIGATION[0];
  const subNavigation = eventSubNavigation(active);
  const activeSubSection = eventId
    ? subNavigation.find((section) =>
        isNavigationPathActive(pathname, section.href(eventId)),
      )
    : undefined;
  const activePhaseIndex = LIFECYCLE_PHASES.findIndex(
    (phase, index) =>
      resolvePhaseState(
        phase.stateKey,
        eventPhaseStates,
        eventStatus,
        index,
      ) === "ACTIVE",
  );
  const activePhase =
    LIFECYCLE_PHASES[activePhaseIndex >= 0 ? activePhaseIndex : 0];

  useEffect(() => {
    const canonicalSlug = designData?.event.slug;
    if (!eventId || !canonicalSlug || eventId === canonicalSlug) return;
    router.replace(canonicalizeEventPath(pathname, eventId, canonicalSlug));
  }, [designData?.event.slug, eventId, pathname, router]);

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-rule bg-paper/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 items-center gap-1.5 px-4 sm:gap-3 sm:px-6">
          <Link className="inline-flex items-center gap-2.5" href="/events">
            <span className="grid size-8 place-items-center rounded-lg bg-ink font-serif text-base italic text-paper shadow-sm sm:size-7 sm:rounded-md">
              e
            </span>
            <span className="hidden text-lg font-medium italic tracking-tight text-ink sm:inline">
              Event
              <span className="not-italic font-normal text-accent">orch</span>
            </span>
          </Link>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                className="min-w-0 flex-1 basis-0 justify-between overflow-hidden border-rule bg-eo-card px-3 text-left shadow-none sm:hidden"
                variant="outline"
                type="button"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium uppercase tracking-widest text-ink-5">
                    {eventName}
                  </span>
                  <span className="block truncate text-sm font-semibold text-ink">
                    {activeSection?.label}
                    {activeSubSection ? ` / ${activeSubSection.label}` : ""}
                  </span>
                </span>
                <Icon
                  className="shrink-0 text-ink-4"
                  name="ChevronsUpDown"
                  size={14}
                />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              {EVENT_NAVIGATION.map((section) => (
                <DropdownMenuItem
                  asChild
                  className="min-h-10 rounded-md px-3"
                  key={section.id}
                >
                  <Link
                    className="flex cursor-pointer items-center justify-between"
                    href={eventId ? section.href(eventId) : "/events"}
                  >
                    <span className="flex items-center gap-2">
                      <Icon name={section.icon} size={14} />
                      {section.label}
                    </span>
                    {section.id === active ? (
                      <Icon className="text-accent" name="Check" size={14} />
                    ) : null}
                  </Link>
                </DropdownMenuItem>
              ))}
              {subNavigation.length ? <DropdownMenuSeparator /> : null}
              {subNavigation.map((section) => (
                <DropdownMenuItem
                  asChild
                  className="min-h-10 rounded-md px-3"
                  key={section.id}
                >
                  <Link
                    className="flex cursor-pointer items-center justify-between pl-6"
                    href={eventId ? section.href(eventId) : "/events"}
                  >
                    {section.label}
                    {eventId &&
                    isNavigationPathActive(pathname, section.href(eventId)) ? (
                      <Icon className="text-accent" name="Check" size={14} />
                    ) : null}
                  </Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild className="min-h-10 rounded-md px-3">
                <Link
                  className="flex cursor-pointer items-center gap-2"
                  href="/events"
                >
                  <Icon name="ChevronsUpDown" size={14} />
                  Browse all events
                </Link>
              </DropdownMenuItem>
              {(eventList?.content ?? [])
                .filter(
                  (event) => event.id !== eventId && event.slug !== eventId,
                )
                .slice(0, 4)
                .map((event) => (
                  <DropdownMenuItem
                    className="min-h-10 cursor-pointer rounded-md px-3"
                    key={event.id}
                    onSelect={() =>
                      router.push(
                        getEventLifecyclePath(
                          event.id,
                          event.status ?? "PLANNING",
                          event.slug,
                        ),
                      )
                    }
                  >
                    <Icon name="Calendar" size={14} />
                    <span className="truncate">
                      {event.name ?? "Untitled event"}
                    </span>
                  </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <nav
            aria-label="Sections"
            className="hidden h-16 min-w-0 flex-1 items-center justify-center xl:flex"
          >
            {EVENT_NAVIGATION.map((section) => (
              <Link
                key={section.id}
                className={
                  section.id === active
                    ? "inline-flex h-full items-center gap-2 border-b-2 border-accent px-4 text-sm font-semibold text-ink"
                    : "inline-flex h-full items-center gap-2 border-b-2 border-transparent px-4 text-sm font-medium text-ink-4 transition-colors hover:text-ink"
                }
                href={eventId ? section.href(eventId) : "/events"}
              >
                <Icon name={section.icon} size={14} />
                {section.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center justify-end gap-1.5 sm:gap-2.5">
            <div className="hidden lg:block">
              <EventSwitcher
                badge={eventClient.slice(0, 2).toUpperCase()}
                items={(eventList?.content ?? []).map((ev) => ({
                  id: ev.id,
                  name: ev.name ?? "Untitled event",
                  meta: ev.eventType?.replaceAll("_", " ") ?? "Event",
                  isActive: ev.id === eventId || ev.slug === eventId,
                }))}
                label={eventClient}
                onBrowseAll={() => router.push("/events")}
                onSelect={(id) => {
                  const ev = (eventList?.content ?? []).find(
                    (event) => event.id === id,
                  );
                  if (ev) {
                    router.push(
                      getEventLifecyclePath(
                        ev.id,
                        ev.status ?? "PLANNING",
                        ev.slug,
                      ),
                    );
                  }
                }}
                sublabel={eventName}
              />
            </div>
            <UserMenu
              className="size-9 text-xs sm:size-8"
              email={userEmail}
              name={owner}
              onLogout={logout}
              showThemeToggle
              links={[
                {
                  label: "Settings",
                  href: "/settings",
                  icon: "Settings",
                },
              ]}
            />
          </div>
        </div>

        <nav
          aria-label="Sections"
          className="hidden h-12 items-center gap-1 overflow-x-auto px-6 sm:flex xl:hidden"
        >
          {EVENT_NAVIGATION.map((section) => (
            <Link
              key={section.id}
              className={
                section.id === active
                  ? "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-ink px-3.5 text-sm font-semibold text-paper shadow-sm"
                  : "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium text-ink-4 transition-colors hover:bg-eo-card hover:text-ink"
              }
              href={eventId ? section.href(eventId) : "/events"}
            >
              <Icon name={section.icon} size={13} />
              {section.label}
            </Link>
          ))}
        </nav>
      </header>
      <div className="sticky top-16 z-40 flex h-12 items-center gap-3 border-b border-rule bg-paper/95 px-4 shadow-xs backdrop-blur-md sm:top-28 sm:px-6 xl:top-16">
        {hasLeftRail ? (
          <button
            type="button"
            onClick={() => setLeftRailOpen((prev) => !prev)}
            className="hidden xl:inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-rule bg-eo-card text-ink-4 hover:bg-accent-tint hover:text-accent hover:border-accent/30 transition-colors"
            aria-label={
              leftRailOpen ? "Collapse left sidebar" : "Expand left sidebar"
            }
          >
            <Icon
              name={leftRailOpen ? "ChevronLeft" : "ChevronRight"}
              size={14}
            />
          </button>
        ) : null}
        <div className="flex min-w-0 flex-1 items-center sm:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-tint text-accent">
              <span className="size-2 rounded-full bg-current" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-medium uppercase tracking-widest text-ink-5">
                Phase {Math.max(activePhaseIndex + 1, 1)} of{" "}
                {LIFECYCLE_PHASES.length}
              </span>
              {activePhase ? (
                <PhaseChip
                  eventId={eventId}
                  href={
                    eventId && activePhase.href
                      ? activePhase.href(eventId)
                      : null
                  }
                  label={activePhase.label}
                  phase={activePhase.phase}
                  phaseState="ACTIVE"
                />
              ) : null}
            </span>
          </div>
        </div>

        <div className="hidden min-w-0 flex-1 items-center sm:flex">
          {subNavigation.length ? (
            <nav
              aria-label={`${activeSection.label} sections`}
              className="flex min-w-0 items-center gap-1 overflow-x-auto"
            >
              {subNavigation.map((section) => {
                const href = eventId ? section.href(eventId) : "/events";
                const isActive =
                  eventId !== undefined &&
                  isNavigationPathActive(pathname, href);
                return (
                  <Link
                    className={
                      isActive
                        ? "inline-flex h-8 shrink-0 items-center rounded-lg bg-ink px-3 text-xs font-semibold text-paper"
                        : "inline-flex h-8 shrink-0 items-center rounded-lg px-3 text-xs font-medium text-ink-4 transition-colors hover:bg-eo-card hover:text-ink"
                    }
                    href={href}
                    key={section.id}
                  >
                    {section.label}
                  </Link>
                );
              })}
            </nav>
          ) : (
            <div className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-rule bg-eo-card p-1">
              {LIFECYCLE_PHASES.map((phase, index) => {
                const phaseState = resolvePhaseState(
                  phase.stateKey,
                  eventPhaseStates,
                  eventStatus,
                  index,
                );
                return (
                  <Fragment key={phase.id}>
                    <span
                      className={`inline-flex h-7 items-center rounded-lg px-2.5 ${
                        phaseState === "ACTIVE"
                          ? "bg-paper ring-1 ring-rule"
                          : ""
                      }`}
                    >
                      <PhaseChip
                        label={phase.label}
                        phase={phase.phase}
                        phaseState={phaseState}
                        href={
                          eventId
                            ? phase.href
                              ? phase.href(eventId)
                              : null
                            : null
                        }
                        eventId={eventId}
                      />
                    </span>
                  </Fragment>
                );
              })}
            </div>
          )}
        </div>
        <div className="hidden items-center justify-center gap-4 overflow-hidden lg:flex">
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-3">
            <span className="text-ink-5 font-sans text-xs uppercase tracking-wider">
              Status
            </span>
            <span>
              {isFetching
                ? "Refreshing"
                : isError
                  ? "Unavailable"
                  : isEmpty
                    ? "No event selected"
                    : eventStatus === "CANCELLED"
                      ? "Inactive"
                      : "Active"}
            </span>
          </span>
          <CountdownTimer startDate={eventStartDate} />
        </div>
        {designData && designData.event.dates ? (
          <div
            className={`ml-auto inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs ${
              designData.event.isDatePast
                ? "bg-danger/8 border-danger/20 text-danger"
                : "bg-eo-card border-rule text-ink-4"
            }`}
          >
            <Icon name="Calendar" size={12} />
            <span className="text-xs">
              {designData.event.dates}
              {designData.event.isDatePast ? " · Past" : ""}
            </span>
          </div>
        ) : null}
        {hasRightRail ? (
          <button
            type="button"
            onClick={() => setRightRailOpen((prev) => !prev)}
            className="hidden xl:inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-rule bg-eo-card text-ink-4 hover:bg-accent-tint hover:text-accent hover:border-accent/30 transition-colors"
            aria-label={
              rightRailOpen ? "Collapse right sidebar" : "Expand right sidebar"
            }
          >
            <Icon
              name={rightRailOpen ? "ChevronRight" : "ChevronLeft"}
              size={14}
            />
          </button>
        ) : null}
      </div>
      <div
        className={`grid bg-paper max-xl:grid-cols-1 max-xl:[&>aside]:static max-xl:[&>aside]:max-h-none max-xl:[&>aside]:w-full max-xl:[&>aside]:border-x-0 transition-[grid-template-columns] duration-300 ease-out ${
          hasLeftRail
            ? leftRailOpen && rightRailOpen
              ? "grid-cols-[391px_minmax(0,1fr)_391px]"
              : leftRailOpen
                ? "grid-cols-[391px_minmax(0,1fr)_0px]"
                : rightRailOpen
                  ? "grid-cols-[0px_minmax(0,1fr)_391px]"
                  : "grid-cols-[0px_minmax(0,1fr)_0px]"
            : hasRightRail
              ? rightRailOpen
                ? "grid-cols-[minmax(0,1fr)_391px]"
                : "grid-cols-[minmax(0,1fr)_0px]"
              : "grid-cols-[minmax(0,1fr)]"
        }`}
      >
        {hasLeftRail && designData ? (
          <PlanOpenItemsRail
            collapsed={!leftRailOpen}
            data={designData}
            slot={leftRailSlot}
          />
        ) : null}
        <main className="order-1 flex min-w-0 overflow-hidden xl:order-none">
          {typeof children !== "function" ? (
            <div className="flex w-full">
              <div className="flex-1 min-w-0">{children}</div>
            </div>
          ) : designData ? (
            <div className="flex w-full">
              <div className="flex-1 min-w-0">
                {children(designData, {
                  selectWorkstream: setSelectedWorkstreamId,
                })}
              </div>
            </div>
          ) : (
            <section className="w-full px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pb-14">
              <div className="rounded-lg border border-rule bg-eo-card p-4">
                <h3 className="m-0 mb-2 text-base font-medium text-ink">
                  {isFetching
                    ? "Loading event snapshot"
                    : "No planning snapshot available"}
                </h3>
                <p className="m-0 mb-3.5 text-sm leading-normal text-ink-4">
                  {isFetching
                    ? "Fetching the server planning snapshot for this event."
                    : "Open an event with a generated planning snapshot to view this workspace."}
                </p>
                <Button asChild size="sm">
                  <Link href="/events">Open events</Link>
                </Button>
              </div>
            </section>
          )}
        </main>
        {useRail && designData ? (
          <OrchestrationRail
            active={active}
            collapsed={!rightRailOpen}
            data={designData}
            selectedWorkstreamId={selectedWorkstreamId}
          />
        ) : null}
      </div>
    </>
  );
}
