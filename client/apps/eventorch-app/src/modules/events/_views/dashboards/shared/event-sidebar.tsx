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
  commercial: "Wallet",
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

// Every navigation destination uses the same quiet row grammar. A left rule,
// not a filled lozenge, marks the current location so the hierarchy remains
// legible without making every selected item look like a button.
const navRowBase =
  "flex items-center gap-3 border-l-2 px-3 py-2 text-sm no-underline transition-colors";
const navRowActive =
  "border-primary font-semibold text-sidebar-foreground";
const navRowInactive =
  "border-transparent text-sidebar-foreground/70 hover:border-sidebar-foreground/30 hover:text-sidebar-foreground";

/** Renders one destination with the shared sidebar hierarchy and active rule. */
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

  /** Closes the off-canvas navigation after a mobile destination is chosen. */
  const handleNavigate = () => {
    if (isMobile) setOpenMobile(false);
  };

  /** Matches both top-level destinations and their canonical route prefixes. */
  const isItemActive = (item: EventNavigationItem) =>
    item.id === active ||
    (eventId !== undefined &&
      isNavigationPathActive(pathname, item.href(eventId)));

  // The stage whose sub-pages actually expand in the sidebar: whichever
  // lifecycle stage the user is currently viewing (`active` matches a
  // stage id for every Concept/Coordination/etc. sub-page), falling back
  // to the event's derived current stage when viewing a non-lifecycle
  // page (Overview, My Work, Budget, ...). The other four stages collapse
  // completely because full 5-stage progress already lives in the header.
  const viewedStage =
    EVENT_LIFECYCLE_NAVIGATION.find((stage) => stage.id === active) ??
    eventStageNavigation(deriveCurrentStage(stageStates));

  return (
    <Sidebar collapsible="offcanvas">
      <nav className="flex h-full flex-col p-8 font-sans">
        {/* The wordmark stays compact so navigation, not branding, owns space. */}
        <Link
          href="/events"
          onClick={handleNavigate}
          className="flex items-center gap-2 px-3 pb-4 pt-1 no-underline"
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-paper font-serif text-sm italic text-ink shadow-xs">
            e
          </span>
          <span className="font-serif text-base font-medium italic text-paper">
            Event
            <span className="not-italic font-normal text-primary">orch</span>
          </span>
        </Link>

        <div className="mb-2">
          <OrgSwitcher variant="sidebar" />
        </div>
        <div className="mb-5">
          <SidebarEventSwitcher />
        </div>

        <div className="mb-5 border-b border-sidebar-foreground/15 pb-5">
          <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-widest text-sidebar-foreground/45">
            Workspace
          </p>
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

        <div className="border-b border-sidebar-foreground/15 pb-5">
          <div className="mb-2 flex items-end justify-between px-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-sidebar-foreground/45">
                Current stage
              </p>
              <p className="mt-1 text-sm font-semibold text-paper">
                {viewedStage.label}
              </p>
            </div>
            <p className="text-xs text-sidebar-foreground/45">
              Stage {viewedStage.stageNumber} of{" "}
              {EVENT_LIFECYCLE_NAVIGATION.length}
            </p>
          </div>

          {viewedStage.sections.length > 0 ? (
            <div>
              {viewedStage.sections.map((section) => {
                const href = eventId ? section.href(eventId) : "/events";
                const sectionIsActive =
                  eventId !== undefined &&
                  isNavigationPathActive(pathname, href, section.exact);
                const sectionIcon = sectionIconById[section.id];
                return (
                  <Link
                    key={section.id}
                    href={href}
                    onClick={handleNavigate}
                    className={cn(
                      navRowBase,
                      sectionIsActive ? navRowActive : navRowInactive,
                    )}
                  >
                    {sectionIcon ? (
                      <Icon name={sectionIcon} size={14} className="shrink-0" />
                    ) : null}
                    <span>{section.label}</span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="px-3 text-sm text-sidebar-foreground/50">
              {viewedStage.label} views arrive in a later wave.
            </p>
          )}
        </div>

        <div className="mt-auto pt-5">
          <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-widest text-sidebar-foreground/45">
            Event records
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
