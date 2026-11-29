"use client";

import { useUnassignedIssuesAcrossOrg } from "@/features/collaboration/hooks/use-collaboration";
import {
  EVENT_LIFECYCLE_NAVIGATION,
  deriveCurrentStage,
  resolveStageStates,
  stageEntryHref,
  stageStatusFor,
} from "@/features/event-workspace/utilities/event-navigation";
import type { OrgPlanningIssueDto } from "@eventorch/api/contracts/collaboration";
import type { EventApiListItem } from "@eventorch/api/contracts/orchestration";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { cn } from "@eventorch/ui/lib/utils";
import { calendarDaysUntilViewerDate } from "@eventorch/ui/lib/utils/date-time";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  ContentPanel,
  ContentPanelBody,
  ContentPanelHeader,
  ContentPanelTitle,
} from "@eventorch/ui/components/content-panel";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import Link from "next/link";

interface EventSignal {
  readonly label: string;
  readonly href: string;
  /** Higher wins when picking the row's single click-through destination. */
  readonly priority: number;
  readonly critical: boolean;
}

interface EventAttention {
  readonly eventId: string;
  readonly eventName: string;
  readonly signals: readonly EventSignal[];
}

/** Raw per-event tallies, kept as numbers/refs rather than formatted strings so nothing has to be re-parsed later. */
interface EventAccumulator {
  readonly eventId: string;
  readonly eventName: string;
  readonly routeEventId: string;
  readonly gateSignals: EventSignal[];
  blockedServices: number;
  unresolvedConflicts: number;
  conflictHasHighSeverity: boolean;
  dateRiskSignal: EventSignal | null;
}

/** Days out at which an approaching event with an unready plan starts surfacing here. */
const DATE_RISK_WINDOW_DAYS = 14;

function daysUntil(dateString: string): number {
  return calendarDaysUntilViewerDate(dateString) ?? 0;
}

function eventDisplayName(name: string | null): string {
  return name && name !== "Drafting event…" ? name : "Untitled event";
}

function getOrCreate(
  byEvent: Map<string, EventAccumulator>,
  eventId: string,
  eventName: string,
  routeEventId: string,
): EventAccumulator {
  const existing = byEvent.get(eventId);
  if (existing) return existing;
  const created: EventAccumulator = {
    eventId,
    eventName,
    routeEventId,
    gateSignals: [],
    blockedServices: 0,
    unresolvedConflicts: 0,
    conflictHasHighSeverity: false,
    dateRiskSignal: null,
  };
  byEvent.set(eventId, created);
  return created;
}

/**
 * One row per event, every signal folded together — a stalled gate, blocked
 * services, unresolved brief conflicts, and date risk on the same event no
 * longer produce four separate rows. The row links to whichever signal is
 * most directly actionable (highest priority); the rest are named inline so
 * nothing is lost, just compressed.
 */
function buildEventAttention(
  items: readonly EventApiListItem[],
  unassignedIssues: readonly OrgPlanningIssueDto[],
): EventAttention[] {
  const byEvent = new Map<string, EventAccumulator>();

  for (const item of items) {
    if (item.status === "COMPLETED" || item.status === "CANCELLED") continue;

    const eventName = eventDisplayName(item.name);
    const routeEventId = item.slug ?? item.id;
    const states = resolveStageStates(item.stageStates, item.status);
    const acc = getOrCreate(byEvent, item.id, eventName, routeEventId);

    for (const stage of EVENT_LIFECYCLE_NAVIGATION) {
      if (stageStatusFor(states, stage.id) !== "READY_FOR_GATE") continue;
      acc.gateSignals.push({
        label: `${stage.label} ready for its gate`,
        href:
          stageEntryHref(stage.id, routeEventId) ??
          `/events/${routeEventId}/overview`,
        priority: 3,
        critical: true,
      });
    }

    acc.blockedServices += item.blockedServices;

    if (item.startDate) {
      const days = daysUntil(item.startDate);
      const currentStage = deriveCurrentStage(states);
      const planNotReady =
        currentStage !== "culmination" && currentStage !== "closeout";
      if (days >= 0 && days <= DATE_RISK_WINDOW_DAYS && planNotReady) {
        acc.dateRiskSignal = {
          label:
            days === 0
              ? "starts today, plan isn't finished"
              : `starts in ${days} day${days === 1 ? "" : "s"}, plan isn't finished`,
          href:
            stageEntryHref(currentStage, routeEventId) ??
            `/events/${routeEventId}/overview`,
          priority: 0,
          critical: false,
        };
      }
    }
  }

  for (const issue of unassignedIssues) {
    const eventName = eventDisplayName(issue.eventName);
    const routeEventId = issue.eventSlug ?? issue.eventId;
    const acc = getOrCreate(byEvent, issue.eventId, eventName, routeEventId);
    acc.unresolvedConflicts += 1;
    if (issue.severity === "HIGH" || issue.severity === "CRITICAL") {
      acc.conflictHasHighSeverity = true;
    }
  }

  return [...byEvent.values()]
    .map((acc): EventAttention => {
      const signals: EventSignal[] = [...acc.gateSignals];

      if (acc.blockedServices > 0) {
        signals.push({
          label: `${acc.blockedServices} blocked service${acc.blockedServices === 1 ? "" : "s"}`,
          href: `/events/${acc.routeEventId}/coordination/services`,
          priority: 1,
          critical: true,
        });
      }

      if (acc.unresolvedConflicts > 0) {
        signals.push({
          label: `${acc.unresolvedConflicts} unresolved conflict${acc.unresolvedConflicts === 1 ? "" : "s"}`,
          href: `/events/${acc.routeEventId}/concept/open-questions`,
          priority: 2,
          critical: acc.conflictHasHighSeverity,
        });
      }

      if (acc.dateRiskSignal) signals.push(acc.dateRiskSignal);

      return { eventId: acc.eventId, eventName: acc.eventName, signals };
    })
    .filter((event) => event.signals.length > 0);
}

function EventAttentionRow({ event }: { readonly event: EventAttention }) {
  const primary = [...event.signals].sort(
    (a, b) => b.priority - a.priority,
  )[0]!;
  const critical = event.signals.some((s) => s.critical);

  return (
    <li>
      <Link
        className={cn(
          "group flex items-center border border-transparent bg-surface-subtle gap-3 rounded-md px-3 py-3 hover:border-border",
          critical ? "bg-danger-subtle" : "bg-warning-subtle",
        )}
        href={primary.href}
      >
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "flex flex-wrap items-center gap-2 text-sm",
              critical ? "text-danger" : "text-warning",
            )}
          >
            {critical ? (
              <span
                aria-hidden
                className="size-2 shrink-0 rounded-full bg-danger"
              />
            ) : null}
            {event.eventName}
          </p>
          <span className="block text-xs text-foreground-muted">
            {event.signals.map((s) => s.label).join(" · ")}
          </span>
        </div>
        <Icon className="" name="ArrowRight2" size={14} />
      </Link>
    </li>
  );
}

/** Surfaces portfolio risks as actionable event-level signals, with a calm no-attention state. */
export function NeedsAttentionWidget({
  items,
  itemsLoading,
  itemsError,
  retryItems,
}: {
  readonly items: readonly EventApiListItem[];
  readonly itemsLoading: boolean;
  readonly itemsError: boolean;
  readonly retryItems: () => void;
}) {
  const unassignedIssues = useUnassignedIssuesAcrossOrg();
  if (itemsLoading && unassignedIssues.isLoading) {
    return (
      <ContentPanel className="h-full min-h-0 overflow-hidden">
        <ContentPanelHeader>
          <ContentPanelTitle className="text-base">
            Needs attention
          </ContentPanelTitle>
        </ContentPanelHeader>
        <ContentPanelBody className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
          <LoadingSkeleton className="h-4 w-2/3" />
          <LoadingSkeleton className="h-4 w-full" />
          <LoadingSkeleton className="h-4 w-4/5" />
        </ContentPanelBody>
      </ContentPanel>
    );
  }
  const events = buildEventAttention(items, unassignedIssues.data ?? []);
  const hasMissingSource =
    itemsLoading ||
    itemsError ||
    unassignedIssues.isLoading ||
    unassignedIssues.isError;
  const criticalCount = events.filter((event) =>
    event.signals.some((signal) => signal.critical),
  ).length;

  if (events.length === 0 && !hasMissingSource) {
    return (
      <EmptyState
        className="h-full min-h-0 border-solid bg-surface p-6 md:p-6"
        icon={<Icon size={16} className="text-success" name="TickCircle" />}
        title="Nothing needs attention"
        description="No issues showed up in the recent events we checked."
      />
    );
  }

  return (
    <ContentPanel className="h-full min-h-0 overflow-hidden border-border shadow-none">
      <ContentPanelHeader className="pb-0 pt-0">
        <div className="flex items-center justify-between gap-3">
          <ContentPanelTitle className="text-base">
            Needs attention
          </ContentPanelTitle>
          {events.length > 0 ? (
            <StatusPill
              className="h-5 rounded-md px-1.5 text-[11px]"
              variant={criticalCount > 0 ? "danger" : "secondary"}
            >
              {criticalCount > 0
                ? `${criticalCount} critical`
                : `${events.length} to review`}
            </StatusPill>
          ) : null}
        </div>
      </ContentPanelHeader>
      <ContentPanelBody className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        {itemsError ? (
          <InlineNotice
            title={
              items.length > 0
                ? "Recent events could not be refreshed"
                : "Recent events could not be loaded"
            }
            tone="danger"
          >
            <ActionButton
              type="button"
              className="mt-2"
              onClick={retryItems}
              size="sm"
              variant="outline"
            >
              Try again
            </ActionButton>
          </InlineNotice>
        ) : itemsLoading ? (
          <p className="text-sm text-foreground-muted">
            Loading recent events…
          </p>
        ) : null}
        {unassignedIssues.isError ? (
          <InlineNotice
            title={
              unassignedIssues.data
                ? "Unassigned issues could not be refreshed"
                : "Unassigned issues could not be loaded"
            }
            tone="danger"
          >
            <ActionButton
              type="button"
              className="mt-2"
              onClick={() => void unassignedIssues.refetch()}
              size="sm"
              variant="outline"
            >
              Try again
            </ActionButton>
          </InlineNotice>
        ) : unassignedIssues.isLoading ? (
          <p className="text-sm text-foreground-muted">
            Loading unassigned issues…
          </p>
        ) : null}
        {events.length > 0 ? (
          <ul className="m-0 list-none space-y-1 p-0">
            {events.map((event) => (
              <EventAttentionRow event={event} key={event.eventId} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-foreground-muted">Nothing to show yet.</p>
        )}
      </ContentPanelBody>
    </ContentPanel>
  );
}
