"use client";

import { MainButton } from "@eventorch/ui/lib/button/index";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { AnyIconName } from "@eventorch/ui/lib/icons/types";
import { cn } from "@eventorch/ui/lib/utils";
import { EventActionGuard } from "../../components/event-permission-guard";
import {
  stageEntryHref,
  type EventStageSlug,
} from "../../lib/event-navigation";
import type {
  EventorchData,
  PlanningReadinessCheck,
} from "../dashboards/shared/design-types";

interface EventOverviewPageBodyProps {
  readonly eventId?: string;
  readonly data: EventorchData;
  readonly currentStage: EventStageSlug;
  readonly conceptHandover: {
    readonly coveragePercent: number;
    readonly blockerCount: number;
    readonly complete: boolean;
  };
  readonly blockingReadinessCheck: PlanningReadinessCheck | undefined;
  readonly showInviteQueueItem: boolean;
  readonly onEditEvent: () => void;
  readonly onInviteTeam: () => void;
}

/**
 * Presents the event as a compact operational briefing: identity first, one
 * next decision, handover confidence, essential facts, and accountable people.
 * Each surfaced panel has a distinct event-planning purpose, so the page gains
 * modern depth without becoming a grid of interchangeable dashboard widgets.
 */
export function EventOverviewPageBody({
  eventId,
  data,
  currentStage,
  conceptHandover,
  blockingReadinessCheck,
  showInviteQueueItem,
  onEditEvent,
  onInviteTeam,
}: EventOverviewPageBodyProps) {
  const event = data.event;
  const currentStageLabel =
    currentStage.charAt(0).toUpperCase() + currentStage.slice(1);
  const currentWorkspaceHref = eventId
    ? (stageEntryHref(currentStage, eventId) ?? `/events/${eventId}/overview`)
    : "/events";
  const primaryAction = blockingReadinessCheck
    ? {
        title: blockingReadinessCheck.label,
        description: blockingReadinessCheck.detail,
        label: "Resolve this next",
        href: blockingReadinessCheck.route ?? currentWorkspaceHref,
      }
    : {
        title: `Continue in ${currentStageLabel}`,
        description:
          "Return to the current workflow and pick up the next planning decision.",
        label: `Open ${currentStageLabel}`,
        href: currentWorkspaceHref,
      };

  const eventFacts: {
    label: string;
    value: string;
    missing: boolean;
    icon: AnyIconName;
  }[] = [
    {
      label: "Event date",
      value: event.dates ?? "Not confirmed",
      missing: !event.dates,
      icon: "Calendar",
    },
    {
      label: "Venue",
      value: event.venue ?? "Not confirmed",
      missing: !event.venue,
      icon: "MapPin",
    },
    {
      label: "Audience",
      value:
        event.attendees === null
          ? "Not confirmed"
          : `${event.attendees.toLocaleString()} on-site`,
      missing: event.attendees === null,
      icon: "People",
    },
    {
      label: "Planning budget",
      value: event.budgetLabel ?? "Not confirmed",
      missing: !event.budgetLabel,
      icon: "Wallet",
    },
  ];

  const ownershipFacts: {
    label: string;
    value: string;
    missing: boolean;
    icon: AnyIconName;
  }[] = [
    {
      label: "Client",
      value: event.corporateClient ?? "Not captured",
      missing: !event.corporateClient,
      icon: "Building2",
    },
    {
      label: "Lead planner",
      value: event.leadPlannerName ?? "Not assigned",
      missing: !event.leadPlannerName,
      icon: "Profile",
    },
    {
      label: "Created by",
      value: event.createdByName ?? "Not captured",
      missing: !event.createdByName,
      icon: "User",
    },
  ];

  return (
    <div
      className={cn(
        "mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10",
      )}
    >
      <header
        className={cn(
          "flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between",
        )}
      >
        <div className={cn("min-w-0 max-w-5xl")}>
          <p className={cn("text-xs font-semibold text-primary")}>
            {event.classification} · {currentStageLabel}
          </p>
          <h1
            className={cn(
              "mt-3 max-w-5xl font-serif text-3xl font-normal tracking-tight text-foreground sm:text-4xl lg:text-5xl",
            )}
          >
            {event.name}
          </h1>
          <p
            className={cn(
              "mt-4 max-w-4xl text-sm leading-relaxed text-foreground-muted sm:text-base",
            )}
          >
            {event.description ??
              "Add a concise event description so the planning team shares the same purpose and context."}
          </p>
        </div>

        <EventActionGuard
          action="EDIT_CONCEPT"
          eventId={eventId}
          fallback={null}
        >
          <MainButton
            className={cn("shrink-0 self-start")}
            onClick={onEditEvent}
            size="sm"
            type="button"
            variant="ghost"
          >
            <Icon name="Pencil" size={14} />
            Edit event
          </MainButton>
        </EventActionGuard>
      </header>

      <section
        aria-labelledby="overview-next-action"
        className={cn(
          "mt-8 grid overflow-hidden rounded-2xl bg-surface shadow-xs lg:grid-cols-3",
        )}
      >
        <div className={cn("p-6 sm:p-8 lg:col-span-2")}>
          <p className={cn("text-xs font-semibold text-primary")}>
            Next planning decision
          </p>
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
              "mt-2 max-w-2xl text-sm leading-relaxed text-foreground-muted",
            )}
          >
            {primaryAction.description}
          </p>
          <div className={cn("mt-6")}>
            <MainButton href={primaryAction.href} size="sm" variant="primary">
              {primaryAction.label}
              <Icon name="ArrowRight" size={14} />
            </MainButton>
          </div>

          {showInviteQueueItem ? (
            <div
              className={cn(
                "mt-6 flex flex-col gap-4 rounded-xl bg-surface-subtle p-4 sm:flex-row sm:items-center sm:justify-between",
              )}
            >
              <div>
                <h3 className={cn("text-sm font-semibold text-foreground")}>
                  Bring the planning team into the event
                </h3>
                <p className={cn("mt-1 text-sm text-foreground-muted")}>
                  Nobody else has access yet, so ownership cannot be shared.
                </p>
              </div>
              <MainButton
                onClick={onInviteTeam}
                size="sm"
                type="button"
                variant="ghost"
              >
                Invite team
              </MainButton>
            </div>
          ) : null}
        </div>

        <aside className={cn("bg-primary-subtle p-6 sm:p-8")}>
          <div className={cn("flex items-center gap-2 text-primary")}>
            <Icon name="CheckCircle" size={16} />
            <p className={cn("text-xs font-semibold")}>Concept handover</p>
          </div>
          <p
            className={cn(
              "mt-5 text-4xl font-medium tracking-tight text-foreground",
            )}
          >
            {conceptHandover.coveragePercent}%
          </p>
          <p className={cn("mt-1 text-sm font-semibold text-foreground")}>
            {conceptHandover.complete
              ? "Approved and handed over"
              : "Not ready for Coordination"}
          </p>
          <p
            className={cn("mt-4 text-sm leading-relaxed text-foreground-muted")}
          >
            {conceptHandover.complete
              ? "The approved Concept is now the authority for Coordination."
              : conceptHandover.blockerCount === 0
                ? "No blocking readiness checks remain."
                : `${conceptHandover.blockerCount} readiness ${
                    conceptHandover.blockerCount === 1
                      ? "blocker remains"
                      : "blockers remain"
                  } before Coordination.`}
          </p>
        </aside>
      </section>

      <section
        aria-labelledby="overview-event-record"
        className={cn("mt-5 grid gap-5 lg:grid-cols-3")}
      >
        <div
          className={cn(
            "rounded-2xl bg-surface p-6 shadow-xs sm:p-8 lg:col-span-2",
          )}
        >
          <div className={cn("flex items-center gap-3")}>
            <span
              className={cn(
                "grid size-9 place-items-center rounded-xl bg-surface-subtle text-primary",
              )}
            >
              <Icon name="FileCheck" size={17} />
            </span>
            <div>
              <p className={cn("text-xs font-medium text-foreground-muted")}>
                Planning record
              </p>
              <h2
                className={cn("text-base font-semibold text-foreground")}
                id="overview-event-record"
              >
                Event essentials
              </h2>
            </div>
          </div>

          <dl className={cn("mt-7 grid gap-6 sm:grid-cols-2")}>
            {eventFacts.map((fact) => (
              <div
                className={cn("flex min-w-0 items-start gap-3")}
                key={fact.label}
              >
                <span
                  className={cn(
                    "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-surface-subtle text-foreground-muted",
                  )}
                >
                  <Icon name={fact.icon} size={15} />
                </span>
                <div className={cn("min-w-0")}>
                  <dt
                    className={cn("text-xs font-medium text-foreground-muted")}
                  >
                    {fact.label}
                  </dt>
                  <dd
                    className={cn(
                      "mt-1 truncate text-sm font-semibold text-foreground",
                      fact.missing && "text-warning",
                    )}
                  >
                    {fact.value}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        </div>

        <aside className={cn("rounded-2xl bg-surface p-6 shadow-xs sm:p-8")}>
          <div className={cn("flex items-center gap-3")}>
            <span
              className={cn(
                "grid size-9 place-items-center rounded-xl bg-surface-subtle text-primary",
              )}
            >
              <Icon name="People" size={17} />
            </span>
            <div>
              <p className={cn("text-xs font-medium text-foreground-muted")}>
                Accountability
              </p>
              <h2 className={cn("text-base font-semibold text-foreground")}>
                People responsible
              </h2>
            </div>
          </div>

          <dl className={cn("mt-7 space-y-5")}>
            {ownershipFacts.map((fact) => (
              <div className={cn("flex items-start gap-3")} key={fact.label}>
                <Icon
                  className={cn("mt-0.5 shrink-0 text-foreground-muted")}
                  name={fact.icon}
                  size={15}
                />
                <div className={cn("min-w-0")}>
                  <dt
                    className={cn("text-xs font-medium text-foreground-muted")}
                  >
                    {fact.label}
                  </dt>
                  <dd
                    className={cn(
                      "mt-1 truncate text-sm font-semibold text-foreground",
                      fact.missing && "text-warning",
                    )}
                  >
                    {fact.value}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        </aside>
      </section>
    </div>
  );
}
