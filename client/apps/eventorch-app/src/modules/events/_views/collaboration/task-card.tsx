import { Badge } from "@eventorch/ui/components/badge";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import type { TaskDto } from "../../types/collaboration";

interface TaskCardProps {
  readonly item: TaskDto;
  readonly selected?: boolean;
  readonly onSelect: (item: TaskDto) => void;
  readonly contextLabel?: string;
}

function statusLabel(status: string): string {
  return status.replaceAll("_", " ").toLowerCase();
}

function badgeVariant(
  item: TaskDto,
): "success" | "warning" | "danger" | "info" {
  if (item.status === "DONE") return "success";
  if (item.priority === "CRITICAL" || item.priority === "HIGH") return "danger";
  if (item.dueDate && new Date(item.dueDate) < new Date()) return "warning";
  return "info";
}

export function TaskCard({
  item,
  selected = false,
  onSelect,
  contextLabel,
}: TaskCardProps) {
  return (
    <MainButton
      aria-pressed={selected}
      className={cn(
        "h-auto w-full items-start whitespace-normal rounded-xl border p-4 text-left",
        selected
          ? "border-primary bg-primary-subtle text-foreground"
          : "border-border bg-surface text-foreground hover:bg-surface-subtle",
      )}
      onClick={() => onSelect(item)}
      type="button"
      variant="ghost"
    >
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <Badge
            className="px-2 py-0.5 capitalize"
            variant={badgeVariant(item)}
          >
            {statusLabel(item.status)}
          </Badge>
          <span className="text-xs font-medium text-foreground-muted">
            {item.priority}
          </span>
          {item.stage ? (
            <span className="text-xs font-medium capitalize text-foreground-muted">
              {item.stage.toLowerCase()}
            </span>
          ) : null}
          {contextLabel ? (
            <span className="text-xs font-medium text-foreground-muted">
              {contextLabel}
            </span>
          ) : null}
        </span>
        <span className="mt-2 block text-sm font-semibold leading-snug">
          {item.title}
        </span>
        {item.description ? (
          <span className="mt-1 line-clamp-2 block text-xs font-normal leading-relaxed text-foreground-muted">
            {item.description}
          </span>
        ) : null}
        <span className="mt-3 flex items-center gap-1.5 text-xs font-normal text-foreground-muted">
          <Icon name="Calendar" size={12} />
          {item.dueDate
            ? `Due ${new Intl.DateTimeFormat(undefined, {
                dateStyle: "medium",
              }).format(new Date(item.dueDate))}`
            : "No due date"}
        </span>
      </span>
      <Icon
        className="mt-1 shrink-0 text-foreground-muted"
        name="ChevronRight"
        size={14}
      />
    </MainButton>
  );
}
