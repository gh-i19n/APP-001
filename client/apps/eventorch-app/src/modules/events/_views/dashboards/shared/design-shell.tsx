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
import type { EventorchData, EventorchSectionId } from "./design-types";

const sections: ReadonlyArray<{
  readonly id: EventorchSectionId;
  readonly num: string;
  readonly label: string;
}> = [
  { id: "plan", num: "01", label: "Plan" },
  { id: "services", num: "02", label: "Services" },
  { id: "programme", num: "03", label: "Programme" },
  { id: "deps", num: "04", label: "Dependencies" },
  { id: "risks", num: "05", label: "Risks" },
];

function sectionHref(id: EventorchSectionId, eventId?: string) {
  if (id === "brief") return "/";
  if (!eventId) {
    if (id === "services") return "/events/services";
    if (id === "programme") return "/events/coordination";
    if (id === "deps") return "/events/dependencies";
    if (id === "risks") return "/events/execution";
    return "/events";
  }

  if (id === "services") return `/events/${eventId}/planning/services`;
  if (id === "programme") return `/events/${eventId}/coordination`;
  if (id === "deps") return `/events/${eventId}/dependencies`;
  if (id === "risks") return `/events/${eventId}/execution`;
  return `/events/${eventId}/planning`;
}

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
        <div className="text-[11px] uppercase tracking-[0.14em] font-semibold">
          {month}
        </div>
        <div className="font-serif text-[36px] font-medium leading-none mt-1">
          {day}
        </div>
      </div>
      <div className="py-2 text-center">
        <div className="text-[11px] text-ink-4 font-medium">{dayName}</div>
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
    isEmpty,
    isError,
    isFetching,
  } = useEventorchDesignData();
  const { data: session } = useSession();
  const logout = useLogout();
  const { data: eventList } = useEventList({ size: 50 });
  const activeSection =
    sections.find((section) => section.id === active) ?? sections[0];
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
          {sections.map((section) => (
            <Link
              className={
                section.id === active
                  ? "inline-flex items-center gap-2 h-full px-4 text-[12.5px] font-medium text-ink border-b-2 border-accent bg-transparent"
                  : "inline-flex items-center gap-2 h-full px-4 text-[12.5px] font-medium text-ink-4 border-b-2 border-transparent bg-transparent hover:text-ink"
              }
              href={sectionHref(section.id, eventId)}
              key={section.id}
            >
              <span className="font-mono text-[10px] tracking-wider text-ink-5">
                {section.num}
              </span>
              <span>{section.label}</span>
              <span className="w-1.25 h-1.25 rounded-full bg-accent opacity-0" />
            </Link>
          ))}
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
                router.push(getEventLifecyclePath(ev.id, ev.status ?? "PLANNING"));
              }
            }}
            sublabel={eventName}
          />
          <button
            aria-label="Search"
            className="grid place-items-center w-8 h-8 rounded-[5px] bg-eo-card border border-rule text-ink-3 hover:bg-paper-2 hover:text-ink transition-[background,color] duration-160"
            type="button"
          >
            <Icon name="Search" size={14} />
          </button>
          <ThemeSwitcher className="size-8 rounded-[5px]" />
          <UserMenu email={userEmail} name={owner} onLogout={logout} />
        </div>
      </header>
      <div className="sticky top-16 z-49 flex items-center gap-3 h-10.5 px-6 bg-paper border-b border-rule text-ink-4 text-[12px] overflow-hidden whitespace-nowrap">
        <span className="inline-flex items-center gap-1.5 h-5.5 px-2 rounded-full text-[11px] font-medium whitespace-nowrap bg-accent-tint border-transparent text-accent-ink">
          <span className="w-1.5 h-1.5 rounded-full bg-current" />
          Planning Phase
        </span>
        <div className="flex items-center gap-4 min-w-0 overflow-hidden">
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-3">
            <span className="text-ink-5 font-sans text-[9.5px] uppercase tracking-[0.08em]">
              Code
            </span>
            <span>{eventCode}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-3">
            <span className="text-ink-5 font-sans text-[9.5px] uppercase tracking-[0.08em]">
              Section
            </span>
            <span>
              {activeSection.num} - {activeSection.label}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-3">
            <span className="text-ink-5 font-sans text-[9.5px] uppercase tracking-[0.08em]">
              Status
            </span>
            <span>
              {isFetching
                ? "Refreshing"
                : isError
                  ? "Snapshot unavailable"
                  : isEmpty
                    ? "No event selected"
                    : "Live snapshot"}
            </span>
          </span>
        </div>
        {designData && designData.event.dates ? (
          <div className="inline-flex items-center gap-1.5 ml-auto h-7.5 px-2.5 rounded-[5px] bg-eo-card border border-rule text-ink-4 text-[12px]">
            <Icon name="Calendar" size={12} />
            <span className="text-ink text-[12px]">
              {designData.event.dates}
            </span>
          </div>
        ) : null}
      </div>
      <div
        className={`grid bg-paper ${useRail ? "grid-cols-[minmax(0,1fr)_340px]" : "grid-cols-[minmax(0,1fr)]"}`}
      >
        <main className="min-w-0 overflow-hidden flex">
          {designData ? (
            <div className="flex w-full">
              {active === "plan" ? (
                <div className="fixed top-40.5 left-6 z-40 flex flex-col items-center w-45">
                  <MiniCalendar />
                  <div className="mt-2 w-full text-center text-[11px] text-ink-4 font-mono tabular-nums bg-eo-card border border-rule rounded-lg py-1.5">
                    {designData.event.daysToGo !== null
                      ? `${designData.event.daysToGo} days to go`
                      : (designData.event.dates?.split(" - ")[0] ??
                        "Dates pending")}
                  </div>
                </div>
              ) : null}
              <div
                className={`flex-1 min-w-0 ${active === "plan" ? "ml-51" : ""}`}
              >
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
                <p className="text-ink-4 text-[12.5px] leading-[1.45] m-0 mb-3.5">
                  {isFetching
                    ? "Fetching the server planning snapshot for this event."
                    : "Open an event with a generated planning snapshot to view this workspace."}
                </p>
                <Link
                  className="inline-flex items-center justify-center gap-2 h-8 px-3 rounded-[5px] text-[12.5px] font-medium bg-ink border-ink text-paper hover:bg-ink-2 hover:border-ink-2 transition-[background,border-color,transform] duration-160"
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
