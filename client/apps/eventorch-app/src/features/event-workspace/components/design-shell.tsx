"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { PageContainer } from "@eventorch/ui/components/page-container";
import type { StageStepperItem } from "@eventorch/ui/components/stage-stepper";
import { UserMenu } from "@eventorch/ui/components/user-menu/index";
import { cn } from "@eventorch/ui/lib/utils";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@eventorch/ui/primitives/sidebar";

import { useApprovals } from "@/features/approvals/hooks/use-approvals";
import { useLogout } from "@/features/authentication/index";
import { usePlanningIssues } from "@/features/concept/hooks/use-planning";
import { countUnsettledBriefQuestions } from "@/features/concept/utilities/brief-questions";
import { ConceptSummaryPreviewFromJson } from "@/features/event-workspace/components/concept-summary-preview";
import { EventGlobalSearch } from "@/features/event-workspace/components/event-global-search";
import { EventSidebar } from "@/features/event-workspace/components/event-sidebar";
import { EventWorkspaceBreadcrumb } from "@/features/event-workspace/components/event-workspace-breadcrumb";
import { LifecycleSwitcher } from "@/features/event-workspace/components/lifecycle-switcher";
import { useEventorchDesignData } from "@/features/event-workspace/hooks/use-design-dashboard-data";
import { useEventAuthorization } from "@/features/event-workspace/hooks/use-planner-event";
import type {
  EventorchData,
  EventorchSectionId,
} from "@/features/event-workspace/types/design-types";
import {
  EVENT_LIFECYCLE_NAVIGATION,
  deriveCurrentStage,
  resolveStageStates,
  stageEntryHref,
  stageStatusFor,
  type EventBreadcrumbContext,
  type EventStageSlug,
} from "@/features/event-workspace/utilities/event-navigation";
import { canonicalizeEventPath } from "@/features/event-workspace/utilities/event-routing";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { useEventStream } from "@/infrastructure/realtime/use-event-stream";
import { useSession } from "@/infrastructure/session/index";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import type { EventStageStates } from "@eventorch/api/contracts/orchestration";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

interface DesignShellProperties {
  readonly active: EventorchSectionId;
  readonly breadcrumbContext?: EventBreadcrumbContext;
  readonly children: ReactNode | ((data: EventorchData) => ReactNode);
  readonly fillWorkspaceHeight?: boolean;
  readonly showBreadcrumb?: boolean;
}

/** Converts server stage state into the compact lifecycle switcher's view model. */
function buildStepperItems(
  stageStates: EventStageStates,
  currentStage: EventStageSlug,
  eventId: string | undefined,
  canViewControlCentre: boolean,
): StageStepperItem[] {
  return EVENT_LIFECYCLE_NAVIGATION.map((stage) => {
    const status = stageStatusFor(stageStates, stage.id);
    return {
      id: stage.id,
      number: stage.stageNumber,
      label: stage.label,
      status:
        status === "COMPLETE"
          ? "complete"
          : status === "READY_FOR_GATE"
            ? "ready"
            : stage.id === currentStage || status === "IN_PROGRESS"
              ? "current"
              : "upcoming",
      href:
        eventId && (stage.id !== "control" || canViewControlCentre)
          ? stageEntryHref(stage.id, eventId)
          : null,
    };
  });
}

/**
 * Provides the stable event workspace around every destination. Event context
 * lives in the sidebar, while the global bar owns lifecycle access,
 * notifications, and identity.
 */
export function DesignShell({
  active,
  breadcrumbContext,
  children,
  fillWorkspaceHeight = false,
  showBreadcrumb = true,
}: DesignShellProperties) {
  const router = useRouter();
  const pathname = usePathname();
  const {
    data: designData,
    eventId,
    eventStatus,
    eventStageStates,
    isError,
    isFetching,
    retry,
  } = useEventorchDesignData();
  const planningIssues = usePlanningIssues(eventId);
  const approvals = useApprovals(eventId);
  const eventAuthorization = useEventAuthorization(eventId);
  const canViewControlCentre = canEventAction(
    eventAuthorization.data
      ? {
          role: eventAuthorization.data.myEventRole,
          permissions: eventAuthorization.data.myPermissions,
          actions: eventAuthorization.data.myEventActions,
          packageActions: eventAuthorization.data.myPackageActions,
          serviceActions: eventAuthorization.data.myServiceActions,
        }
      : null,
    "VIEW_CONTROL_CENTRE",
  );
  const { data: session } = useSession();
  const logout = useLogout();
  useEventStream(eventId);
  const owner =
    session?.user?.employee?.fullName ?? designData?.event.owner ?? "Planner";
  const userEmail = session?.user?.employee?.email;
  const [frozenConceptOpen, setFrozenConceptOpen] = useState(false);
  const frozenConcept = (approvals.data ?? []).find(
    (approval) =>
      approval.subjectType === "EVENT_PLAN" && Boolean(approval.snapshotJson),
  );

  const stageStates = resolveStageStates(eventStageStates, eventStatus);
  const openQuestionCount = countUnsettledBriefQuestions(
    planningIssues.data ?? [],
  );
  const currentStage = deriveCurrentStage(stageStates);
  const stepperItems = buildStepperItems(
    stageStates,
    currentStage,
    eventId,
    canViewControlCentre,
  );
  useEffect(() => {
    const canonicalSlug = designData?.event.slug;
    if (!eventId || !canonicalSlug || eventId === canonicalSlug) return;
    router.replace(canonicalizeEventPath(pathname, eventId, canonicalSlug));
  }, [designData?.event.slug, eventId, pathname, router]);

  return (
    <SidebarProvider
      className={cn("h-svh overflow-hidden bg-background text-foreground")}
    >
      <a
        className={cn(
          "sr-only fixed left-4 top-4 z-60 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground",
          "focus:not-sr-only",
        )}
        href="#event-workspace-content"
      >
        Skip to event workspace
      </a>
      <EventSidebar
        active={active}
        eventId={eventId}
        openQuestionCount={
          planningIssues.isSuccess ? openQuestionCount : undefined
        }
        canViewControlCentre={canViewControlCentre}
        stageStates={stageStates}
      />
      <SidebarInset
        className={cn(
          "flex min-h-0 min-w-0 flex-col bg-background overflow-hidden",
        )}
      >
        <header
          className={cn(
            "sticky top-0 z-50 shrink-0 border-b border-border bg-surface/95 backdrop-blur-sm",
          )}
        >
          <div className={cn("flex h-14 items-center gap-2 px-3 sm:px-5")}>
            <SidebarTrigger
              aria-label="Toggle navigation"
              className={cn(
                "shrink-0 bg-surface-subtle text-foreground-muted hover:bg-surface-subtle hover:text-foreground",
              )}
            />

            <div className={cn("ml-2 min-w-0 flex-1 overflow-hidden")}>
              <EventGlobalSearch className="max-w-xl" />
            </div>

            <LifecycleSwitcher
              currentStageId={currentStage}
              items={stepperItems}
            />

            {frozenConcept?.snapshotJson ? (
              <ActionButton
                type="button"
                aria-label="View frozen Concept package"
                className={cn("shrink-0")}
                size="sm"
                title="View frozen Concept package"
                variant="outline"
                onClick={() => setFrozenConceptOpen(true)}
              >
                <Icon name="DocumentText" size={14} />
                <span className={cn("hidden lg:inline")}>Concept package</span>
              </ActionButton>
            ) : null}

            <div
              className={cn(
                "flex shrink-0 items-center justify-end gap-1 sm:gap-2",
              )}
            >
              <NotificationBell eventId={eventId} />
              <UserMenu
                className={cn("size-8 text-xs")}
                email={userEmail}
                name={owner}
                onLogout={logout}
                showThemeToggle
                links={[
                  {
                    label: "View profile",
                    href: "/settings/profile",
                    icon: "Profile",
                  },
                  {
                    label: "Settings",
                    href: "/settings",
                    icon: "Setting2",
                  },
                ]}
              />
            </div>
          </div>
        </header>

        <div
          className={cn(
            "hide-scrollbar flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain",
          )}
          id="event-workspace-content"
        >
          {typeof children !== "function" ? (
            <div
              className={cn(
                "flex w-full",
                fillWorkspaceHeight && "min-h-0 flex-1",
              )}
            >
              <div
                className={cn(
                  "min-w-0 flex-1",
                  fillWorkspaceHeight && "flex min-h-0 flex-col",
                )}
              >
                {showBreadcrumb ? (
                  <PageContainer className={cn("pb-0 pt-4")}>
                    <EventWorkspaceBreadcrumb
                      active={active}
                      context={breadcrumbContext}
                      eventId={eventId}
                      eventName={designData?.event.name ?? "Event"}
                    />
                  </PageContainer>
                ) : null}
                {children}
              </div>
            </div>
          ) : designData ? (
            <div
              className={cn(
                "flex w-full",
                fillWorkspaceHeight && "min-h-0 flex-1",
              )}
            >
              <div
                className={cn(
                  "min-w-0 flex-1",
                  fillWorkspaceHeight && "flex min-h-0 flex-col",
                )}
              >
                {showBreadcrumb ? (
                  <PageContainer className={cn("pb-0 pt-4")}>
                    <EventWorkspaceBreadcrumb
                      active={active}
                      context={breadcrumbContext}
                      eventId={eventId}
                      eventName={designData.event.name}
                    />
                  </PageContainer>
                ) : null}
                {children(designData)}
              </div>
            </div>
          ) : (
            <section className={cn("flex w-full flex-col py-10")}>
              {showBreadcrumb ? (
                <PageContainer className={cn("mb-6 pb-0 pt-4")}>
                  <EventWorkspaceBreadcrumb
                    active={active}
                    context={breadcrumbContext}
                    eventId={eventId}
                    eventName="Event"
                  />
                </PageContainer>
              ) : null}
              <PageContainer className={cn("pt-0")}>
                <EmptyState
                  className="min-h-96 border-0 bg-surface"
                  icon={<Icon name="Element3" size={20} />}
                  title={
                    isFetching
                      ? "Loading event snapshot"
                      : "No planning snapshot available"
                  }
                  description={
                    isFetching
                      ? "Loading the event and its latest planning details."
                      : isError
                        ? "The event workspace could not be loaded. Try again, or return to your events."
                        : "This event does not have a planning workspace yet. Return to your events to choose another."
                  }
                  actions={
                    <div className="flex flex-wrap justify-center gap-2">
                      {isError ? (
                        <ActionButton onClick={retry} size="sm" type="button">
                          Try again
                        </ActionButton>
                      ) : null}
                      <ActionButton
                        type="button"
                        href="/events"
                        size="sm"
                        variant="outline"
                      >
                        Open events
                      </ActionButton>
                    </div>
                  }
                />
              </PageContainer>
            </section>
          )}
        </div>
      </SidebarInset>

      <AppDialog
        className={cn("sm:max-w-5xl")}
        description="Read the frozen Concept package that established this event baseline."
        open={frozenConceptOpen}
        title="Frozen Concept package"
        onOpenChange={setFrozenConceptOpen}
      >
        {frozenConcept?.snapshotJson ? (
          <ConceptSummaryPreviewFromJson json={frozenConcept.snapshotJson} />
        ) : null}
      </AppDialog>
    </SidebarProvider>
  );
}
