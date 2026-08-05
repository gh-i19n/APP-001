"use client";

import { useEffect, useState } from "react";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { MainButton } from "@eventorch/ui/lib/button";
import { Input } from "@eventorch/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Textarea } from "@eventorch/ui/components/textarea";
import { DatePicker } from "@eventorch/ui/lib/inputs";
import type { EventTeamMemberResponse } from "../../../types/corporate-planning";
import type { ServiceCoordinationTaskDto } from "../../../types/collaboration";

interface ServiceTaskEditorDialogProps {
  readonly open: boolean;
  readonly task: ServiceCoordinationTaskDto | null;
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly saving?: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSave: (input: {
    readonly taskId: string;
    readonly title: string;
    readonly description: string | null;
    readonly clearDescription: boolean;
    readonly status: ServiceCoordinationTaskDto["status"];
    readonly blockedReason: string | null;
    readonly clearBlockedReason: boolean;
    readonly priority: ServiceCoordinationTaskDto["priority"];
    readonly assignedTo: string | null;
    readonly clearAssignedTo: boolean;
    readonly dueDate: string | null;
    readonly clearDueDate: boolean;
  }) => Promise<void>;
}

export function ServiceTaskEditorDialog({
  open,
  task,
  teamMembers,
  saving = false,
  onOpenChange,
  onSave,
}: ServiceTaskEditorDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] =
    useState<ServiceCoordinationTaskDto["status"]>("PENDING");
  const [priority, setPriority] =
    useState<ServiceCoordinationTaskDto["priority"]>("MEDIUM");
  const [assignedTo, setAssignedTo] = useState<string | null>(null);
  const [dueDate, setDueDate] = useState("");
  const [blockedReason, setBlockedReason] = useState("");

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description ?? "");
    setStatus(task.status);
    setPriority(task.priority);
    setAssignedTo(task.assignedTo);
    setDueDate(task.dueDate ?? "");
    setBlockedReason(task.blockedReason ?? "");
  }, [task]);

  if (!task) return null;
  const currentTask = task;

  async function handleSave() {
    await onSave({
      taskId: currentTask.id,
      title,
      description: description.trim() || null,
      clearDescription: !description.trim(),
      status,
      blockedReason: blockedReason.trim() || null,
      clearBlockedReason: !blockedReason.trim(),
      priority,
      assignedTo,
      clearAssignedTo: assignedTo == null,
      dueDate: dueDate || null,
      clearDueDate: !dueDate,
    });
    onOpenChange(false);
  }

  const blockedNeedsReason = status === "BLOCKED" && !blockedReason.trim();

  return (
    <AppDialog
      className="max-w-2xl"
      onOpenChange={onOpenChange}
      open={open}
      title="Edit service task"
      footer={
        <div className="flex items-center justify-end gap-2">
          <MainButton
            isDisabled={saving}
            onClick={() => onOpenChange(false)}
            type="button"
            variant="outline"
          >
            Cancel
          </MainButton>
          <MainButton
            isDisabled={!title.trim() || blockedNeedsReason || saving}
            onClick={() => void handleSave()}
            type="button"
          >
            {saving ? "Saving..." : "Save task"}
          </MainButton>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          className="sm:col-span-2"
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Task title"
          value={title}
        />
        <Textarea
          className="resize-none sm:col-span-2"
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Task details"
          rows={4}
          value={description}
        />
        <Select
          onValueChange={(value) =>
            setStatus(value as ServiceCoordinationTaskDto["status"])
          }
          value={status}
        >
          <SelectTrigger className="w-full bg-surface">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[
              "PENDING",
              "READY",
              "IN_PROGRESS",
              "BLOCKED",
              "COMPLETED",
              "CANCELLED",
            ].map((value) => (
              <SelectItem key={value} value={value}>
                {value.replaceAll("_", " ").toLowerCase()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          onValueChange={(value) =>
            setPriority(value as ServiceCoordinationTaskDto["priority"])
          }
          value={priority}
        >
          <SelectTrigger className="w-full bg-surface">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((value) => (
              <SelectItem key={value} value={value}>
                {value.toLowerCase()} priority
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          onValueChange={(value) =>
            setAssignedTo(value === "__none__" ? null : value)
          }
          value={assignedTo ?? "__none__"}
        >
          <SelectTrigger className="w-full bg-surface">
            <SelectValue placeholder="Assign to" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none__">Unassigned</SelectItem>
            {teamMembers
              .filter((member) => member.userId)
              .map((member) => (
                <SelectItem key={member.userId!} value={member.userId!}>
                  {member.name}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
        <DatePicker
          placeholder="Select due date"
          onChange={setDueDate}
          value={dueDate}
        />
        {status === "BLOCKED" ? (
          <Textarea
            className="resize-none sm:col-span-2"
            onChange={(event) => setBlockedReason(event.target.value)}
            placeholder="Why is this blocked?"
            rows={3}
            value={blockedReason}
          />
        ) : null}
      </div>
    </AppDialog>
  );
}
