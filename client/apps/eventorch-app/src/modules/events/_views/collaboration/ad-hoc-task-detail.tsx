"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Input } from "@eventorch/ui/components/input";
import { Textarea } from "@eventorch/ui/components/textarea";
import { MainButton } from "@eventorch/ui/lib/button";
import { DatePicker } from "@eventorch/ui/lib/inputs";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { feedback } from "@/lib/tools/feedback";
import { useState } from "react";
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
  contextLabel,
}: {
  readonly eventId: string;
  readonly item: TaskDto;
  readonly contextLabel?: string;
}) {
  const updateTask = useUpdateTask(eventId);
  const done = item.status === "DONE";
  const blocked = item.status === "BLOCKED";
  const [blockDialogOpen, setBlockDialogOpen] = useState(false);
  const [blockedReason, setBlockedReason] = useState("");
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editTitle, setEditTitle] = useState(item.title);
  const [editDescription, setEditDescription] = useState(item.description ?? "");
  const [editDueDate, setEditDueDate] = useState(item.dueDate ?? "");

  /** Updates the shared task state and keeps the failure step actionable. */
  function setStatus(status: string, reason?: string) {
    updateTask.mutate(
      {
        taskId: item.id,
        expectedVersion: item.version,
        status,
        blockedReason: reason,
      },
      {
        onSuccess: () => {
          setBlockDialogOpen(false);
          setBlockedReason("");
          feedback.success(
            status === "DONE"
              ? "Task completed"
              : status === "BLOCKED"
                ? "Task marked blocked"
                : "Task updated",
          );
        },
        onError: (mutationError) =>
          feedback.error(mutationError, "Unable to update the task."),
      },
    );
  }

  /** Saves the task's editable description and coordination details. */
  function saveDetails(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editTitle.trim()) return;
    updateTask.mutate(
      {
        taskId: item.id,
        expectedVersion: item.version,
        title: editTitle.trim(),
        description: editDescription.trim() || null,
        dueDate: editDueDate || null,
        clearDueDate: !editDueDate,
      },
      {
        onSuccess: () => {
          setEditDialogOpen(false);
          feedback.success("Task details updated");
        },
        onError: (mutationError) =>
          feedback.error(mutationError, "Unable to update task details."),
      },
    );
  }

  return (
    <section className="rounded-xl border border-border bg-surface p-4">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="m-0 text-xs font-semibold text-foreground-muted">
            {contextLabel ?? "Task"} · {stageLabel(item.stage)}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-foreground">
            {item.title}
          </h2>
        </div>
        <Badge variant={done ? "successOutline" : "warningOutline"}>
          {done ? "Done" : item.status.replaceAll("_", " ").toLowerCase()}
        </Badge>
      </div>
      {item.description ? (
        <p className="m-0 mb-4 text-sm leading-relaxed text-foreground-muted">
          {item.description}
        </p>
      ) : null}
      {blocked && item.blockedReason ? (
        <p className="mb-4 border-l-2 border-danger bg-danger/8 px-3 py-2 text-sm text-danger">
          <strong>Blocked because:</strong> {item.blockedReason}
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
          <Icon name="Warning2" size={12} />
          {item.priority.charAt(0) + item.priority.slice(1).toLowerCase()}{" "}
          priority
        </span>
      </div>
      <div className="flex gap-2">
        <MainButton
          onClick={() => {
            setEditTitle(item.title);
            setEditDescription(item.description ?? "");
            setEditDueDate(item.dueDate ?? "");
            setEditDialogOpen(true);
          }}
          size="sm"
          type="button"
          variant="outline"
        >
          Edit task
        </MainButton>
        {done ? (
          <MainButton
            disabled={updateTask.isPending}
            onClick={() => setStatus("OPEN")}
            size="sm"
            type="button"
            variant="outline"
          >
            Reopen work
          </MainButton>
        ) : (
          <>
            {item.status === "OPEN" ? (
              <MainButton
                disabled={updateTask.isPending}
                onClick={() => setStatus("IN_PROGRESS")}
                size="sm"
                type="button"
                variant="outline"
              >
                Start work
              </MainButton>
            ) : blocked ? (
              <MainButton
                disabled={updateTask.isPending}
                onClick={() => setStatus("IN_PROGRESS")}
                size="sm"
                type="button"
                variant="outline"
              >
                Resume work
              </MainButton>
            ) : null}
            <MainButton
              disabled={updateTask.isPending}
              onClick={() => setBlockDialogOpen(true)}
              size="sm"
              type="button"
              variant="outline"
            >
              Mark blocked
            </MainButton>
            <MainButton
              disabled={updateTask.isPending}
              onClick={() => setStatus("DONE")}
              size="sm"
              type="button"
              variant="primary"
            >
              <Icon className="mr-1.5" name="TickCircle" size={13} />
              {updateTask.isPending ? "Saving…" : "Mark complete"}
            </MainButton>
          </>
        )}
      </div>
      <AppDialog
        onOpenChange={setBlockDialogOpen}
        open={blockDialogOpen}
        title="Why is this task blocked?"
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (blockedReason.trim()) setStatus("BLOCKED", blockedReason.trim());
          }}
        >
          <p className="text-sm text-foreground-muted">
            The accountable planner will use this reason to remove the blocker.
          </p>
          <Textarea
            autoFocus
            className="min-h-24"
            onChange={(event) => setBlockedReason(event.target.value)}
            placeholder="What is stopping this responsibility?"
            value={blockedReason}
          />
          <div className="flex justify-end gap-2">
            <MainButton
              onClick={() => setBlockDialogOpen(false)}
              type="button"
              variant="outline"
            >
              Cancel
            </MainButton>
            <MainButton
              disabled={!blockedReason.trim() || updateTask.isPending}
              type="submit"
              variant="primary"
            >
              {updateTask.isPending ? "Saving…" : "Mark blocked"}
            </MainButton>
          </div>
        </form>
      </AppDialog>
      <AppDialog
        onOpenChange={setEditDialogOpen}
        open={editDialogOpen}
        title="Edit task"
      >
        <form className="space-y-4" onSubmit={saveDetails}>
          <div className="space-y-2">
            <label className="text-sm text-foreground-muted" htmlFor="task-title">
              Task title
            </label>
            <Input
              id="task-title"
              onChange={(event) => setEditTitle(event.target.value)}
              value={editTitle}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm text-foreground-muted" htmlFor="task-description">
              What does done look like?
            </label>
            <Textarea
              id="task-description"
              onChange={(event) => setEditDescription(event.target.value)}
              value={editDescription}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm text-foreground-muted" htmlFor="task-due-date">
              Due date
            </label>
            <DatePicker
              onChange={setEditDueDate}
              placeholder="Select due date"
              value={editDueDate}
            />
          </div>
          <div className="flex justify-end gap-2">
            <MainButton
              onClick={() => setEditDialogOpen(false)}
              type="button"
              variant="outline"
            >
              Cancel
            </MainButton>
            <MainButton
              disabled={!editTitle.trim() || updateTask.isPending}
              type="submit"
              variant="primary"
            >
              {updateTask.isPending ? "Saving…" : "Save changes"}
            </MainButton>
          </div>
        </form>
      </AppDialog>
    </section>
  );
}
