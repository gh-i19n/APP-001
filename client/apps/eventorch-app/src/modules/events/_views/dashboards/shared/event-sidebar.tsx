"use client";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@eventorch/ui/components/collapsible";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from "@eventorch/ui/components/sidebar";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  EVENT_LIFECYCLE_NAVIGATION,
  EVENT_SHARED_NAVIGATION,
  EVENT_WORKSPACE_NAVIGATION,
  isNavigationPathActive,
  stageStatusFor,
  type EventNavigationItem,
  type EventStageNavigationItem,
} from "../../../lib/event-navigation";
import type {
  EventStageStates,
  StageStatus,
} from "../../../types/orchestration";
import type { EventorchSectionId } from "./design-types";

interface EventSidebarProperties {
  readonly eventId: string | undefined;
  readonly active: EventorchSectionId;
  readonly stageStates: EventStageStates;
}

const stageMarkerClassByStatus: Record<StageStatus, string> = {
  COMPLETE: "border-ink bg-ink text-paper",
  IN_PROGRESS: "border-accent bg-accent text-paper",
  READY_FOR_GATE: "border-accent bg-accent-tint text-accent",
  NOT_STARTED: "border-rule bg-eo-card text-ink-5",
};

function StageMarker({
  stage,
  status,
}: {
  readonly stage: EventStageNavigationItem;
  readonly status: StageStatus;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-5 shrink-0 place-items-center rounded-full border text-xs font-semibold",
        stageMarkerClassByStatus[status],
      )}
    >
      {status === "COMPLETE" ? (
        <Icon name="Check" size={10} />
      ) : (
        stage.stageNumber
      )}
    </span>
  );
}

function NavItemButton({
  item,
  eventId,
  isActive,
  onNavigate,
}: {
  readonly item: EventNavigationItem;
  readonly eventId: string | undefined;
  readonly isActive: boolean;
  readonly onNavigate: () => void;
}) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={isActive} tooltip={item.label}>
        <Link
          href={eventId ? item.href(eventId) : "/events"}
          onClick={onNavigate}
        >
          <Icon name={item.icon} size={16} />
          <span>{item.label}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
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

  return (
    <Sidebar variant={"floating"} collapsible="offcanvas">
      <SidebarHeader>
        <Link
          className="inline-flex items-center gap-2.5 px-2 py-1.5"
          href="/events"
          onClick={handleNavigate}
        >
          <span className="grid size-7 place-items-center rounded-md bg-paper font-serif text-base italic text-ink shadow-sm">
            e
          </span>
          <span className="text-lg text-white font-medium italic tracking-tight">
            Event
            <span className="not-italic font-normal text-accent">orch</span>
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {EVENT_WORKSPACE_NAVIGATION.map((item) => (
                <NavItemButton
                  eventId={eventId}
                  isActive={isItemActive(item)}
                  item={item}
                  key={item.id}
                  onNavigate={handleNavigate}
                />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Event lifecycle</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {EVENT_LIFECYCLE_NAVIGATION.map((stage) => {
                const status = stageStatusFor(stageStates, stage.id);
                const stageIsActive = stage.id === active;

                if (stage.sections.length === 0) {
                  return (
                    <SidebarMenuItem key={stage.id}>
                      <SidebarMenuButton
                        aria-disabled
                        className="cursor-default text-ink-5 hover:bg-transparent"
                        tooltip={`${stage.label} views arrive in a later wave`}
                      >
                        <StageMarker stage={stage} status={status} />
                        <span>{stage.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                }

                return (
                  <Collapsible
                    asChild
                    className="group/collapsible"
                    defaultOpen={stageIsActive}
                    key={stage.id}
                  >
                    <SidebarMenuItem>
                      <CollapsibleTrigger asChild>
                        <SidebarMenuButton
                          isActive={stageIsActive}
                          tooltip={stage.label}
                          type="button"
                        >
                          <StageMarker stage={stage} status={status} />
                          <span>{stage.label}</span>
                          <Icon
                            className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90"
                            name="ChevronRight"
                            size={14}
                          />
                        </SidebarMenuButton>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <SidebarMenuSub>
                          {stage.sections.map((section) => {
                            const href = eventId
                              ? section.href(eventId)
                              : "/events";
                            const sectionIsActive =
                              eventId !== undefined &&
                              isNavigationPathActive(pathname, href);
                            return (
                              <SidebarMenuSubItem key={section.id}>
                                <SidebarMenuSubButton
                                  asChild
                                  isActive={sectionIsActive}
                                >
                                  <Link href={href} onClick={handleNavigate}>
                                    <span>{section.label}</span>
                                  </Link>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            );
                          })}
                        </SidebarMenuSub>
                      </CollapsibleContent>
                    </SidebarMenuItem>
                  </Collapsible>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Shared</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {EVENT_SHARED_NAVIGATION.map((item) => (
                <NavItemButton
                  eventId={eventId}
                  isActive={isItemActive(item)}
                  item={item}
                  key={item.id}
                  onNavigate={handleNavigate}
                />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
