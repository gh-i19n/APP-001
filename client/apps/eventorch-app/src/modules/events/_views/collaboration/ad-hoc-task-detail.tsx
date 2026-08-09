"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { feedback } from "@/lib/tools/feedback";
import { useUpdateTask } from "../../hooks/use-collaboration";
import type { TaskDto } from "../../types/collaboration";

function stageLabel(stage: string | null): string {
  if (!stage) return "Unstaged";
  return stage.charAt(0) + stage.slice(1).toLowerCase();
}

/**
 * Detail panel for planner-authored (ad-hoc) tasks. Completion carries
 * the item's version so a concurrent edit surfaces as a conflict instead of
 * a silent overwrite.
 */
export function AdHocTaskDetail({
  eventId,
  item,
}: {
  readonly eventId: string;
  readonly item: TaskDto;
}) {
  const updateTask = useUpdateTask(eventId);
  const done = item.status === "DONE";

  function setStatus(status: string) {
    updateTask.mutate(
      { taskId: item.id, expectedVersion: item.version, status },
      {
        onSuccess: () =>
          feedback.success(
            status === "DONE" ? "Task completed" : "Task reopened",
          ),
        onError: (mutationError) =>
          feedback.error(mutationError, "Unable to update the task."),
      },
    );
  }

  return (
    <section className="rounded-xl border border-border bg-surface p-4">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="m-0 text-xs font-semibold text-foreground-muted">
            Task · {stageLabel(item.stage)}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-foreground">
            {item.title}
          </h2>
        </div>
        <Badge variant={done ? "successOutline" : "warningOutline"}>
          {done ? "Done" : item.status.replaceAll("_", " ")}
        </Badge>
      </div>
      {item.description ? (
        <p className="m-0 mb-4 text-sm leading-relaxed text-foreground-muted">
          {item.description}
        </p>
      ) : null}
      <div className="mb-4 flex flex-wrap gap-4 text-xs text-foreground-muted">
        {item.dueDate ? (
          <span className="inline-flex items-center gap-1.5">
            <Icon name="Calendar" size={12} />
            Due {item.dueDate}
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1.5">
          <Icon name="AlertCircle" size={12} />
          {item.priority.charAt(0) + item.priority.slice(1).toLowerCase()}{" "}
          priority
        </span>
      </div>
      <div className="flex gap-2">
        {done ? (
          <Button
            disabled={updateTask.isPending}
            onClick={() => setStatus("OPEN")}
            size="sm"
            type="button"
            variant="outline"
          >
            Reopen
          </Button>
        ) : (
          <Button
            disabled={updateTask.isPending}
            onClick={() => setStatus("DONE")}
            size="sm"
            type="button"
            variant="primary"
          >
            <Icon className="mr-1.5" name="Check" size={13} />
            {updateTask.isPending ? "Saving…" : "Mark complete"}
          </Button>
        )}
      </div>
    </section>
  );
}
