import type { TaskDto } from "../../types/collaboration";

/** Formats a task due date for planner-facing copy. */
export function formatWorkDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

/** Incomplete work whose due date is before today. */
export function isWorkOverdue(item: Pick<TaskDto, "dueDate" | "status">): boolean {
  if (!item.dueDate || item.status === "DONE") return false;
  return new Date(item.dueDate) < new Date(new Date().toDateString());
}

/** Compact source label for a queue row. */
export function workSourceLabel(
  item: Pick<TaskDto, "contextType" | "itemType" | "parentContextId">,
  packageNameById: ReadonlyMap<string, string>,
): string {
  if (item.itemType === "CLARIFICATION") return "Clarification";
  if (item.contextType === "DELIVERY_PACKAGE_TASK") {
    const packageName = packageNameById.get(item.parentContextId ?? "");
    return packageName ?? "Package";
  }
  return "Task";
}

function workRank(item: TaskDto): number {
  if (item.status === "BLOCKED") return 0;
  if (isWorkOverdue(item)) return 1;
  if (item.status === "IN_PROGRESS") return 2;
  if (item.status === "OPEN") return 3;
  return 4;
}

/** Blocked and overdue work first; completed work last. */
export function sortMyWork(items: readonly TaskDto[]): readonly TaskDto[] {
  return [...items].sort((left, right) => {
    const rankDelta = workRank(left) - workRank(right);
    if (rankDelta !== 0) return rankDelta;
    const leftDue = left.dueDate ?? "9999-12-31";
    const rightDue = right.dueDate ?? "9999-12-31";
    if (leftDue !== rightDue) return leftDue.localeCompare(rightDue);
    return left.title.localeCompare(right.title);
  });
}

/** Prefers a deep-linked or still-valid selection, otherwise the next open item. */
export function resolveSelectedWorkId(
  items: readonly TaskDto[],
  selectedId: string | null,
  requestedId: string | null,
): string | null {
  if (requestedId && items.some((item) => item.id === requestedId)) {
    return requestedId;
  }
  if (selectedId && items.some((item) => item.id === selectedId)) {
    return selectedId;
  }
  return items.find((item) => item.status !== "DONE")?.id ?? items[0]?.id ?? null;
}
