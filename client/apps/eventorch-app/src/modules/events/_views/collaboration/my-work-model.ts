import type { TaskDto } from "../../types/collaboration";
import type { EventTeamMemberResponse } from "../../types/corporate-planning";
import type {
  DeliveryPackage,
  PackageTeamMember,
} from "../../types/coordination-commercial";

export interface PackageResponsibilitySummary {
  readonly deliveryPackage: DeliveryPackage;
  readonly member: PackageTeamMember;
  readonly openTaskCount: number;
  readonly deliverableCount: number;
  readonly taskAssignees: readonly PackageAssigneeCount[];
  readonly deliverableOwners: readonly PackageAssigneeCount[];
}

export interface PackageAssigneeCount {
  readonly id: string;
  readonly name: string;
  readonly count: number;
}

export interface MyWorkGroup {
  readonly id: string;
  readonly packageId: string | null;
  readonly label: string;
  readonly items: readonly TaskDto[];
}

/** Active package roles and the task/output ownership attached to each role. */
export function getMyPackageResponsibilities(
  packages: readonly DeliveryPackage[],
  teamMemberId: string | null,
  userId: string | null,
  eventTeam: readonly EventTeamMemberResponse[],
): readonly PackageResponsibilitySummary[] {
  if (!teamMemberId) return [];

  return packages.flatMap((deliveryPackage) => {
    if (
      deliveryPackage.lifecycleStatus === "CANCELLED" ||
      deliveryPackage.lifecycleStatus === "CLOSED"
    ) {
      return [];
    }

    const member = deliveryPackage.packageTeam.find(
      (packageMember) => packageMember.teamMemberId === teamMemberId,
    );
    if (!member) return [];
    if (
      (deliveryPackage.lifecycleStatus === "DRAFT" ||
        deliveryPackage.lifecycleStatus === "PLANNED") &&
      member.role !== "ACCOUNTABLE"
    ) {
      return [];
    }

    const ownedTasks = deliveryPackage.tasks.filter(
      (task) =>
        task.status !== "CANCELLED" &&
        (task.assignedPackageMemberId === member.id ||
          (userId != null && task.assignedTo === userId)),
    );
    const packageMemberById = new Map(
      deliveryPackage.packageTeam.map((packageMember) => [
        packageMember.id,
        packageMember,
      ]),
    );
    const eventMemberById = new Map(
      eventTeam.map((eventMember) => [eventMember.id, eventMember]),
    );
    const eventMemberByUserId = new Map(
      eventTeam.flatMap((eventMember) =>
        eventMember.userId ? [[eventMember.userId, eventMember] as const] : [],
      ),
    );
    const taskAssignees = new Map<string, PackageAssigneeCount>();
    for (const task of deliveryPackage.tasks) {
      if (task.status === "CANCELLED") continue;

      const packageMember = task.assignedPackageMemberId
        ? packageMemberById.get(task.assignedPackageMemberId)
        : undefined;
      const eventMember =
        (packageMember
          ? eventMemberById.get(packageMember.teamMemberId)
          : undefined) ??
        (task.assignedTo
          ? (eventMemberByUserId.get(task.assignedTo) ??
            eventMemberById.get(task.assignedTo))
          : undefined);
      const resolvedPackageMember =
        packageMember ??
        (eventMember
          ? deliveryPackage.packageTeam.find(
              (packageTeamMember) =>
                packageTeamMember.teamMemberId === eventMember.id,
            )
          : undefined);
      const assignmentId =
        resolvedPackageMember?.id ??
        task.assignedPackageMemberId ??
        task.assignedTo;
      const id = assignmentId ?? "unassigned";
      const name = assignmentId
        ? (eventMember?.name ?? "Former package member")
        : "Unassigned";
      const current = taskAssignees.get(id);
      taskAssignees.set(id, {
        id,
        name,
        count: (current?.count ?? 0) + 1,
      });
    }

    const deliverableOwners = new Map<string, PackageAssigneeCount>();
    for (const deliverable of deliveryPackage.deliverables) {
      const assignmentId = deliverable.ownerPackageMemberId ?? "unassigned";
      const packageMember = deliverable.ownerPackageMemberId
        ? packageMemberById.get(deliverable.ownerPackageMemberId)
        : undefined;
      const eventMember = packageMember
        ? eventMemberById.get(packageMember.teamMemberId)
        : undefined;
      const name = deliverable.ownerPackageMemberId
        ? (eventMember?.name ?? "Former package member")
        : "Unassigned";
      const current = deliverableOwners.get(assignmentId);
      deliverableOwners.set(assignmentId, {
        id: assignmentId,
        name,
        count: (current?.count ?? 0) + 1,
      });
    }

    const sortedAssignments = (
      assignments: Map<string, PackageAssigneeCount>,
    ) =>
      [...assignments.values()].sort((left, right) => {
        if (left.name === "Unassigned" && right.name !== "Unassigned") return 1;
        if (right.name === "Unassigned" && left.name !== "Unassigned")
          return -1;
        return left.name.localeCompare(right.name);
      });

    return [
      {
        deliveryPackage,
        member,
        openTaskCount: ownedTasks.filter((task) => task.status !== "DONE")
          .length,
        deliverableCount: deliveryPackage.deliverables.filter(
          (deliverable) => deliverable.ownerPackageMemberId === member.id,
        ).length,
        taskAssignees: sortedAssignments(taskAssignees),
        deliverableOwners: sortedAssignments(deliverableOwners),
      },
    ];
  });
}

/** Groups a status-filtered queue while retaining its existing urgency order. */
export function groupMyWorkByPackage(
  items: readonly TaskDto[],
  packageNameById: ReadonlyMap<string, string>,
): readonly MyWorkGroup[] {
  const groups = new Map<string, MyWorkGroup>();

  for (const item of items) {
    const packageId =
      item.contextType === "DELIVERY_PACKAGE_TASK"
        ? item.parentContextId
        : null;
    const id = packageId ?? "event-work";
    const current = groups.get(id);
    const group: MyWorkGroup = current
      ? { ...current, items: [...current.items, item] }
      : {
          id,
          packageId,
          label: packageId
            ? (packageNameById.get(packageId) ?? "Package work")
            : "Event-level work",
          items: [item],
        };
    groups.set(id, group);
  }

  return [...groups.values()];
}

/** Formats a task due date for planner-facing copy. */
export function formatWorkDate(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
    date,
  );
}

/** Incomplete work whose due date is before today. */
export function isWorkOverdue(
  item: Pick<TaskDto, "dueDate" | "status">,
): boolean {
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
  return (
    items.find((item) => item.status !== "DONE")?.id ?? items[0]?.id ?? null
  );
}
