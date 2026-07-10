"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Textarea } from "@eventorch/ui/components/textarea";
import { useState } from "react";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import { useCreateWorkItem } from "../../hooks/use-collaboration";
import { EVENT_LIFECYCLE_NAVIGATION } from "../../lib/event-navigation";
import type { OrganizationMember } from "../../types/orchestration";

const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

interface AddWorkItemDialogProperties {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly eventId: string | undefined;
  readonly members: readonly OrganizationMember[];
}

/**
 * Creates lifecycle-spanning ad-hoc work: the same WorkItem record whether it
 * is a planning task, a run-of-show duty, or a closeout action.
 */
export function AddWorkItemDialog({
  open,
  onOpenChange,
  eventId,
  members,
}: AddWorkItemDialogProperties) {
  const createWorkItem = useCreateWorkItem(eventId);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [stage, setStage] = useState("COORDINATION");
  const [assignedTo, setAssignedTo] = useState<string>("__none__");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setTitle("");
    setDescription("");
    setStage("COORDINATION");
    setAssignedTo("__none__");
    setDueDate("");
    setPriority("MEDIUM");
    setError(null);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return;
    setError(null);
    createWorkItem.mutate(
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
        },
        onError: (mutationError) =>
          setError(
            getApiErrorMessage(
              mutationError,
              "Unable to create the work item.",
            ),
          ),
      },
    );
  }

  return (
    <AppDialog onOpenChange={onOpenChange} open={open} title="Add work item">
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div>
          <p className="mb-1.5 text-xs text-ink-4">Title</p>
          <Input
            className="border-rule bg-paper-2 text-sm shadow-none"
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Collect the venue sign-off"
            value={title}
          />
        </div>
        <div>
          <p className="mb-1.5 text-xs text-ink-4">Description</p>
          <Textarea
            className="min-h-20 resize-none border-rule bg-paper-2 text-sm shadow-none"
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What does done look like?"
            value={description}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-1.5 text-xs text-ink-4">Lifecycle stage</p>
            <Select onValueChange={setStage} value={stage}>
              <SelectTrigger className="w-full border-rule bg-paper-2 text-sm">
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
          </div>
          <div>
            <p className="mb-1.5 text-xs text-ink-4">Priority</p>
            <Select onValueChange={setPriority} value={priority}>
              <SelectTrigger className="w-full border-rule bg-paper-2 text-sm">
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
          </div>
          <div>
            <p className="mb-1.5 text-xs text-ink-4">Assign to</p>
            <Select onValueChange={setAssignedTo} value={assignedTo}>
              <SelectTrigger className="w-full border-rule bg-paper-2 text-sm">
                <SelectValue placeholder="Unassigned" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">
                  <span className="text-ink-4">Unassigned</span>
                </SelectItem>
                {members.map((member) => (
                  <SelectItem key={member.id} value={member.id}>
                    {`${member.firstName} ${member.lastName}`.trim()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <p className="mb-1.5 text-xs text-ink-4">Due date</p>
            <Input
              className="border-rule bg-paper-2 text-sm shadow-none"
              onChange={(e) => setDueDate(e.target.value)}
              type="date"
              value={dueDate}
            />
          </div>
        </div>
        {error ? <p className="m-0 text-xs text-danger">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button
            onClick={() => onOpenChange(false)}
            type="button"
            variant="outline"
          >
            Cancel
          </Button>
          <Button
            disabled={!title.trim() || createWorkItem.isPending}
            type="submit"
            variant="primary"
          >
            {createWorkItem.isPending ? "Creating…" : "Create work item"}
          </Button>
        </div>
      </form>
    </AppDialog>
  );
}
