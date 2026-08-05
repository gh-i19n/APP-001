"use client";

import { useState } from "react";
import { Badge } from "@eventorch/ui/components/badge";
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
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { DatePicker } from "@eventorch/ui/lib/inputs";
import type { EventTeamMemberResponse } from "../../../types/corporate-planning";
import type {
  ServiceCoordinationTaskDto,
  ServiceCoordinationWorkspaceDto,
} from "../../../types/collaboration";
import { ServiceTaskEditorDialog } from "./service-task-editor-dialog";

interface ServiceTaskPanelProps {
  readonly workspace: ServiceCoordinationWorkspaceDto;
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly creating?: boolean;
  readonly updating?: boolean;
  readonly onCreate: (input: {
    readonly title: string;
    readonly description: string | null;
    readonly priority: string;
    readonly assignedTo: string | null;
    readonly dueDate: string | null;
  }) => Promise<void>;
  readonly onUpdate: (input: {
    readonly taskId: string;
    readonly title?: string;
    readonly description?: string | null;
    readonly clearDescription?: boolean;
    readonly status?: ServiceCoordinationTaskDto["status"];
    readonly blockedReason?: string | null;
    readonly clearBlockedReason?: boolean;
    readonly priority?: ServiceCoordinationTaskDto["priority"];
    readonly assignedTo?: string | null;
    readonly clearAssignedTo?: boolean;
    readonly dueDate?: string | null;
    readonly clearDueDate?: boolean;
  }) => Promise<void>;
}

export function ServiceTaskPanel({
  workspace,
  teamMembers,
  creating = false,
  updating = false,
  onCreate,
  onUpdate,
}: ServiceTaskPanelProps) {
  const [editingTask, setEditingTask] =
    useState<ServiceCoordinationTaskDto | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [assignedTo, setAssignedTo] = useState<string | null>(
    workspace.owner?.userId ?? null,
  );
  const [dueDate, setDueDate] = useState("");

  async function submitTask() {
    await onCreate({
      title,
      description: description.trim() || null,
      priority,
      assignedTo,
      dueDate: dueDate || null,
    });
    setTitle("");
    setDescription("");
    setDueDate("");
  }

  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <div className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          Assigned work
        </p>
        <h2 className="mt-1 text-lg font-semibold text-foreground">
          Service tasks
        </h2>
      </div>

      <div className="space-y-3">
        {workspace.tasks.map((task) => (
          <div
            className="grid gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-3"
            key={task.id}
          >
            <div className="sm:col-span-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-foreground">{task.title}</p>
                <Badge variant={badgeVariant(task.status)}>
                  {task.status.replaceAll("_", " ").toLowerCase()}
                </Badge>
                {isOverdue(task) ? (
                  <Badge variant="dangerOutline">overdue</Badge>
                ) : null}
              </div>
              {task.description ? (
                <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                  {task.description}
                </p>
              ) : null}
              {task.blockedReason ? (
                <p className="mt-2 rounded-md border border-danger/20 bg-danger/8 px-3 py-2 text-xs leading-relaxed text-danger">
                  {task.blockedReason}
                </p>
              ) : null}
              <p className="mt-2 text-xs text-foreground-muted">
                {task.dueDate ? `Due ${task.dueDate}` : "No due date"} ·{" "}
                {task.priority.toLowerCase()} priority
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:items-end">
              {task.status !== "COMPLETED" && task.status !== "CANCELLED" ? (
                <MainButton
                  isDisabled={updating}
                  onClick={() =>
                    void onUpdate({ taskId: task.id, status: "COMPLETED" })
                  }
                  type="button"
                  variant="outline"
                >
                  <Icon name="Check" size={14} />
                  Complete
                </MainButton>
              ) : null}
              <MainButton
                isDisabled={updating}
                onClick={() => setEditingTask(task)}
                type="button"
                variant="ghost"
              >
                <Icon name="Pencil" size={14} />
                Edit task
              </MainButton>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-5 border-t border-border pt-5">
        <h3 className="text-sm font-semibold text-foreground">Add a task</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Input
            className="sm:col-span-2"
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Task title"
            value={title}
          />
          <Textarea
            className="resize-none sm:col-span-2"
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What needs to be done?"
            rows={3}
            value={description}
          />
          <Select onValueChange={setPriority} value={priority}>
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
          <MainButton
            isDisabled={!title.trim() || creating}
            onClick={() => void submitTask()}
            type="button"
          >
            {creating ? "Adding..." : "Add task"}
          </MainButton>
        </div>
      </div>

      <ServiceTaskEditorDialog
        onOpenChange={(open) => {
          if (!open) setEditingTask(null);
        }}
        onSave={onUpdate}
        open={editingTask != null}
        saving={updating}
        task={editingTask}
        teamMembers={teamMembers}
      />
    </section>
  );
}

function isOverdue(task: ServiceCoordinationTaskDto): boolean {
  if (
    !task.dueDate ||
    task.status === "COMPLETED" ||
    task.status === "CANCELLED"
  ) {
    return false;
  }
  return new Date(task.dueDate) < new Date(new Date().toDateString());
}

function badgeVariant(
  status: ServiceCoordinationTaskDto["status"],
): "info" | "warning" | "danger" | "success" {
  if (status === "COMPLETED") return "success";
  if (status === "BLOCKED") return "danger";
  if (status === "IN_PROGRESS") return "warning";
  return "info";
}
