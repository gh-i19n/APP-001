"use client";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams } from "next/navigation";
import { useEventActivity } from "../../hooks/use-collaboration";
import { useOrganizationMembers } from "../../hooks/use-planner-event";
import { DesignShell } from "../dashboards/shared/design-shell";

/** Shows the durable operational history recorded across the event lifecycle. */
export function ActivityView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const activity = useEventActivity(eventId);
  const members = useOrganizationMembers();

  return (
    <DesignShell active="activity">
      <section className="w-full px-4 pb-10 pt-6 sm:px-6 lg:px-8 lg:pb-14">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">
            Shared event history
          </p>
          <h1 className="mt-1 font-serif text-2xl font-semibold text-ink">
            Activity
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-4">
            Package lifecycle, assignments, discussions, commercial decisions,
            and resolutions recorded across this event.
          </p>
        </div>

        <div className="max-w-3xl rounded-xl border border-rule-2 bg-eo-card">
          {activity.isLoading ? (
            <p className="p-6 text-sm text-ink-4">Loading event activity...</p>
          ) : activity.isError ? (
            <p className="p-6 text-sm text-danger">
              Event activity could not be loaded.
            </p>
          ) : !activity.data?.length ? (
            /*
             * Empty already sits inside this bordered card, so it takes no
             * border of its own — only the shared layout, icon and typography.
             */
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Icon name="Clock" size={20} />
                </EmptyMedia>
                <EmptyTitle>No activity recorded yet</EmptyTitle>
                <EmptyDescription>
                  Package lifecycle, assignments, discussions and resolutions
                  will appear here as work happens on this event.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ol className="divide-y divide-rule">
              {activity.data.map((entry) => {
                const actor = members.data?.find(
                  (member) => member.id === entry.actorId,
                );
                return (
                  <li className="flex gap-3 p-4" key={entry.id}>
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-accent-tint text-accent">
                      <Icon name="Check" size={13} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink">
                        {entry.summary}
                      </p>
                      <p className="mt-1 text-xs text-ink-5">
                        {actor
                          ? `${actor.firstName} ${actor.lastName}`.trim()
                          : "Event collaborator"}
                        {" · "}
                        {new Intl.DateTimeFormat(undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        }).format(new Date(entry.createdAt))}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </section>
    </DesignShell>
  );
}
