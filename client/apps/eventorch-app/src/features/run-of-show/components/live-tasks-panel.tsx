"use client";

import {
  useEventTasks,
  useUpdateTask,
} from "@/features/collaboration/hooks/use-collaboration";
import { feedback } from "@/infrastructure/services/feedback";
import type { TaskDto } from "@eventorch/api/contracts/collaboration";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { cn } from "@eventorch/ui/lib/utils";
import { StatusPill } from "@eventorch/ui/components/status-pill";

function LiveTaskRow({
  eventId,
  item,
}: {
  readonly eventId: string;
  readonly item: TaskDto;
}) {
  const updateTask = useUpdateTask(eventId);
  const blocked = item.status === "BLOCKED";
  const adHoc = item.contextType === "AD_HOC";

  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <span
        aria-hidden
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          blocked ? "bg-danger" : "bg-warning",
        )}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-foreground">
          {item.title}
        </span>
        <span className="mt-0.5 flex items-center gap-2 text-xs text-foreground-muted">
          {blocked ? (
            <StatusPill className="px-1.5 py-0" variant="dangerOutline">
              blocked
            </StatusPill>
          ) : null}
          {item.dueDate ? <span>due {item.dueDate}</span> : null}
        </span>
      </span>
      {adHoc ? (
        <ActionButton
          isDisabled={updateTask.isPending}
          onClick={() =>
            updateTask.mutate(
              {
                taskId: item.id,
                expectedVersion: item.version,
                status: "DONE",
              },
              {
                onSuccess: () => feedback.success("Task completed"),
                onError: (error) =>
                  feedback.error(error, "Unable to complete the task."),
              },
            )
          }
          size="sm"
          type="button"
          variant="outline"
        >
          <Icon className="mr-1" name="TickCircle" size={12} />
          Done
        </ActionButton>
      ) : null}
    </li>
  );
}

/**
 * Live delivery work during the event: open Culmination-stage tasks
 * with in-place completion. Refetches on an interval — first step toward
 * the real-time command centre.
 */
export function LiveTasksPanel({
  eventId,
}: {
  readonly eventId: string | undefined;
}) {
  const tasks = useEventTasks(eventId, "CULMINATION");
  const open = (tasks.data ?? []).filter((item) => item.status !== "DONE");

  return (
    <section className="mb-8 overflow-hidden rounded-xl border border-border bg-surface">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <p className="m-0 text-sm font-semibold text-foreground">Live tasks</p>
        <span className="font-mono text-xs text-foreground-muted">
          {open.length} open
        </span>
      </div>
      {open.length === 0 ? (
        <p className="m-0 px-4 py-5 text-center text-sm text-foreground-muted">
          No open delivery tasks — add event-day work from My Work with the
          Culmination stage.
        </p>
      ) : (
        <ul className="m-0 list-none divide-y divide-rule p-0">
          {open.map((item) => (
            <LiveTaskRow eventId={eventId!} item={item} key={item.id} />
          ))}
        </ul>
      )}
    </section>
  );
}
