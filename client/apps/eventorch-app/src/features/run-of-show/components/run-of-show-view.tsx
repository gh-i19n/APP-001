"use client";

import {
  ScheduleEmptyState,
  formatScheduleDateRange,
} from "@/features/delivery-packages/components/schedule-item-cards";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import { LiveTasksPanel } from "@/features/run-of-show/components/live-tasks-panel";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import { ContentPanel, ContentPanelBody } from "@eventorch/ui/components/content-panel";
import { useParams } from "next/navigation";

export function RunOfShowView() {
  const viewerTime = useViewerDateTimeContext();
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  return (
    <DesignShell active="culmination">
      {(data) => {
        const scheduledItems = [...(data.schedule?.items ?? [])].sort(
          (left, right) => left.start.getTime() - right.start.getTime(),
        );

        return (
          <PageContainer as="section" className="pb-10 pt-6 lg:pb-14">
            <div className="mb-6">
              <PageHeader
                eyebrow="Culmination · Run of Show"
                title="Run of Show"
                description="A chronological delivery sequence generated from the current service schedule. Open a service to refine its execution work."
              />
            </div>

            <LiveTasksPanel eventId={eventId} />

            {scheduledItems.length === 0 ? (
              <ScheduleEmptyState
                eventId={eventId}
                hasEventDates={data.event.dates !== null}
              />
            ) : (
              <ol className="space-y-3">
                {scheduledItems.map((item, index) => (
                  <li key={item.id}>
                    <ContentPanel className="border border-border bg-surface py-4">
                      <ContentPanelBody className="flex flex-col items-stretch gap-3 px-4 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-subtle font-mono text-xs font-semibold text-primary">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {item.label}
                          </p>
                          <p className="mt-1 text-xs text-foreground-muted">
                            {formatScheduleDateRange(
                              item.start,
                              item.end,
                              viewerTime,
                            )}
                            {item.critical ? " · Critical path" : ""}
                          </p>
                        </div>
                        {eventId ? (
                          <ActionButton
                            type="button"
                            href={`/events/${eventId}/coordination/services`}
                            className="w-full border-border text-primary sm:w-auto"
                            size="sm"
                            variant="outline"
                          >
                            Open service
                            <Icon name="ArrowRight2" size={13} />
                          </ActionButton>
                        ) : null}
                      </ContentPanelBody>
                    </ContentPanel>
                  </li>
                ))}
              </ol>
            )}
          </PageContainer>
        );
      }}
    </DesignShell>
  );
}
