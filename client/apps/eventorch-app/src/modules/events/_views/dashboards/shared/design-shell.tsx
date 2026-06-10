"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import { EventSwitcher } from "@eventorch/ui/lib/event-switcher";
import { UserMenu } from "@eventorch/ui/lib/user-menu";
import { ThemeSwitcher } from "@eventorch/ui/components/theme-switcher";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { useSession } from "@/lib/session";
import { useLogout } from "@/modules/auth";
import { useEventList } from "../../../hooks/use-planner-event";
import { getEventLifecyclePath } from "../../../lib/event-routing";
import { useEventorchDesignData } from "./use-design-dashboard-data";
import { OrchestrationRail } from "./orchestration-rail";
import { PlanOpenItemsRail } from "./plan-open-items-rail";
import { CountdownTimer } from "./countdown-timer";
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
    href: (id) => `/events/${id}/planning`,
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

const PLANNING_SECTIONS: ReadonlyArray<{
  readonly id: EventorchSectionId;
  readonly label: string;
  readonly href: (eventId: string) => string;
}> = [
  { id: "brief", label: "Event Brief", href: (id) => `/events/${id}/planning` },
  {
    id: "blueprint",
    label: "Service Blueprint",
    href: (id) => `/events/${id}/planning/services`,
  },
  {
    id: "risks",
    label: "Risk Register",
    href: (id) => `/events/${id}/planning/risks`,
  },
  {
    id: "team",
    label: "Team & Clients",
    href: (id) => `/events/${id}/planning/team`,
  },
];

interface DesignShellProperties {
  readonly active: EventorchSectionId;
  readonly children: (
    data: EventorchData,
    actions: { selectWorkstream: (id: string | null) => void },
  ) => ReactNode;
  readonly useRail?: boolean;
}

function MiniCalendar() {
  const today = new Date();
  const month = today.toLocaleString("en-US", { month: "short" });
  const day = today.getDate();
  const dayName = today.toLocaleString("en-US", { weekday: "long" });

  return (
    <div className="bg-eo-card border border-rule rounded-lg overflow-hidden shadow-sh-1 w-45">
      <div className="bg-accent text-paper text-center py-2.5">
        <div className="text-xs uppercase tracking-widest font-semibold">
          {month}
        </div>
        <div className="font-serif text-[36px] font-medium leading-none mt-1">
          {day}
        </div>
      </div>
      <div className="py-2 text-center">
        <div className="text-xs text-ink-4 font-medium">{dayName}</div>
      </div>
    </div>
  );
}

export function DesignShell({
  active,
  children,
  useRail = true,
}: DesignShellProperties) {
  const router = useRouter();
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
  const eventCode = designData?.event.code ?? "NO-EVENT";
  const eventClient = designData?.event.client ?? "Eventorch";
  const owner =
    session?.user?.employee?.fullName ?? designData?.event.owner ?? "Planner";
  const userEmail = session?.user?.employee?.email;
  const [selectedWorkstreamId, setSelectedWorkstreamId] = useState<
    string | null
  >(null);

  return (
    <>
      <header className="sticky top-0 z-50 grid grid-cols-[220px_1fr_auto] items-center h-16 px-6 border-b border-rule bg-paper/90 backdrop-blur-sm">
        <Link className="inline-flex items-center gap-2.5" href="/events">
          <span className="grid place-items-center w-7 h-7 rounded-md bg-ink text-paper font-serif text-[17px] italic">
            e
          </span>
          <span className="font-serif text-[19px] italic font-medium tracking-[-0.015em] text-ink">
            Event
            <span className="text-accent not-italic font-normal">orch</span>
          </span>
        </Link>
        <nav
          aria-label="Sections"
          className="flex items-stretch h-full justify-center"
        >
          {PLANNING_SECTIONS.map((section) => (
            <Link
              key={section.id}
              className={
                section.id === active
                  ? "inline-flex items-center h-full px-4 text-sm font-medium text-ink border-b-2 border-accent bg-transparent"
                  : "inline-flex items-center h-full px-4 text-sm font-medium text-ink-4 border-b-2 border-transparent bg-transparent hover:text-ink"
              }
              href={eventId ? section.href(eventId) : "/events"}
            >
              {section.label}
            </Link>
          ))}
          <span className="w-px bg-rule my-4 mx-1.5" />
          <Link
            className={
              active === "war-room"
                ? "inline-flex items-center gap-2 h-full px-4 text-sm font-medium text-ink border-b-2 border-accent bg-transparent"
                : "inline-flex items-center gap-2 h-full px-4 text-sm font-medium text-ink-4 border-b-2 border-transparent bg-transparent hover:text-ink"
            }
            href={eventId ? `/events/${eventId}/coordination` : "/events"}
          >
            <Icon name="Diagram" size={14} />
            War Room
          </Link>
        </nav>
        <div className="flex items-center gap-2.5">
          <EventSwitcher
            badge={eventClient.slice(0, 2).toUpperCase()}
            items={(eventList?.content ?? []).map((ev) => ({
              id: ev.id,
              name: ev.name ?? "Untitled event",
              meta: ev.eventType?.replaceAll("_", " ") ?? "Event",
              isActive: ev.id === eventId,
            }))}
            label={eventClient}
            onBrowseAll={() => router.push("/events")}
            onSelect={(id) => {
              const ev = (eventList?.content ?? []).find((e) => e.id === id);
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
          <CountdownTimer startDate={eventStartDate} />
          <ThemeSwitcher className="size-8 rounded-[5px]" />
          <UserMenu
            email={userEmail}
            name={owner}
            onLogout={logout}
            links={[
              { label: "Collaborators", href: "/collaborators", icon: "Users" },
              {
                label: "Roles & Permissions",
                href: "/settings/roles",
                icon: "Shield",
              },
              {
                label: "Notification preferences",
                href: "/settings/notifications",
                icon: "Notification",
              },
            ]}
          />
        </div>
      </header>
      <div className="sticky top-16 z-49 flex items-center gap-3 h-10.5 px-6 bg-paper border-b border-rule text-ink-4 text-sm overflow-hidden whitespace-nowrap">
        <div className="inline-flex items-center shrink-0">
          {LIFECYCLE_PHASES.map((phase, index) => {
            const phaseState = resolvePhaseState(
              phase.stateKey,
              eventPhaseStates,
              eventStatus,
              index,
            );
            return (
              <span key={phase.id} className="inline-flex items-center">
                {index > 0 && (
                  <span className="mx-1.5 font-light text-ink-5 select-none">
                    ›
                  </span>
                )}
                <PhaseChip
                  label={phase.label}
                  phase={phase.phase}
                  phaseState={phaseState}
                  href={
                    eventId ? (phase.href ? phase.href(eventId) : null) : null
                  }
                  eventId={eventId}
                />
              </span>
            );
          })}
        </div>
        <div className="flex-1 flex items-center justify-center gap-4 overflow-hidden">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-3">
            <span className="text-ink-5 font-sans text-xs uppercase tracking-[0.08em]">
              Code
            </span>
            <span>{eventCode}</span>
          </span>
          {designData?.event.createdByName ? (
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-3">
              <span className="text-ink-5 font-sans text-xs uppercase tracking-[0.08em]">
                Created by
              </span>
              <span>{designData.event.createdByName}</span>
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-3">
            <span className="text-ink-5 font-sans text-xs uppercase tracking-[0.08em]">
              Status
            </span>
            <span>
              {isFetching
                ? "Refreshing"
                : isError
                  ? "Unavailable"
                  : isEmpty
                    ? "No event selected"
                    : "Live"}
            </span>
          </span>
        </div>
        {designData && designData.event.dates ? (
          <div
            className={`inline-flex items-center gap-1.5 ml-auto h-7.5 px-2.5 rounded-[5px] border text-sm ${
              designData.event.isDatePast
                ? "bg-danger/8 border-danger/20 text-danger"
                : "bg-eo-card border-rule text-ink-4"
            }`}
          >
            <Icon name="Calendar" size={12} />
            <span className="text-sm">
              {designData.event.dates}
              {designData.event.isDatePast ? " · Past" : ""}
            </span>
          </div>
        ) : null}
      </div>
      <div
        className={`grid bg-paper ${
          active === "brief" && useRail
            ? "grid-cols-[391px_minmax(0,1fr)_391px]"
            : useRail
              ? "grid-cols-[minmax(0,1fr)_391px]"
              : "grid-cols-[minmax(0,1fr)]"
        }`}
      >
        {active === "brief" && useRail && designData ? (
          <PlanOpenItemsRail data={designData} />
        ) : null}
        <main className="min-w-0 overflow-hidden flex">
          {designData ? (
            <div className="flex w-full">
              <div className="flex-1 min-w-0">
                {children(designData, {
                  selectWorkstream: setSelectedWorkstreamId,
                })}
              </div>
            </div>
          ) : (
            <section className="px-10 pb-14 pt-6 w-full">
              <div className="p-4 rounded-lg bg-eo-card border border-rule">
                <h3 className="font-serif text-[16px] font-medium text-ink m-0 mb-2">
                  {isFetching
                    ? "Loading event snapshot"
                    : "No planning snapshot available"}
                </h3>
                <p className="text-ink-4 text-sm leading-[1.45] m-0 mb-3.5">
                  {isFetching
                    ? "Fetching the server planning snapshot for this event."
                    : "Open an event with a generated planning snapshot to view this workspace."}
                </p>
                <Link
                  className="inline-flex items-center justify-center gap-2 h-8 px-3 rounded-[5px] text-sm font-medium bg-ink border-ink text-paper hover:bg-ink-2 hover:border-ink-2 transition-[background,border-color,transform] duration-160"
                  href="/events"
                >
                  Open events
                </Link>
              </div>
            </section>
          )}
        </main>
        {useRail && designData ? (
          <OrchestrationRail
            active={active}
            data={designData}
            selectedWorkstreamId={selectedWorkstreamId}
          />
        ) : null}
      </div>
    </>
  );
}
