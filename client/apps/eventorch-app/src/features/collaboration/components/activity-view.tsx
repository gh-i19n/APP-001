"use client";

import { useEventActivity } from "@/features/collaboration/hooks/use-collaboration";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import { useOrganizationMembers } from "@/features/event-workspace/hooks/use-planner-event";
import { Icon } from "@eventorch/icons";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { formatViewerDateTime } from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import { useParams } from "next/navigation";

/** Shows the durable operational history recorded across the event lifecycle. */
export function ActivityView() {
  const viewerTime = useViewerDateTimeContext();
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const activity = useEventActivity(eventId);
  const members = useOrganizationMembers();

  return (
    <DesignShell active="activity">
      <PageContainer as="section" className="pb-10 pt-6 lg:pb-14">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Shared event history
          </p>
          <h1 className="mt-1 font-sans text-2xl font-semibold text-foreground">
            Activity
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-foreground-muted">
            Package lifecycle, assignments, commercial decisions, and
            resolutions recorded across this event.
          </p>
        </div>

        <div className="max-w-3xl rounded-xl border border-border bg-surface">
          {activity.isLoading ? (
            <p className="p-6 text-sm text-foreground-muted">
              Loading event activity...
            </p>
          ) : activity.isError ? (
            <p className="p-6 text-sm text-danger">
              Event activity could not be loaded.
            </p>
          ) : !activity.data?.length ? (
            /*
             * Empty already sits inside this bordered card, so it takes no
             * border of its own — only the shared layout, icon and typography.
             */
            <EmptyState
              icon={<Icon name="Clock" size={20} />}
              title="No activity recorded yet"
              description="Package lifecycle, assignments, and resolutions will appear here as work happens on this event."
            />
          ) : (
            <ol className="divide-y divide-rule">
              {activity.data.map((entry) => {
                const actor = members.data?.find(
                  (member) => member.id === entry.actorId,
                );
                return (
                  <li className="flex gap-3 p-4" key={entry.id}>
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-primary-subtle text-primary">
                      <Icon name="TickCircle" size={13} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">
                        {entry.summary}
                      </p>
                      <p className="mt-1 text-xs text-foreground-muted">
                        {actor
                          ? `${actor.firstName} ${actor.lastName}`.trim()
                          : "Event collaborator"}
                        {" · "}
                        {formatViewerDateTime(
                          entry.createdAt,
                          undefined,
                          viewerTime,
                        ) ?? "Time unavailable"}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </PageContainer>
    </DesignShell>
  );
}
