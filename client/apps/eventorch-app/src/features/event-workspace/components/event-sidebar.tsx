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
import {
  WorkspaceSidebar,
  useWorkspaceSidebarState,
  type WorkspaceSidebarGroup,
} from "@eventorch/ui/components/workspace-sidebar";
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

/**
 * Event workspace sidebar: Event home/My Work pinned above the 5C lifecycle
 * groups, with shared sections below. Feature rules become data for the shared
 * workspace navigation composition.
 */
export function EventSidebar({
  eventId,
  active,
  stageStates,
  openQuestionCount,
  canViewControlCentre = false,
}: EventSidebarProperties) {
  const pathname = usePathname();
  const sidebarState = useWorkspaceSidebarState();
  const isSettings = active === "settings";
  const risksQuery = useEventRisks(eventId);
  const currentRisks = currentRiskCount(risksQuery.data ?? []);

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

  const groups: WorkspaceSidebarGroup[] = isSettings
    ? settingsNavigation.map((section) => ({
        id: section.group,
        label: section.group,
        items: section.items.map((item) => ({
          id: item.href,
          href: item.href,
          icon: item.icon,
          label: item.label,
          isActive: pathname === item.href,
        })),
      }))
    : [
        {
          id: "workspace",
          label: "Workspace",
          items: EVENT_WORKSPACE_NAVIGATION.map((item) => ({
            id: item.id,
            href: eventId ? item.href(eventId) : "/events",
            icon: workspaceIconById[item.id] ?? item.icon,
            label: item.label,
            isActive: isItemActive(item),
          })),
        },
        {
          id: "lifecycle",
          heading: viewedStage.label,
          trailingLabel: `${viewedStage.stageNumber} of ${EVENT_LIFECYCLE_NAVIGATION.length}`,
          items: viewedStage.sections
            .filter(
              (section) => section.id !== "centre" || canViewControlCentre,
            )
            .map((section) => {
              const href = eventId ? section.href(eventId) : "/events";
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
              return {
                id: section.id,
                href,
                icon: sectionIconById[section.id] ?? viewedStage.icon,
                label: section.label,
                isActive:
                  eventId !== undefined &&
                  isNavigationPathActive(pathname, href, section.exact),
                badge,
                badgeDescription:
                  section.id === "risks"
                    ? `${currentRisks} current risks`
                    : `${openQuestionCount ?? 0} brief contradictions`,
                badgeTone:
                  section.id === "risks" ? ("neutral" as const) : ("danger" as const),
              };
            }),
          emptyMessage:
            viewedStage.sections.length === 0
              ? `${viewedStage.label} views arrive in a later wave.`
              : undefined,
        },
        {
          id: "records",
          label: "Records",
          items: EVENT_SHARED_NAVIGATION.map((item) => ({
            id: item.id,
            href: eventId ? item.href(eventId) : "/events",
            icon: sharedIconById[item.id] ?? item.icon,
            label: item.label,
            isActive: isItemActive(item),
          })),
        },
      ];

  return (
    <WorkspaceSidebar
      brand={
        <Link
          href="/events"
          onClick={() => {
            if (sidebarState.isMobile)
              sidebarState.closeMobileNavigation();
          }}
          aria-label="Eventorch events"
          className="group flex min-w-0 items-center gap-2 overflow-hidden rounded-md px-1.5 py-1.5 text-sidebar-foreground transition-colors hover:bg-sidebar-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-1"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sidebar-accent text-[10px] font-semibold text-sidebar-accent-foreground">
            e
          </span>
          <span className="truncate text-sm font-medium tracking-tight group-data-[collapsible=icon]:hidden">
            Event<span className="font-normal text-sidebar-foreground/60">orch</span>
          </span>
        </Link>
      }
      contextSwitcher={
        <>
          <div className="w-full group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
            <OrgSwitcher variant="sidebar" />
          </div>
          <div className="w-full group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
            <SidebarEventSwitcher />
          </div>
        </>
      }
      groups={groups}
      footer={<NoticeDock />}
    />
  );
}
