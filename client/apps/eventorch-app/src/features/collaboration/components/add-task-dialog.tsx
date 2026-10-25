"use client";

import { useCreateTask } from "@/features/collaboration/hooks/use-collaboration";
import { EVENT_LIFECYCLE_NAVIGATION } from "@/features/event-workspace/utilities/event-navigation";
import { feedback } from "@/infrastructure/services/feedback";
import type { OrganizationMember } from "@eventorch/api/contracts/orchestration";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { DatePicker } from "@eventorch/ui/components/inputs/index";
import { Field, FieldLabel } from "@eventorch/ui/primitives/field";
import { Input } from "@eventorch/ui/primitives/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/primitives/select";
import { Textarea } from "@eventorch/ui/primitives/textarea";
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
        <Field>
          <FieldLabel htmlFor="new-task-title">Title</FieldLabel>
          <Input
            id="new-task-title"
            className="border-border bg-surface-subtle text-sm shadow-none"
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Collect the venue sign-off"
            value={title}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="new-task-description">Description</FieldLabel>
          <Textarea
            id="new-task-description"
            className="min-h-20 resize-none border-border bg-surface-subtle text-sm shadow-none"
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What does done look like?"
            value={description}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="new-task-stage">Lifecycle stage</FieldLabel>
            <Select onValueChange={setStage} value={stage}>
              <SelectTrigger
                id="new-task-stage"
                className="w-full border-border bg-surface-subtle text-sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EVENT_LIFECYCLE_NAVIGATION.map((item) => (
                  <SelectItem key={item.stage} value={item.stage}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="new-task-priority">Priority</FieldLabel>
            <Select onValueChange={setPriority} value={priority}>
              <SelectTrigger
                id="new-task-priority"
                className="w-full border-border bg-surface-subtle text-sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRIORITIES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {value.charAt(0) + value.slice(1).toLowerCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="new-task-assignee">Assign to</FieldLabel>
            <Select onValueChange={setAssignedTo} value={assignedTo}>
              <SelectTrigger
                id="new-task-assignee"
                className="w-full border-border bg-surface-subtle text-sm"
              >
                <SelectValue placeholder="Unassigned" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">
                  <span className="text-foreground-muted">Unassigned</span>
                </SelectItem>
                {members.map((member) => (
                  <SelectItem key={member.id} value={member.id}>
                    {`${member.firstName} ${member.lastName}`.trim()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="new-task-due-date">Due date</FieldLabel>
            <DatePicker
              id="new-task-due-date"
              placeholder="Select due date"
              onChange={setDueDate}
              value={dueDate}
            />
          </Field>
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
