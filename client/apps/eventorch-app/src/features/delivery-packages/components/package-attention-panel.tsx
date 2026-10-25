"use client";

import type {
  PackageAttention,
  PackageAttentionTask,
  PackageTask,
} from "@eventorch/api/contracts/coordination-commercial";
import type { EventTeamMemberResponse } from "@eventorch/api/contracts/corporate-planning";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { cn } from "@eventorch/ui/lib/utils";

interface PackageAttentionPanelProps {
  /** Newer servers provide this projection; older responses are derived below. */
  readonly attention?: PackageAttention;
  /** Canonical package tasks used as a safe fallback during rolling updates. */
  readonly tasks: readonly PackageTask[];
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly canReviewTasks: boolean;
  readonly onReviewTask: (task: PackageAttentionTask) => void;
}

/** Shows the accountable planner what is complete, active, blocked, and next. */
export function PackageAttentionPanel({
  attention,
  tasks,
  teamMembers,
  canReviewTasks,
  onReviewTask,
}: PackageAttentionPanelProps) {
  const summary = attention ?? deriveAttention(tasks);
  const stateTone =
    summary.state === "BLOCKED"
      ? "danger"
      : summary.state === "NEEDS_ATTENTION"
        ? "warning"
        : summary.state === "IN_PROGRESS"
          ? "info"
          : "info";
  const stateTitle =
    summary.state === "BLOCKED"
      ? "Delivery needs attention"
      : summary.state === "NEEDS_ATTENTION"
        ? "A coordination decision needs attention"
        : summary.state === "IN_PROGRESS"
          ? "Delivery is in progress"
          : "Delivery work is clear";

  return (
    <section className={cn("mt-6")} aria-label="Package attention">
      <InlineNotice
        icon={
          <Icon
            name={
              summary.state === "BLOCKED" || summary.state === "NEEDS_ATTENTION"
                ? "Danger"
                : "Info"
            }
            size={16}
          />
        }
        title={stateTitle}
        tone={stateTone}
      >
        <p className={cn("m-0 mt-1 text-sm text-foreground-muted")}>
          {summary.nextAction}
        </p>
        <div className={cn("mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4")}>
          <AttentionFigure label="Complete" value={summary.completedTasks} />
          <AttentionFigure
            label="In progress"
            value={summary.inProgressTasks}
          />
          <AttentionFigure label="Blocked" value={summary.blockedTasks} />
          <AttentionFigure label="Unassigned" value={summary.unassignedTasks} />
        </div>
      </InlineNotice>

      {summary.items.length ? (
        <div
          className={cn(
            "mt-3 divide-y divide-border rounded-xl bg-surface px-4 ",
          )}
        >
          {summary.items.map((task) => (
            <AttentionTaskRow
              key={task.id}
              canReview={canReviewTasks}
              task={task}
              teamMembers={teamMembers}
              onReview={onReviewTask}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

/** Derives attention from canonical tasks when an older API response omits it. */
function deriveAttention(tasks: readonly PackageTask[]): PackageAttention {
  const completedTasks = tasks.filter((task) => task.status === "DONE").length;
  const inProgressTasks = tasks.filter(
    (task) => task.status === "IN_PROGRESS",
  ).length;
  const blockedTasks = tasks.filter((task) => task.status === "BLOCKED").length;
  const unassignedTasks = tasks.filter(
    (task) =>
      task.status !== "DONE" && task.status !== "CANCELLED" && !task.assignedTo,
  ).length;
  const items = tasks
    .filter((task) => task.status !== "DONE" && task.status !== "CANCELLED")
    .map((task) => ({
      id: task.id,
      title: task.title,
      status: task.status,
      blockedReason: task.blockedReason,
      priority: task.priority,
      assignedTo: task.assignedTo,
      assignedPackageMemberId: task.assignedPackageMemberId,
      dueDate: task.dueDate,
    }));
  const state =
    blockedTasks > 0
      ? "BLOCKED"
      : inProgressTasks > 0
        ? "IN_PROGRESS"
        : "CLEAR";
  const nextAction =
    blockedTasks > 0
      ? "Resolve or reassign the blocked task(s)."
      : unassignedTasks > 0
        ? "Assign the unowned task(s) before delivery moves on."
        : inProgressTasks > 0
          ? "Keep the active delivery work moving."
          : tasks.length === 0
            ? "Define the first delivery task."
            : "All package tasks are complete.";
  return {
    state,
    totalTasks: tasks.length,
    completedTasks,
    inProgressTasks,
    blockedTasks,
    unassignedTasks,
    nextAction,
    items,
  };
}

interface AttentionFigureProps {
  readonly label: string;
  readonly value: number;
}

/** Renders one compact task-outcome count in the attention summary. */
function AttentionFigure({ label, value }: AttentionFigureProps) {
  return (
    <div>
      <p className={cn("m-0 text-xs text-foreground-muted")}>{label}</p>
      <p className={cn("m-0 mt-1 text-lg font-semibold text-foreground")}>
        {value}
      </p>
    </div>
  );
}

interface AttentionTaskRowProps {
  readonly task: PackageAttentionTask;
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly canReview: boolean;
  readonly onReview: (task: PackageAttentionTask) => void;
}

/** Names the next person and decision for one open package task. */
function AttentionTaskRow({
  task,
  teamMembers,
  canReview,
  onReview,
}: AttentionTaskRowProps) {
  const assignee =
    teamMembers.find(
      (member) =>
        member.userId === task.assignedTo || member.id === task.assignedTo,
    )?.name ?? "Unassigned";
  const blocked = task.status === "BLOCKED";

  return (
    <div
      className={cn("flex flex-wrap items-start justify-between gap-3 py-3")}
    >
      <div className={cn("min-w-0")}>
        <div className={cn("flex flex-wrap items-center gap-2")}>
          <span className={cn("text-sm font-medium text-foreground")}>
            {task.title}
          </span>
          <span
            className={cn(
              "text-xs font-medium capitalize",
              blocked ? "text-danger" : "text-foreground-muted",
            )}
          >
            {task.status.replaceAll("_", " ").toLowerCase()}
          </span>
        </div>
        <p className={cn("m-0 mt-1 text-xs text-foreground-muted")}>
          {blocked
            ? `Blocked because: ${task.blockedReason ?? "No reason recorded"}`
            : `Currently with ${assignee}.`}
        </p>
      </div>
      {canReview ? (
        <ActionButton
          type="button"
          size="sm"
          variant={blocked ? "primary" : "outline"}
          onClick={() => onReview(task)}
        >
          {blocked ? "Review blockage" : "Review task"}
        </ActionButton>
      ) : null}
    </div>
  );
}
