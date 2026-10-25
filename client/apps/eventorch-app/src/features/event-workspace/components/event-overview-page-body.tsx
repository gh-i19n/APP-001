"use client";

import { useBriefAttempt } from "@/features/concept/hooks/use-planning";
import { EventActionGuard } from "@/features/event-workspace/components/event-permission-guard";
import { StakeholderOverview } from "@/features/event-workspace/components/stakeholder-overview";
import type {
  EventorchData,
  PlanningReadinessCheck,
} from "@/features/event-workspace/types/design-types";
import {
  stageEntryHref,
  type EventStageSlug,
} from "@/features/event-workspace/utilities/event-navigation";
import { overviewNextStepCopy } from "@/features/event-workspace/utilities/event-overview-copy";
import type { EventOverviewNextStep } from "@/features/event-workspace/utilities/event-overview-next-step";
import type { AnyIconName } from "@eventorch/icons";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { FactPanel } from "@eventorch/ui/components/fact-panel";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { cn } from "@eventorch/ui/lib/utils";
import { formatViewerCalendarDate } from "@eventorch/ui/lib/utils/date-time";
import { Badge } from "@eventorch/ui/primitives/badge";

function formatPlanningDeadline(value: string | null): string | null {
  if (!value) return null;
  return formatViewerCalendarDate(value.slice(0, 10), {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

interface EventOverviewPageBodyProps {
  readonly eventId?: string;
  readonly data: EventorchData;
  readonly currentStage: EventStageSlug;
  readonly blockingReadinessCheck: PlanningReadinessCheck | undefined;
  readonly coordinationNextStep: EventOverviewNextStep | null;
  readonly coordinationNextStepState: "loading" | "error" | "ready";
  readonly onRetryCoordinationNextStep: () => void;
  readonly readinessState: "loading" | "error" | "ready";
  readonly teamState: "loading" | "error" | "ready";
  readonly teamCount: number | null;
  readonly onRetryReadiness: () => void;
  readonly onRetryTeam: () => void;
  readonly showInviteQueueItem: boolean;
  readonly onEditEvent: () => void;
  readonly onEditLeadPlanner: () => void;
  readonly onInviteTeam: () => void;
}

/**
 * Event home shows cross-stage facts, the next action, and the people involved.
 * Concept progress and its ordered steps belong to the Concept stage page.
 */
export function EventOverviewPageBody({
  eventId,
  data,
  currentStage,
  blockingReadinessCheck,
  coordinationNextStep,
  coordinationNextStepState,
  onRetryCoordinationNextStep,
  readinessState,
  teamState,
  teamCount,
  onRetryReadiness,
  onRetryTeam,
  showInviteQueueItem,
  onEditEvent,
  onEditLeadPlanner,
  onInviteTeam,
}: EventOverviewPageBodyProps) {
  const briefAttempt = useBriefAttempt(eventId);
  const event = data.event;
  const planningDeadline = formatPlanningDeadline(event.planningDeadline);
  const currentStageLabel =
    currentStage.charAt(0).toUpperCase() + currentStage.slice(1);
  const currentWorkspaceHref = eventId
    ? (stageEntryHref(currentStage, eventId) ?? `/events/${eventId}/overview`)
    : "/events";
  const nextStepCopy = blockingReadinessCheck
    ? overviewNextStepCopy(blockingReadinessCheck)
    : null;
  const needsLeadPlannerBeforeBriefConfirmation =
    !event.leadPlannerName &&
    blockingReadinessCheck?.code === "BRIEF_CONFIRMED";
  /**
   * Readiness-check codes whose backend `route` lands on the wrong surface.
   * COMMERCIAL_GUARDRAIL_CONFIRMED is a Concept-stage task (agree the client's
   * target budget / spending limit), which lives in the Budget Estimate
   * guardrail view — not the Coordination live-budget page the API route
   * points at.
   */
  const NEXT_STEP_HREF_OVERRIDES: Readonly<
    Record<string, (eventId: string) => string>
  > = {
    COMMERCIAL_GUARDRAIL_CONFIRMED: (id) => `/events/${id}/concept/commercial`,
  };

  function nextStepHref(
    check: PlanningReadinessCheck,
    eventId: string | undefined,
    fallback: string,
  ): string {
    if (eventId) {
      const override = NEXT_STEP_HREF_OVERRIDES[check.code];
      if (override) return override(eventId);
    }
    return check.route ?? fallback;
  }
  const primaryAction =
    currentStage === "coordination" && coordinationNextStepState === "error"
      ? {
          title: "We couldn’t load your next step",
          description: "Try again to see what needs attention for your role.",
          label: "Try again",
          href: undefined,
          onClick: undefined,
        }
      : currentStage === "coordination" &&
          coordinationNextStepState === "loading"
        ? {
            title: "Finding your next step",
            description: "We’re checking your role and assigned package work.",
            label: "Checking…",
            href: undefined,
            onClick: undefined,
          }
        : coordinationNextStep
          ? {
              title: coordinationNextStep.title,
              description: coordinationNextStep.description,
              label: coordinationNextStep.action,
              href: coordinationNextStep.href,
              onClick: undefined,
            }
          : briefAttempt.data && briefAttempt.data.status !== "READY_FOR_REVIEW"
            ? {
                title: briefAttempt.data.active
                  ? "Your brief is being prepared"
                  : "Finish processing the brief",
                description: briefAttempt.data.active
                  ? "Your source is saved. Review the brief once analysis is complete."
                  : (briefAttempt.data.message ??
                    "Open the brief to retry analysis or upload a replacement."),
                label: briefAttempt.data.active
                  ? "View progress"
                  : "Open brief",
                href: `/events/${eventId}/concept/brief`,
                onClick: undefined,
              }
            : readinessState === "error"
              ? {
                  title: "We couldn’t load your next step",
                  description: "Try again to see what needs attention.",
                  label: "Try again",
                  href: undefined,
                  onClick: undefined,
                }
              : readinessState === "loading"
                ? {
                    title: "Finding your next step",
                    description: "We’re checking what’s left for this event.",
                    label: "Checking…",
                    href: undefined,
                    onClick: undefined,
                  }
                : needsLeadPlannerBeforeBriefConfirmation
                  ? {
                      title: "Assign a lead planner",
                      description:
                        "Choose the person responsible for guiding this event before you confirm the brief.",
                      label: "Assign lead planner",
                      href: undefined,
                      onClick: onEditLeadPlanner,
                    }
                  : blockingReadinessCheck && nextStepCopy
                    ? {
                        title: nextStepCopy.title,
                        description: nextStepCopy.description,
                        label: nextStepCopy.action,
                        href: nextStepHref(
                          blockingReadinessCheck,
                          eventId,
                          currentWorkspaceHref,
                        ),
                        onClick: undefined,
                      }
                    : {
                        title: "Continue with this event",
                        description:
                          "Pick up where you left off in your event plan.",
                        label: `Open ${currentStageLabel}`,
                        href: currentWorkspaceHref,
                        onClick: undefined,
                      };

  const eventFacts: {
    label: string;
    value: string;
    missing: boolean;
    icon: AnyIconName;
    truncate?: boolean;
  }[] = [
    {
      label: "Event date",
      value: event.dates ?? "Not added",
      missing: !event.dates,
      icon: "Calendar",
    },
    {
      label: "Venue",
      value: event.venue ?? "Not added",
      missing: !event.venue,
      icon: "Location",
      truncate: true,
    },
    {
      label: "Expected attendees",
      value:
        event.attendees === null
          ? "Not added"
          : event.attendees.toLocaleString(),
      missing: event.attendees === null,
      icon: "People",
    },
    {
      label: "Budget estimate",
      value: event.budgetLabel ?? "Not added",
      missing: !event.budgetLabel,
      icon: "Wallet",
    },
  ];

  return (
    <PageContainer as="section" className={cn("py-8 lg:py-10")}>
      <PageHeader
        display
        className="items-start!"
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span>{event.name}</span>
            {event.isDatePast ? (
              <Badge variant="danger">Past event</Badge>
            ) : null}
          </span>
        }
        description={event.description ?? "No description added yet."}
        actions={
          <EventActionGuard
            action="EDIT_CONCEPT"
            eventId={eventId}
            fallback={null}
          >
            <ActionButton
              icon={<Icon name="Edit" size={14} />}
              isLeftIconVisible
              onClick={onEditEvent}
              size="sm"
              type="button"
              variant="ghost"
            >
              Edit event
            </ActionButton>
          </EventActionGuard>
        }
      />

      {event.isDatePast ? (
        <InlineNotice
          className="mt-5"
          icon={<Icon name="Calendar" size={16} />}
          title={
            <span className="text-danger">This event date has passed</span>
          }
          tone="danger"
        >
          <p className="m-0 text-sm text-danger">
            The event was scheduled for {event.dates ?? "an earlier date"}. You
            can still review its record and manage any follow-up work.
          </p>
        </InlineNotice>
      ) : null}

      <section className={cn("mt-6 space-y-4")}>
        <FactPanel
          columns={4}
          title="Event details"
          eyebrow=""
          facts={eventFacts}
          titleId="overview-event-record"
          variant="tiles"
        />
        <section aria-labelledby="overview-next-action" className={cn("my-8")}>
          <div
            className={cn(
              "p-6 sm:p-8 rounded-xl bg-primary-subtle border border-border",
            )}
          >
            <p className={cn("text-xs font-medium text-primary")}>Next step</p>
            <h2
              className={cn(
                "mt-3 max-w-3xl text-2xl font-medium tracking-tight text-foreground",
              )}
              id="overview-next-action"
            >
              {primaryAction.title}
            </h2>
            <p
              className={cn(
                "mt-1 max-w-2xl text-sm leading-relaxed text-foreground-muted font-light",
              )}
            >
              {primaryAction.description}
            </p>
            <div className={cn("mt-6")}>
              {primaryAction.onClick ? (
                <EventActionGuard
                  action="EDIT_CONCEPT"
                  eventId={eventId}
                  fallback={null}
                >
                  <ActionButton
                    onClick={primaryAction.onClick}
                    size="sm"
                    type="button"
                    variant="primary"
                  >
                    {primaryAction.label}
                    <Icon name="ArrowRight" size={14} />
                  </ActionButton>
                </EventActionGuard>
              ) : currentStage === "coordination" &&
                coordinationNextStepState === "error" ? (
                <ActionButton
                  onClick={onRetryCoordinationNextStep}
                  size="sm"
                  type="button"
                  variant="primary"
                >
                  {primaryAction.label}
                </ActionButton>
              ) : readinessState === "error" ? (
                <ActionButton
                  onClick={onRetryReadiness}
                  size="sm"
                  type="button"
                  variant="primary"
                >
                  {primaryAction.label}
                </ActionButton>
              ) : primaryAction.href ? (
                <ActionButton
                  type="button"
                  href={primaryAction.href}
                  size="sm"
                  variant="primary"
                >
                  {primaryAction.label}
                  <Icon name="ArrowRight" size={14} />
                </ActionButton>
              ) : (
                <ActionButton
                  disabled
                  size="sm"
                  type="button"
                  variant="primary"
                >
                  {primaryAction.label}
                </ActionButton>
              )}
            </div>

            {showInviteQueueItem && teamCount === 0 ? (
              <EventActionGuard
                action="MANAGE_TEAM"
                eventId={eventId}
                fallback={null}
              >
                <div
                  className={cn(
                    "mt-6 flex flex-col gap-4 rounded-xl bg-surface-subtle p-4 sm:flex-row sm:items-center sm:justify-between",
                  )}
                >
                  <div>
                    <h3 className={cn("text-sm font-semibold text-foreground")}>
                      Add your organization team
                    </h3>
                    <p className={cn("mt-1 text-sm text-foreground-muted")}>
                      Add people to your organization first, then assign event
                      roles from the People page.
                    </p>
                  </div>
                  <ActionButton
                    onClick={onInviteTeam}
                    size="sm"
                    type="button"
                    variant="ghost"
                  >
                    Manage members
                  </ActionButton>
                </div>
              </EventActionGuard>
            ) : null}
            {teamState === "error" ? (
              <div
                className="mt-4 flex flex-wrap items-center gap-2 text-sm text-warning"
                role="status"
              >
                <Icon name="Warning2" size={14} />
                <span>We couldn’t check who’s working on this event.</span>
                <ActionButton
                  onClick={onRetryTeam}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  Try again
                </ActionButton>
              </div>
            ) : null}
          </div>
        </section>
        <StakeholderOverview
          client={event.corporateClient}
          createdBy={event.createdByName}
          eventId={eventId}
          leadPlanner={event.leadPlannerName}
          onEditLeadPlanner={onEditLeadPlanner}
          planningDeadline={planningDeadline}
        />
      </section>
    </PageContainer>
  );
}
