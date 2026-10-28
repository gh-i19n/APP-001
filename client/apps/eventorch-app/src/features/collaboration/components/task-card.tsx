import {
  formatWorkDate,
  isWorkOverdue,
} from "@/features/collaboration/utilities/my-work-model";
import type { TaskDto } from "@eventorch/api/contracts/collaboration";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { cn } from "@eventorch/ui/lib/utils";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import { StatusPill } from "@eventorch/ui/components/status-pill";

interface TaskCardProps {
  readonly item: TaskDto;
  readonly selected?: boolean;
  readonly onSelect: (item: TaskDto) => void;
  readonly contextLabel?: string;
}

function statusHint(item: TaskDto): {
  label: string;
  variant: "danger" | "warning" | "success" | "info";
} | null {
  if (item.status === "BLOCKED") return { label: "Blocked", variant: "danger" };
  if (item.status === "DONE") return { label: "Done", variant: "success" };
  if (item.dueDate && item.deadlineStatusAvailable !== true) {
    return { label: "Event timezone needed", variant: "info" };
  }
  if (isWorkOverdue(item)) return { label: "Overdue", variant: "warning" };
  if (item.status === "IN_PROGRESS")
    return { label: "In progress", variant: "info" };
  return null;
}

export function TaskCard({
  item,
  selected = false,
  onSelect,
  contextLabel,
}: TaskCardProps) {
  const viewerTime = useViewerDateTimeContext();
  const hint = statusHint(item);
  const dueLabel = formatWorkDate(item.dueDate, viewerTime);

  return (
    <ActionButton
      aria-pressed={selected}
      className={cn(
        "h-auto w-full items-start whitespace-normal rounded-none border-0 px-4 py-3 text-left",
        selected
          ? "bg-surface-subtle text-foreground"
          : "bg-surface text-foreground hover:bg-surface-subtle",
      )}
      onClick={() => onSelect(item)}
      type="button"
      variant="ghost"
    >
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          {hint ? (
            <StatusPill
              className="px-2 py-0.5 capitalize"
              variant={hint.variant}
            >
              {hint.label}
            </StatusPill>
          ) : null}
          {contextLabel ? (
            <span className="text-xs text-foreground-muted">
              {contextLabel}
            </span>
          ) : null}
        </span>
        <span className="mt-1 block text-sm font-medium leading-snug">
          {item.title}
        </span>
        <span className="mt-1 block text-xs font-normal text-foreground-muted">
          {dueLabel ? `Due ${dueLabel}` : "No due date"}
        </span>
      </span>
    </ActionButton>
  );
}
