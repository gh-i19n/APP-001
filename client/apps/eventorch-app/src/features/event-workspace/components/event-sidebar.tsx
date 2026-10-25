"use client";

import { OrgSwitcher } from "@/features/authentication/components/org-switcher";
import { NoticeDock } from "@/features/event-workspace/components/notice-dock";
import { SidebarEventSwitcher } from "@/features/event-workspace/components/sidebar-event-switcher";
import { useEventRisks } from "@/features/event-workspace/hooks/use-planner-event";
import type { EventorchSectionId } from "@/features/event-workspace/types/design-types";
import {
  EVENT_LIFECYCLE_NAVIGATION,
  EVENT_SHARED_NAVIGATION,
  EVENT_WORKSPACE_NAVIGATION,
  deriveCurrentStage,
  eventStageNavigation,
  isNavigationPathActive,
  type EventNavigationItem,
  type EventStageSlug,
} from "@/features/event-workspace/utilities/event-navigation";
import { currentRiskCount } from "@/features/risk-management/utilities/risk-presentation";
import type { EventStageStates } from "@eventorch/api/contracts/orchestration";
import type { AnyIconName } from "@eventorch/icons";
import { Icon } from "@eventorch/icons";
import { cn } from "@eventorch/ui/lib/utils";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@eventorch/ui/primitives/sidebar";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

interface EventSidebarProperties {
  readonly eventId: string | undefined;
  readonly active: EventorchSectionId;
  readonly stageStates: EventStageStates;
  readonly openQuestionCount?: number;
  readonly canViewControlCentre?: boolean;
}

// Per-item icons for the sidebar, kept local rather than in the shared
// navigation data model (which the header stepper/breadcrumb also read) so
// the sidebar can match the wireframe's icon set exactly without side effects.
const sectionIconById: Record<string, AnyIconName> = {
  overview: "TaskSquare",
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
  messages: "Sms",
};

/**
 * Keeps the planner's last explicitly visited lifecycle stage across route
 * remounts. Event overview and record pages are intentionally stage-neutral,
 * so they must not discard this navigation context.
 */
const lastViewedStageByEvent = new Map<string, EventStageSlug>();
const settingsNavigation = [
  {
    group: "Workspace",
    items: [
      {
        label: "Collaborators",
        href: "/settings/collaborators",
        icon: "Users" as const,
      },
    ],
  },
  {
    group: "Account",
    items: [
      {
        label: "Profile",
        href: "/settings/profile",
        icon: "Profile" as const,
      },
      {
        label: "Notifications",
        href: "/settings/notifications",
        icon: "Notification" as const,
      },
    ],
  },
  {
    group: "Organization",
    items: [
      {
        label: "Roles & Permissions",
        href: "/settings/roles",
        icon: "Shield" as const,
      },
    ],
  },
] as const;

const hiddenWhenCollapsed = "group-data-[collapsible=icon]:hidden";
const iconOnlyClass =
  "group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:p-2!";

/** Renders one destination with the shared sidebar menu behavior. */
function NavItem({
  href,
  icon,
  label,
  isActive,
  onNavigate,
  badge,
  badgeDescription,
  badgeTone = "danger",
}: {
  readonly href: string;
  readonly icon: AnyIconName;
  readonly label: string;
  readonly isActive: boolean;
  readonly onNavigate: () => void;
  readonly badge?: number;
  readonly badgeDescription?: string;
  readonly badgeTone?: "danger" | "neutral";
}) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={isActive}
        tooltip={label}
        className={cn(
          "text-sm",
          iconOnlyClass,
          isActive && "bg-sidebar-accent text-sidebar-accent-foreground",
        )}
      >
        <Link
          href={href}
          onClick={onNavigate}
          aria-label={
            badge !== undefined && badgeDescription
              ? `${label}, ${badgeDescription}`
              : label
          }
          aria-current={isActive ? "page" : undefined}
          className="group w-full"
        >
          <Icon
            name={icon}
            size={15}
            className={cn(
              "shrink-0",
              isActive ? "text-sidebar-primary" : "text-sidebar-foreground/60",
            )}
          />
          <span className={cn("truncate", hiddenWhenCollapsed)}>{label}</span>
        </Link>
      </SidebarMenuButton>
      {badge !== undefined ? (
        <SidebarMenuBadge
          aria-hidden="true"
          className={cn(
            "right-2 min-w-5 rounded-full border px-1.5 text-xs font-light",
            badgeTone === "danger"
              ? "border-danger bg-danger text-danger-foreground peer-data-[active=true]/menu-button:text-danger-foreground!"
              : "border-sidebar-border bg-sidebar text-sidebar-foreground",
          )}
        >
          {badge > 99 ? "99+" : badge}
        </SidebarMenuBadge>
      ) : null}
    </SidebarMenuItem>
  );
}

function SettingsSidebarNavigation({
  pathname,
  onNavigate,
}: {
  readonly pathname: string;
  readonly onNavigate: () => void;
}) {
  return settingsNavigation.map((section) => (
    <SidebarGroup
      className="mt-3 p-0 group-data-[collapsible=icon]:mt-2"
      key={section.group}
    >
      <SidebarGroupLabel className="mb-1 px-2 text-xs font-medium text-sidebar-foreground/55">
        <span className={hiddenWhenCollapsed}>{section.group}</span>
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu className="group-data-[collapsible=icon]:items-center">
          {section.items.map((item) => (
            <NavItem
              key={item.href}
              href={item.href}
              icon={item.icon}
              label={item.label}
              isActive={pathname === item.href}
              onNavigate={onNavigate}
            />
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  ));
}

/**
 * Event workspace sidebar: Event home/My Work pinned above the 5C lifecycle
 * groups, with shared sections below. Wires domain navigation data to the
 * @eventorch/ui sidebar primitives.
 */
export function EventSidebar({
  eventId,
  active,
  stageStates,
  openQuestionCount,
  canViewControlCentre = false,
}: EventSidebarProperties) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const isSettings = active === "settings";
  const risksQuery = useEventRisks(eventId);
  const currentRisks = currentRiskCount(risksQuery.data ?? []);

  /** Closes the off-canvas navigation after a mobile destination is chosen. */
  const handleNavigate = () => {
    if (isMobile) setOpenMobile(false);
  };

  /** Matches both top-level destinations and their canonical route prefixes. */
  const isItemActive = (item: EventNavigationItem) =>
    item.id === active ||
    (eventId !== undefined &&
      isNavigationPathActive(pathname, item.href(eventId)));

  // Keep the stage a planner deliberately entered as their navigation context.
  // General workspace pages must not reset that context back to the event's
  // current lifecycle stage. A new event starts from its current stage.
  const lifecycleCurrentStage = deriveCurrentStage(stageStates);
  const activeStage = EVENT_LIFECYCLE_NAVIGATION.find(
    (stage) => stage.id === active,
  );
  const eventContextKey = eventId ?? "";
  const [navigationContext, setNavigationContext] = useState<{
    readonly eventKey: string;
    readonly stage: EventStageSlug;
  }>(() => ({
    eventKey: eventContextKey,
    stage:
      lastViewedStageByEvent.get(eventContextKey) ??
      activeStage?.id ??
      lifecycleCurrentStage,
  }));

  useEffect(() => {
    if (activeStage) {
      lastViewedStageByEvent.set(eventContextKey, activeStage.id);
      setNavigationContext({
        eventKey: eventContextKey,
        stage: activeStage.id,
      });
      return;
    }
    if (navigationContext.eventKey !== eventContextKey) {
      setNavigationContext({
        eventKey: eventContextKey,
        stage:
          lastViewedStageByEvent.get(eventContextKey) ?? lifecycleCurrentStage,
      });
    }
  }, [
    activeStage,
    eventContextKey,
    lifecycleCurrentStage,
    navigationContext.eventKey,
  ]);

  const viewedStage = eventStageNavigation(
    activeStage?.id ??
      lastViewedStageByEvent.get(eventContextKey) ??
      (navigationContext.eventKey === eventContextKey
        ? navigationContext.stage
        : lifecycleCurrentStage),
  );

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarContent className="gap-1 bg-sidebar p-3 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:p-2">
        <div className="flex h-10 w-full items-center px-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <Link
            href="/events"
            onClick={handleNavigate}
            aria-label="Eventorch events"
            className="group flex min-w-0 items-center gap-2 overflow-hidden rounded-md px-1.5 py-1.5 text-sidebar-foreground transition-colors hover:bg-sidebar-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-1"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sidebar-accent text-[10px] font-semibold text-sidebar-accent-foreground">
              e
            </span>
            <span
              className={cn(
                "truncate text-sm font-medium tracking-tight",
                hiddenWhenCollapsed,
              )}
            >
              Event
              <span className="font-normal text-sidebar-foreground/60">
                orch
              </span>
            </span>
          </Link>
        </div>

        <div className="w-full group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
          <OrgSwitcher variant="sidebar" />
        </div>
        <div className="w-full group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
          <SidebarEventSwitcher />
        </div>
        {isSettings ? (
          <SettingsSidebarNavigation
            pathname={pathname}
            onNavigate={handleNavigate}
          />
        ) : (
          <>
            <SidebarGroup className="mt-3 p-0 group-data-[collapsible=icon]:mt-2">
              <SidebarGroupLabel className="mb-1 px-2 text-xs font-medium text-sidebar-foreground/55">
                <span className={hiddenWhenCollapsed}>Workspace</span>
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="group-data-[collapsible=icon]:items-center">
                  {EVENT_WORKSPACE_NAVIGATION.map((item) => (
                    <NavItem
                      key={item.id}
                      href={eventId ? item.href(eventId) : "/events"}
                      icon={workspaceIconById[item.id] ?? item.icon}
                      label={item.label}
                      isActive={isItemActive(item)}
                      onNavigate={handleNavigate}
                    />
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <div className="mt-3 flex h-8 items-center justify-between px-2 group-data-[collapsible=icon]:hidden">
              <p className="text-sm font-medium text-sidebar-foreground">
                {viewedStage.label}
              </p>
              <p className="text-xs tabular-nums text-sidebar-foreground/45">
                {viewedStage.stageNumber} of {EVENT_LIFECYCLE_NAVIGATION.length}
              </p>
            </div>

            {viewedStage.sections.length > 0 ? (
              <SidebarMenu className="mt-0.5 group-data-[collapsible=icon]:items-center">
                {viewedStage.sections
                  .filter(
                    (section) =>
                      section.id !== "centre" || canViewControlCentre,
                  )
                  .map((section) => {
                    const href = eventId ? section.href(eventId) : "/events";
                    const sectionIsActive =
                      eventId !== undefined &&
                      isNavigationPathActive(pathname, href, section.exact);
                    const sectionIcon = sectionIconById[section.id];
                    const badge =
                      section.id === "risks"
                        ? currentRisks > 0
                          ? currentRisks
                          : undefined
                        : section.id === "open-questions" &&
                            openQuestionCount !== undefined &&
                            openQuestionCount > 0
                          ? openQuestionCount
                          : undefined;
                    return (
                      <NavItem
                        key={section.id}
                        href={href}
                        icon={sectionIcon ?? viewedStage.icon}
                        label={section.label}
                        isActive={sectionIsActive}
                        onNavigate={handleNavigate}
                        badge={badge}
                        badgeDescription={
                          section.id === "risks"
                            ? `${currentRisks} current risks`
                            : `${openQuestionCount ?? 0} brief contradictions`
                        }
                        badgeTone={
                          section.id === "risks" ? "neutral" : "danger"
                        }
                      />
                    );
                  })}
              </SidebarMenu>
            ) : (
              <p className="mt-2 px-2 text-sm text-sidebar-foreground/50 group-data-[collapsible=icon]:hidden">
                {viewedStage.label} views arrive in a later wave.
              </p>
            )}

            <SidebarGroup className="mt-3 p-0 group-data-[collapsible=icon]:mt-2">
              <SidebarGroupLabel className="mb-1 px-2 text-xs font-medium text-sidebar-foreground/55">
                <span className={hiddenWhenCollapsed}>Records</span>
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="group-data-[collapsible=icon]:items-center">
                  {EVENT_SHARED_NAVIGATION.map((item) => (
                    <NavItem
                      key={item.id}
                      href={eventId ? item.href(eventId) : "/events"}
                      icon={sharedIconById[item.id] ?? item.icon}
                      label={item.label}
                      isActive={isItemActive(item)}
                      onNavigate={handleNavigate}
                    />
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}
      </SidebarContent>
      <SidebarFooter className="p-3 pt-0 group-data-[collapsible=icon]:hidden">
        <NoticeDock />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
