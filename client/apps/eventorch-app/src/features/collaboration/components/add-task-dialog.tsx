"use client";

import { useCreateTask } from "@/features/collaboration/hooks/use-collaboration";
import { EVENT_LIFECYCLE_NAVIGATION } from "@/features/event-workspace/utilities/event-navigation";
import { feedback } from "@/infrastructure/services/feedback";
import type { OrganizationMember } from "@eventorch/api/contracts/orchestration";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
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
import { useState } from "react";

const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

interface AddTaskDialogProperties {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly eventId: string | undefined;
  readonly members: readonly OrganizationMember[];
}

/**
 * Creates lifecycle-spanning ad-hoc work: the same Task record whether it
 * is a planning task, a run-of-show duty, or a closeout action.
 */
export function AddTaskDialog({
  open,
  onOpenChange,
  eventId,
  members,
}: AddTaskDialogProperties) {
  const createTask = useCreateTask(eventId);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [stage, setStage] = useState("COORDINATION");
  const [assignedTo, setAssignedTo] = useState<string>("__none__");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("MEDIUM");

  function reset() {
    setTitle("");
    setDescription("");
    setStage("COORDINATION");
    setAssignedTo("__none__");
    setDueDate("");
    setPriority("MEDIUM");
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return;
    createTask.mutate(
      {
        title: title.trim(),
        description: description.trim() || null,
        stage,
        assignedTo: assignedTo === "__none__" ? null : assignedTo,
        dueDate: dueDate || null,
        priority,
      },
      {
        onSuccess: () => {
          reset();
          onOpenChange(false);
          feedback.success("Task created");
        },
        onError: (mutationError) =>
          feedback.error(mutationError, "Unable to create the task."),
      },
    );
  }

  return (
    <AppDialog onOpenChange={onOpenChange} open={open} title="Add task">
      <form className="space-y-4" onSubmit={handleSubmit}>
        <FormControl>
          <FormControlLabel htmlFor="new-task-title">Title</FormControlLabel>
          <TextInput
            id="new-task-title"
            className="border-border bg-surface-subtle text-sm shadow-none"
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Collect the venue sign-off"
            value={title}
          />
        </FormControl>
        <FormControl>
          <FormControlLabel htmlFor="new-task-description">
            Description
          </FormControlLabel>
          <TextAreaInput
            id="new-task-description"
            className="min-h-20 resize-none border-border bg-surface-subtle text-sm shadow-none"
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What does done look like?"
            value={description}
          />
        </FormControl>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormControl>
            <FormControlLabel htmlFor="new-task-stage">
              Lifecycle stage
            </FormControlLabel>
            <SelectControl onValueChange={setStage} value={stage}>
              <SelectControlTrigger
                id="new-task-stage"
                className="w-full border-border bg-surface-subtle text-sm"
              >
                <SelectControlValue />
              </SelectControlTrigger>
              <SelectControlContent>
                {EVENT_LIFECYCLE_NAVIGATION.map((item) => (
                  <SelectControlItem key={item.stage} value={item.stage}>
                    {item.label}
                  </SelectControlItem>
                ))}
              </SelectControlContent>
            </SelectControl>
          </FormControl>
          <FormControl>
            <FormControlLabel htmlFor="new-task-priority">
              Priority
            </FormControlLabel>
            <SelectControl onValueChange={setPriority} value={priority}>
              <SelectControlTrigger
                id="new-task-priority"
                className="w-full border-border bg-surface-subtle text-sm"
              >
                <SelectControlValue />
              </SelectControlTrigger>
              <SelectControlContent>
                {PRIORITIES.map((value) => (
                  <SelectControlItem key={value} value={value}>
                    {value.charAt(0) + value.slice(1).toLowerCase()}
                  </SelectControlItem>
                ))}
              </SelectControlContent>
            </SelectControl>
          </FormControl>
          <FormControl>
            <FormControlLabel htmlFor="new-task-assignee">
              Assign to
            </FormControlLabel>
            <SelectControl onValueChange={setAssignedTo} value={assignedTo}>
              <SelectControlTrigger
                id="new-task-assignee"
                className="w-full border-border bg-surface-subtle text-sm"
              >
                <SelectControlValue placeholder="Unassigned" />
              </SelectControlTrigger>
              <SelectControlContent>
                <SelectControlItem value="__none__">
                  <span className="text-foreground-muted">Unassigned</span>
                </SelectControlItem>
                {members.map((member) => (
                  <SelectControlItem key={member.id} value={member.id}>
                    {`${member.firstName} ${member.lastName}`.trim()}
                  </SelectControlItem>
                ))}
              </SelectControlContent>
            </SelectControl>
          </FormControl>
          <FormControl>
            <FormControlLabel htmlFor="new-task-due-date">
              Due date
            </FormControlLabel>
            <DatePicker
              id="new-task-due-date"
              placeholder="Select due date"
              onChange={setDueDate}
              value={dueDate}
            />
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
            disabled={!title.trim() || createTask.isPending}
            type="submit"
            variant="primary"
          >
            {createTask.isPending ? "Creating…" : "Create task"}
          </ActionButton>
        </div>
      </form>
    </AppDialog>
  );
}
