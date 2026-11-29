"use client";

import { useUpdateTask } from "@/features/collaboration/hooks/use-collaboration";
import { formatEventWindowDate } from "@/features/delivery-packages/utilities/package-readiness-action";
import { packageReadinessDateLimit } from "@/features/delivery-packages/utilities/package-schedule-phase";
import type { PackageMemberOption } from "@/features/delivery-packages/utilities/package-team-options";
import { feedback } from "@/infrastructure/services/feedback";
import type { PackageTask } from "@eventorch/api/contracts/coordination-commercial";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { DatePicker } from "@eventorch/ui/components/inputs/index";
import {
  FormControl,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useEffect, useState } from "react";

interface EditPackageTaskDialogProps {
  readonly eventId: string;
  readonly packagePreparationStartDate: string | null;
  readonly packageReadyByDate: string | null;
  readonly eventStartDate: string | null;
  readonly task: PackageTask | null;
  readonly taskAssignees: readonly PackageMemberOption[];
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

/** Edits the shared package Task record while keeping the package workspace in context. */
export function EditPackageTaskDialog({
  eventId,
  packagePreparationStartDate,
  packageReadyByDate,
  eventStartDate,
  task,
  taskAssignees,
  open,
  onOpenChange,
}: EditPackageTaskDialogProps) {
  const updateTask = useUpdateTask(eventId);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [assignedPackageMemberId, setAssignedPackageMemberId] =
    useState("__none__");

  const latestAllowedReadyDate = packageReadinessDateLimit(
    packageReadyByDate,
    eventStartDate,
  );
  const packageWindowIsSet = Boolean(
    packagePreparationStartDate &&
    latestAllowedReadyDate &&
    packagePreparationStartDate <= latestAllowedReadyDate,
  );
  const dueOutsidePackageWindow = Boolean(
    dueDate &&
    packageWindowIsSet &&
    (dueDate < packagePreparationStartDate! ||
      dueDate > latestAllowedReadyDate!),
  );

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description ?? "");
    setDueDate(task.dueDate ?? "");
    setAssignedPackageMemberId(task.assignedPackageMemberId ?? "__none__");
  }, [task]);

  /** Saves package-task details and keeps the dialog open when the server rejects them. */
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !task ||
      !title.trim() ||
      !dueDate ||
      !packageWindowIsSet ||
      dueOutsidePackageWindow
    )
      return;
    updateTask.mutate(
      {
        taskId: task.id,
        expectedVersion: task.version,
        title: title.trim(),
        description: description.trim() || null,
        dueDate: dueDate || null,
        clearDueDate: !dueDate,
        assignedPackageMemberId:
          assignedPackageMemberId === "__none__"
            ? null
            : assignedPackageMemberId,
        clearAssignedTo: assignedPackageMemberId === "__none__",
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          feedback.success("Task updated");
        },
        onError: (error) => feedback.error(error, "Unable to update task."),
      },
    );
  }

  return (
    <AppDialog onOpenChange={onOpenChange} open={open} title="Edit task">
      <form className="space-y-4" onSubmit={save}>
        <FormControl>
          <FormControlLabel htmlFor="package-task-title">
            Task title
          </FormControlLabel>
          <TextInput
            id="package-task-title"
            onChange={(event) => setTitle(event.target.value)}
            value={title}
          />
        </FormControl>
        <FormControl>
          <FormControlLabel htmlFor="package-task-description">
            What does done look like?
          </FormControlLabel>
          <TextAreaInput
            id="package-task-description"
            onChange={(event) => setDescription(event.target.value)}
            value={description}
          />
        </FormControl>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormControl>
            <FormControlLabel>Assignee</FormControlLabel>
            <SelectControl
              onValueChange={setAssignedPackageMemberId}
              value={assignedPackageMemberId}
            >
              <SelectControlTrigger className="w-full">
                <SelectControlValue placeholder="Unassigned" />
              </SelectControlTrigger>
              <SelectControlContent>
                <SelectControlItem value="__none__">
                  Unassigned
                </SelectControlItem>
                {taskAssignees.map((assignee) => (
                  <SelectControlItem
                    key={assignee.packageMemberId}
                    value={assignee.packageMemberId}
                  >
                    {assignee.name}
                  </SelectControlItem>
                ))}
              </SelectControlContent>
            </SelectControl>
          </FormControl>
          <FormControl>
            <FormControlLabel>Preparation task due date</FormControlLabel>
            <DatePicker
              disabled={!packageWindowIsSet}
              maxDate={latestAllowedReadyDate}
              minDate={packagePreparationStartDate ?? undefined}
              onChange={setDueDate}
              placeholder="Select due date"
              value={dueDate}
            />
            {!packageWindowIsSet ? (
              <InlineNotice
                title="Set the package readiness window first"
                tone="warning"
              >
                Set the package window and event start date first. Preparation
                tasks must be ready before the event.
              </InlineNotice>
            ) : dueOutsidePackageWindow ? (
              <InlineNotice
                title="Due date is outside the package window"
                tone="warning"
              >
                {`Choose a date from ${formatEventWindowDate(packagePreparationStartDate!)} through ${formatEventWindowDate(latestAllowedReadyDate!)}. Package preparation must finish before the event starts.`}
              </InlineNotice>
            ) : null}
          </FormControl>
        </div>
        <div className="flex justify-end gap-2">
          <ActionButton
            onClick={() => onOpenChange(false)}
            type="button"
            variant="outline"
          >
            Cancel
          </ActionButton>
          <ActionButton
            disabled={
              !title.trim() ||
              !dueDate ||
              !packageWindowIsSet ||
              dueOutsidePackageWindow ||
              updateTask.isPending
            }
            type="submit"
            variant="primary"
          >
            {updateTask.isPending ? "Saving…" : "Save changes"}
          </ActionButton>
        </div>
      </form>
    </AppDialog>
  );
}
