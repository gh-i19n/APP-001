"use client";

import { useUpdateTask } from "@/features/collaboration/hooks/use-collaboration";
import { formatWorkDate } from "@/features/collaboration/utilities/my-work-model";
import { feedback } from "@/infrastructure/services/feedback";
import type { TaskDto } from "@eventorch/api/contracts/collaboration";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { DatePicker } from "@eventorch/ui/components/inputs/index";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  ActionMenuRoot,
  ActionMenuContent,
  ActionMenuGroup,
  ActionMenuItem,
  ActionMenuTrigger,
} from "@eventorch/ui/components/menu-composition";
import {
  FormControl,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useState } from "react";

/**
 * Detail panel for assigned work. Completion carries the item's version so a
 * concurrent edit surfaces as a conflict instead of a silent overwrite.
 */
export function AdHocTaskDetail({
  eventId,
  item,
  contextLabel,
  packageHref,
  onStatusChangeSuccess,
}: {
  readonly eventId: string;
  readonly item: TaskDto;
  readonly contextLabel?: string;
  readonly packageHref?: string;
  readonly onStatusChangeSuccess?: (status: string) => void;
}) {
  const viewerTime = useViewerDateTimeContext();
  const updateTask = useUpdateTask(eventId);
  const done = item.status === "DONE";
  const blocked = item.status === "BLOCKED";
  const statusLabel = item.status
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (character) => character.toUpperCase());
  const [blockDialogOpen, setBlockDialogOpen] = useState(false);
  const [blockedReason, setBlockedReason] = useState("");
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editTitle, setEditTitle] = useState(item.title);
  const [editDescription, setEditDescription] = useState(
    item.description ?? "",
  );
  const [editDueDate, setEditDueDate] = useState(item.dueDate ?? "");
  const dueLabel = formatWorkDate(item.dueDate, viewerTime);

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
          onStatusChangeSuccess?.(status);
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
    <section className="rounded-lg border border-border bg-surface p-4 sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          {contextLabel ? (
            <p className="m-0 truncate text-xs text-foreground-muted">
              {contextLabel}
            </p>
          ) : null}
          <h2 className="m-0 mt-1 text-lg font-semibold leading-snug text-foreground">
            {item.title}
          </h2>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <StatusPill
            variant={
              done
                ? "successOutline"
                : blocked
                  ? "dangerOutline"
                  : "warningOutline"
            }
          >
            {statusLabel}
          </StatusPill>
          <ActionMenuRoot>
            <ActionMenuTrigger asChild>
              <ActionButton
                ariaLabel="More task actions"
                isIconOnly
                icon={<Icon name="MoreHorizontal" size={15} />}
                size="icon"
                type="button"
                variant="outline"
              />
            </ActionMenuTrigger>
            <ActionMenuContent align="end">
              <ActionMenuGroup>
                <ActionMenuItem
                  onClick={() => {
                    setEditTitle(item.title);
                    setEditDescription(item.description ?? "");
                    setEditDueDate(item.dueDate ?? "");
                    setEditDialogOpen(true);
                  }}
                >
                  Edit task
                </ActionMenuItem>
                {done ? null : (
                  <ActionMenuItem onClick={() => setBlockDialogOpen(true)}>
                    Mark blocked
                  </ActionMenuItem>
                )}
              </ActionMenuGroup>
            </ActionMenuContent>
          </ActionMenuRoot>
        </div>
      </header>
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
      <div className="mb-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-foreground-muted">
        <span className="inline-flex items-center gap-1.5">
          <Icon name="Calendar" size={12} />
          {dueLabel ? `Due ${dueLabel}` : "No due date"}
        </span>
        {item.priority === "HIGH" || item.priority === "CRITICAL" ? (
          <span className="inline-flex items-center gap-1.5">
            <Icon name="Warning2" size={12} />
            {item.priority.charAt(0) +
              item.priority.slice(1).toLowerCase()}{" "}
            priority
          </span>
        ) : null}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        {packageHref ? (
          <ActionButton
            type="button"
            href={packageHref}
            size="sm"
            variant="outline"
          >
            View package
          </ActionButton>
        ) : null}
        {done ? (
          <ActionButton
            disabled={updateTask.isPending}
            onClick={() => setStatus("OPEN")}
            size="sm"
            type="button"
            variant="outline"
          >
            Reopen
          </ActionButton>
        ) : (
          <>
            {blocked ? (
              <ActionButton
                disabled={updateTask.isPending}
                onClick={() => setStatus("IN_PROGRESS")}
                size="sm"
                type="button"
                variant="outline"
              >
                Resume
              </ActionButton>
            ) : null}
            <ActionButton
              disabled={updateTask.isPending}
              onClick={() => setStatus("DONE")}
              size="sm"
              type="button"
              variant="primary"
              icon={<Icon name="TickCircle" size={13} />}
              isLeftIconVisible
            >
              {updateTask.isPending ? "Saving…" : "Mark complete"}
            </ActionButton>
          </>
        )}
      </div>
      <AppDialog
        onOpenChange={setBlockDialogOpen}
        open={blockDialogOpen}
        title="Why is this task blocked?"
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (blockedReason.trim())
              setStatus("BLOCKED", blockedReason.trim());
          }}
        >
          <FormControl>
            <FormControlLabel htmlFor="task-blocked-reason">
              What is stopping this work?
            </FormControlLabel>
            <TextAreaInput
              id="task-blocked-reason"
              autoFocus
              className="min-h-24"
              onChange={(event) => setBlockedReason(event.target.value)}
              placeholder="Describe the blocker"
              value={blockedReason}
            />
          </FormControl>
          <div className="flex justify-end gap-2">
            <ActionButton
              onClick={() => setBlockDialogOpen(false)}
              type="button"
              variant="outline"
            >
              Cancel
            </ActionButton>
            <ActionButton
              disabled={!blockedReason.trim() || updateTask.isPending}
              type="submit"
              variant="primary"
            >
              {updateTask.isPending ? "Saving…" : "Mark blocked"}
            </ActionButton>
          </div>
        </form>
      </AppDialog>
      <AppDialog
        onOpenChange={setEditDialogOpen}
        open={editDialogOpen}
        title="Edit task"
      >
        <form className="flex flex-col gap-4" onSubmit={saveDetails}>
          <FormControl>
            <FormControlLabel htmlFor="task-title">Task title</FormControlLabel>
            <TextInput
              id="task-title"
              onChange={(event) => setEditTitle(event.target.value)}
              value={editTitle}
            />
          </FormControl>
          <FormControl>
            <FormControlLabel htmlFor="task-description">
              What does done look like?
            </FormControlLabel>
            <TextAreaInput
              id="task-description"
              onChange={(event) => setEditDescription(event.target.value)}
              value={editDescription}
            />
          </FormControl>
          <FormControl>
            <FormControlLabel htmlFor="task-due-date">
              Due date
            </FormControlLabel>
            <DatePicker
              onChange={setEditDueDate}
              placeholder="Select due date"
              value={editDueDate}
            />
          </FormControl>
          <div className="flex justify-end gap-2">
            <ActionButton
              onClick={() => setEditDialogOpen(false)}
              type="button"
              variant="outline"
            >
              Cancel
            </ActionButton>
            <ActionButton
              disabled={!editTitle.trim() || updateTask.isPending}
              type="submit"
              variant="primary"
            >
              {updateTask.isPending ? "Saving…" : "Save changes"}
            </ActionButton>
          </div>
        </form>
      </AppDialog>
    </section>
  );
}
