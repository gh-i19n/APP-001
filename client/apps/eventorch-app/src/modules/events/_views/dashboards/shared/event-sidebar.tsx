"use client";

import {
  Sidebar,
  SidebarRail,
  useSidebar,
} from "@eventorch/ui/components/sidebar";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { AnyIconName } from "@eventorch/ui/lib/icons/types";
import { cn } from "@eventorch/ui/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { OrgSwitcher } from "@/modules/auth/components/org-switcher";
import { SidebarEventSwitcher } from "./sidebar-event-switcher";
import {
  EVENT_LIFECYCLE_NAVIGATION,
  EVENT_SHARED_NAVIGATION,
  EVENT_WORKSPACE_NAVIGATION,
  deriveCurrentStage,
  eventStageNavigation,
  isNavigationPathActive,
  stageEntryHref,
  type EventNavigationItem,
} from "../../../lib/event-navigation";
import type { EventStageStates } from "../../../types/orchestration";
import type { EventorchSectionId } from "./design-types";

interface EventSidebarProperties {
  readonly eventId: string | undefined;
  readonly active: EventorchSectionId;
  readonly stageStates: EventStageStates;
}

// Per-item icons for the sidebar, kept local rather than in the shared
// navigation data model (which the header stepper/breadcrumb also read) so
// the sidebar can match the wireframe's icon set exactly without side effects.
const sectionIconById: Record<string, AnyIconName> = {
  brief: "FileText",
  understanding: "FileCheck",
  "big-idea": "LucideSparkles",
  "open-questions": "AlertCircle",
  approval: "CheckCircle",
};
const workspaceIconById: Record<string, AnyIconName> = {
  overview: "LayoutDashboard",
  "my-work": "ClipboardList",
};
const sharedIconById: Record<string, AnyIconName> = {
  budget: "Wallet",
  people: "People",
  documents: "Folder",
  activity: "Clock",
};

// Exact wireframe token strings, shared by every flat nav row so active and
// inactive states are byte-identical across the three nav groups.
const navRowBase =
  "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[0.84375rem] no-underline";
const navRowActive =
  "bg-[rgba(217,119,87,0.22)] font-medium text-sidebar-foreground";
const navRowInactive = "text-[rgba(240,237,229,0.78)] hover:bg-white/5";

function NavRow({
  href,
  icon,
  label,
  isActive,
  onNavigate,
  trailing,
}: {
  readonly href: string;
  readonly icon: AnyIconName;
  readonly label: string;
  readonly isActive: boolean;
  readonly onNavigate: () => void;
  readonly trailing?: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={cn(navRowBase, isActive ? navRowActive : navRowInactive)}
    >
      <Icon name={icon} size={15} className="shrink-0" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {trailing}
    </Link>
  );
}

/**
 * Event workspace sidebar: Overview/My Work pinned above the 5C lifecycle
 * groups, with shared sections below. Wires domain navigation data to the
 * @eventorch/ui sidebar primitives.
 */
export function EventSidebar({
  eventId,
  active,
  stageStates,
}: EventSidebarProperties) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();

  const handleNavigate = () => {
    if (isMobile) setOpenMobile(false);
  };

  const isItemActive = (item: EventNavigationItem) =>
    item.id === active ||
    (eventId !== undefined &&
      isNavigationPathActive(pathname, item.href(eventId)));

  // The stage whose sub-pages actually expand in the sidebar: whichever
  // lifecycle stage the user is currently viewing (`active` matches a
  // stage id for every Concept/Coordination/etc. sub-page), falling back
  // to the event's derived current stage when viewing a non-lifecycle
  // page (Overview, My Work, Budget, ...). The other four stages collapse
  // to a quiet text trail — full 5-stage progress lives in the header
  // stepper now, so the sidebar doesn't need to duplicate it.
  const viewedStage =
    EVENT_LIFECYCLE_NAVIGATION.find((stage) => stage.id === active) ??
    eventStageNavigation(deriveCurrentStage(stageStates));
  const otherStages = EVENT_LIFECYCLE_NAVIGATION.filter(
    (stage) => stage.id !== viewedStage.id,
  );

  return (
    <Sidebar collapsible="offcanvas">
      <nav className="flex h-full flex-col p-8 font-sans">
        {/* Brand — padding 6px 8px 12px, gap 9px */}
        <Link
          href="/events"
          onClick={handleNavigate}
          className="flex items-center gap-[9px] px-2 pb-3 pt-1.5 no-underline"
        >
          <span className="grid size-[1.625rem] shrink-0 place-items-center rounded-[7px] bg-paper font-serif text-[15px] italic text-ink shadow-xs">
            e
          </span>
          <span className="font-serif text-[16px] font-medium italic text-paper">
            Event
            <span className="not-italic font-normal text-primary">orch</span>
          </span>
        </Link>

        {/* Org switcher — margin-bottom 6px */}
        <div className="mb-1.5">
          <OrgSwitcher variant="sidebar" />
        </div>
        {/* Event switcher — margin-bottom 12px */}
        <div className="mb-3">
          <SidebarEventSwitcher />
        </div>

        {/* Workspace nav (Overview / My Work) — gap 1px, border-bottom, pb/mb 12px */}
        <div className="mb-3 flex flex-col gap-px border-b border-[rgba(240,237,229,0.12)] pb-3">
          {EVENT_WORKSPACE_NAVIGATION.map((item) => (
            <NavRow
              key={item.id}
              href={eventId ? item.href(eventId) : "/events"}
              icon={workspaceIconById[item.id] ?? item.icon}
              label={item.label}
              isActive={isItemActive(item)}
              onNavigate={handleNavigate}
            />
          ))}
        </div>

        {/* Current stage — border-bottom, pb/mb 12px */}
        <div className="mb-3 border-b border-[rgba(240,237,229,0.12)] pb-3">
          <div className="mb-[7px] flex items-center gap-2 px-2.5">
            <span
              aria-hidden
              className="size-2 shrink-0 rounded-full bg-primary"
            />
            <span className="text-[0.78125rem] font-semibold text-paper">
              Working on: {viewedStage.label}
            </span>
            <span className="ml-auto text-[10px] text-[rgba(240,237,229,0.5)]">
              {viewedStage.stageNumber} of {EVENT_LIFECYCLE_NAVIGATION.length}
            </span>
          </div>

          {viewedStage.sections.length > 0 ? (
            <div className="flex flex-col gap-px pl-2">
              {viewedStage.sections.map((section) => {
                const href = eventId ? section.href(eventId) : "/events";
                const sectionIsActive =
                  eventId !== undefined &&
                  isNavigationPathActive(pathname, href);
                const sectionIcon = sectionIconById[section.id];
                return (
                  <Link
                    key={section.id}
                    href={href}
                    onClick={handleNavigate}
                    className={cn(
                      "flex items-center gap-[9px] rounded-md px-2.5 py-1.5 text-[0.78125rem] no-underline",
                      sectionIsActive
                        ? "bg-[rgba(217,119,87,0.22)] font-medium text-paper"
                        : "text-[rgba(240,237,229,0.72)] hover:bg-white/5",
                    )}
                  >
                    {sectionIcon ? (
                      <Icon name={sectionIcon} size={13} className="shrink-0" />
                    ) : null}
                    <span>{section.label}</span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="px-2.5 text-[0.78125rem] text-[rgba(240,237,229,0.5)]">
              {viewedStage.label} views arrive in a later wave.
            </p>
          )}

          {/* Other-stage trail — margin-top 9px, gap 4px, 10.5px */}
          <div className="mt-[9px] flex flex-wrap items-center gap-1 px-2.5 text-[0.65625rem] text-[rgba(240,237,229,0.45)]">
            {otherStages.map((stage, index) => {
              const href = eventId ? stageEntryHref(stage.id, eventId) : null;
              return (
                <span className="flex items-center gap-1" key={stage.id}>
                  {index > 0 ? (
                    <span aria-hidden className="text-[rgba(240,237,229,0.25)]">
                      ·
                    </span>
                  ) : null}
                  {href ? (
                    <Link
                      href={href}
                      onClick={handleNavigate}
                      className="no-underline hover:text-paper"
                    >
                      {stage.label}
                    </Link>
                  ) : (
                    <span>{stage.label}</span>
                  )}
                </span>
              );
            })}
          </div>
        </div>

        {/* Always available — pushed to bottom, gap 1px */}
        <div className="mt-auto flex flex-col gap-px pt-3">
          <p className="mb-[5px] px-2.5 text-[10px] text-[rgba(240,237,229,0.5)]">
            Always available
          </p>
          {EVENT_SHARED_NAVIGATION.map((item) => (
            <NavRow
              key={item.id}
              href={eventId ? item.href(eventId) : "/events"}
              icon={sharedIconById[item.id] ?? item.icon}
              label={item.label}
              isActive={isItemActive(item)}
              onNavigate={handleNavigate}
            />
          ))}
        </div>
      </nav>
      <SidebarRail />
    </Sidebar>
  );
}
