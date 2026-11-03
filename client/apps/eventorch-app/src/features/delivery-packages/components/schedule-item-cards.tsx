"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import {
  formatViewerDateRange,
  type DateTimeContext,
} from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import {
  ContentPanel,
  ContentPanelBody,
} from "@eventorch/ui/components/content-panel";

export interface ScheduleCardItem {
  readonly id: string;
  readonly label: string;
  readonly start: Date;
  readonly end: Date;
  readonly progress?: number;
  readonly critical?: boolean;
}

export function formatScheduleDateRange(
  start: Date,
  end: Date,
  viewerTime?: DateTimeContext | null,
): string {
  return formatViewerDateRange(start, end, viewerTime);
}

/**
 * Renders one row of the Master Plan's read-only timeline: a schedule item's
 * label, date range, critical-path flag, and rough completion percentage,
 * with a link into its service detail page when an event is known.
 */
export function ScheduleItemCard({
  eventId,
  item,
}: {
  readonly eventId: string | undefined;
  readonly item: ScheduleCardItem;
}) {
  const viewerTime = useViewerDateTimeContext();
  return (
    <ContentPanel className="border border-border bg-surface py-4">
      <ContentPanelBody className="px-4">
        <div className="flex items-start gap-3">
          <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">
              {item.label}
            </p>
            <p className="mt-1 text-xs text-foreground-muted">
              {formatScheduleDateRange(item.start, item.end, viewerTime)}
              {item.critical ? " · Dependency path" : ""}
            </p>
            <p className="mt-2 text-xs text-foreground-muted">
              {Math.round(item.progress ?? 0)}% complete
            </p>
          </div>
        </div>
        {eventId ? (
          <ActionButton
            type="button"
            className="mt-4 w-full border-border text-primary"
            href={`/events/${eventId}/coordination/services`}
            icon={<Icon name="ArrowRight2" size={13} />}
            isRightIconVisible
            size="sm"
            variant="outline"
          >
            Open service
          </ActionButton>
        ) : null}
      </ContentPanelBody>
    </ContentPanel>
  );
}

/**
 * Explains why the timeline has nothing to show yet — either the event has
 * no dates set, or dates exist but no service has timing recorded against
 * them — and points the planner at the next screen that would fix it.
 */
export function ScheduleEmptyState({
  eventId,
  hasEventDates,
}: {
  readonly eventId: string | undefined;
  readonly hasEventDates: boolean;
}) {
  return (
    <EmptyState
      className="min-h-80"
      icon={<Icon name="Calendar" size={20} />}
      title={
        hasEventDates
          ? "Add service timing to build the timeline"
          : "Set the event dates to build the timeline"
      }
      description="The master plan timeline is generated from event dates, service timing, and dependencies."
      actions={
        eventId ? (
          <ActionButton
            type="button"
            href={`/events/${eventId}/coordination/services`}
            size="sm"
          >
            Review services
          </ActionButton>
        ) : null
      }
    />
  );
}
