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
  stageStatusFor,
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
  overview: "Element3",
  brief: "DocumentText",
  understanding: "TaskSquare",
  "big-idea": "MagicStar",
  "open-questions": "Warning2",
  commercial: "Wallet",
  approval: "TickCircle",
  "master-plan": "Element3",
  timeline: "Clock",
  services: "Briefcase",
  vendors: "People",
  readiness: "TickCircle",
  centre: "Element3",
  risks: "Danger",
  approvals: "TickCircle",
  "run-of-show": "Play",
  checklist: "TaskSquare",
  reconciliation: "Wallet",
};
const workspaceIconById: Record<string, AnyIconName> = {
  overview: "Element3",
  "my-work": "ClipboardText",
};
const sharedIconById: Record<string, AnyIconName> = {
  budget: "Wallet",
  people: "People",
  documents: "Folder",
  activity: "Clock",
};

// Every destination uses the same quiet row grammar. A soft spatial state
// marks the current location without adding another rule to the shell.
const navRowBase =
  "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm no-underline transition-colors";
const navRowActive =
  "bg-sidebar-accent font-medium text-sidebar-accent-foreground";
const navRowInactive =
  "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground";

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
      aria-current={isActive ? "page" : undefined}
      className={cn(navRowBase, isActive ? navRowActive : navRowInactive)}
    >
      <Icon
        name={icon}
        size={15}
        className={cn(
          "shrink-0",
          isActive ? "text-sidebar-primary" : "text-sidebar-foreground/45",
        )}
      />
      <span className={cn("min-w-0 flex-1 truncate")}>{label}</span>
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
  // page (Overview, My Work, Budget, ...). The other four stages stay inside
  // the compact lifecycle switcher instead of permanently filling the rail.
  const lifecycleCurrentStage = deriveCurrentStage(stageStates);
  const lifecycleCurrentNavigation = eventStageNavigation(
    lifecycleCurrentStage,
  );
  const viewedStage =
    EVENT_LIFECYCLE_NAVIGATION.find((stage) => stage.id === active) ??
    eventStageNavigation(lifecycleCurrentStage);

  return (
    <Sidebar
      variant="sidebar"
      collapsible="offcanvas"
      className={cn("border-r border-sidebar-border")}
    >
      <nav
        aria-label="Event workspace"
        className={cn("flex h-full flex-col overflow-y-auto p-3 font-sans")}
      >
        {/* The wordmark stays compact so navigation, not branding, owns space. */}
        <Link
          href="/events"
          onClick={handleNavigate}
          className={cn("flex h-12 items-center gap-2 px-2 no-underline")}
        >
          <span
            className={cn(
              "grid size-7 shrink-0 place-items-center rounded-md bg-primary text-sm font-semibold text-primary-foreground",
            )}
          >
            e
          </span>
          <span
            className={cn(
              "text-base font-semibold tracking-tight text-sidebar-foreground",
            )}
          >
            Event
            <span className={cn("font-normal text-sidebar-foreground/65")}>
              orch
            </span>
          </span>
        </Link>

        <div className={cn("mt-1")}>
          <OrgSwitcher variant="sidebar" />
        </div>
        <div className={cn("mt-1")}>
          <SidebarEventSwitcher />
        </div>

        <div className={cn("mt-5")}>
          <p
            className={cn(
              "mb-1 px-2.5 text-xs font-semibold text-sidebar-foreground/40",
            )}
          >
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

        <div className={cn("mt-5")}>
          <div className={cn("mb-2 rounded-xl bg-sidebar-foreground/6 p-2.5")}>
            <div className={cn("flex items-center justify-between gap-3")}>
              <p
                className={cn("text-sm font-semibold text-sidebar-foreground")}
              >
                {viewedStage.label}
              </p>
              <p
                className={cn("text-xs font-medium text-sidebar-foreground/45")}
              >
                {viewedStage.stageNumber}/{EVENT_LIFECYCLE_NAVIGATION.length}
              </p>
            </div>
            <div
              aria-label={`Viewing ${viewedStage.label}; event currently at ${lifecycleCurrentNavigation.label}, stage ${lifecycleCurrentNavigation.stageNumber} of ${EVENT_LIFECYCLE_NAVIGATION.length}`}
              className={cn("mt-2 grid grid-cols-5 gap-1")}
              role="img"
            >
              {EVENT_LIFECYCLE_NAVIGATION.map((stage) => {
                const status = stageStatusFor(stageStates, stage.id);
                return (
                  <span
                    aria-hidden
                    className={cn(
                      "h-1 rounded-full bg-sidebar-foreground/15",
                      status === "COMPLETE" && "bg-success",
                      status === "READY_FOR_GATE" && "bg-primary",
                      (stage.id === lifecycleCurrentStage ||
                        status === "IN_PROGRESS") &&
                        "bg-sidebar-primary",
                    )}
                    key={stage.id}
                  />
                );
              })}
            </div>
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
                    aria-current={sectionIsActive ? "page" : undefined}
                    className={cn(
                      navRowBase,
                      sectionIsActive ? navRowActive : navRowInactive,
                    )}
                  >
                    {sectionIcon ? (
                      <Icon
                        name={sectionIcon}
                        size={14}
                        className={cn(
                          "shrink-0",
                          sectionIsActive
                            ? "text-sidebar-primary"
                            : "text-sidebar-foreground/40",
                        )}
                      />
                    ) : null}
                    <span>{section.label}</span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className={cn("px-2.5 text-sm text-sidebar-foreground/50")}>
              {viewedStage.label} views arrive in a later wave.
            </p>
          )}
        </div>

        <div className={cn("mt-5 pb-3")}>
          <p
            className={cn(
              "mb-1 px-2.5 text-xs font-semibold text-sidebar-foreground/40",
            )}
          >
            Records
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
