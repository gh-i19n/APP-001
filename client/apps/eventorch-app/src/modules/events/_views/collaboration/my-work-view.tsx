"use client";

import { CommentThread } from "@eventorch/ui/lib/comment-thread";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/lib/session";
import {
  useAddWorkComment,
  useMyWork,
  useWorkComments,
} from "../../hooks/use-collaboration";
import {
  useCoordinationCommercialWorkspace,
} from "../../hooks/use-corporate-plan";
import {
  useEventTeamMembers,
  useOrganizationMembers,
  useEventAuthorization,
} from "../../hooks/use-planner-event";
import type { TaskDto } from "../../types/collaboration";
import type { DeliveryPackage } from "../../types/coordination-commercial";
import { MainButton } from "@eventorch/ui/lib/button";
import { DesignShell } from "../dashboards/shared/design-shell";
import { ClarificationQuestionsPanel } from "../planning/clarification-questions-panel";
import { AddTaskDialog } from "./add-task-dialog";
import { AdHocTaskDetail } from "./ad-hoc-task-detail";
import { TaskCard } from "./task-card";
import { canEventAction } from "../../lib/event-authorization";
import { PACKAGE_TEAM_ROLE_LABELS } from "../coordination/planner-language";
import { cn } from "@eventorch/ui/lib/utils";

interface AssignedPackage {
  readonly deliveryPackage: DeliveryPackage;
  readonly role: DeliveryPackage["packageTeam"][number]["role"];
  readonly packageMemberId: string;
}

/** Returns package responsibilities assigned to the signed-in planner. */
function assignedPackages(
  packages: readonly DeliveryPackage[],
  teamMembers: readonly { id: string; userId: string | null }[],
  userId: string | undefined,
): readonly AssignedPackage[] {
  const memberIds = new Set(
    teamMembers
      .filter((member) => member.userId === userId)
      .map((member) => member.id),
  );
  return packages.flatMap((deliveryPackage) => {
    if (deliveryPackage.lifecycleStatus === "CANCELLED") return [];
    const packageMember = deliveryPackage.packageTeam.find(
      (item) =>
        memberIds.has(item.teamMemberId) && item.role !== "OBSERVER",
    );
    return packageMember
      ? [{
          deliveryPackage,
          role: packageMember.role,
          packageMemberId: packageMember.id,
        }]
      : [];
  });
}

function initials(firstName?: string, lastName?: string): string {
  return `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase() || "?";
}

/**
 * The signed-in planner's personal workspace: everything currently assigned
 * to them (clarification questions, service tasks, ad-hoc tasks) plus
 * any delivery packages they are accountable for in Coordination. Selecting
 * an item on the left shows its detail and comment thread on the right, so
 * discussion and resolution stay attached to the same piece of work.
 */
export function MyWorkView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const { data: session } = useSession();
  const authorization = useEventAuthorization(eventId);
  const canCreateTask = canEventAction(
    authorization.data
      ? { role: authorization.data.myEventRole, permissions: authorization.data.myPermissions }
      : null,
    "GOVERN_COORDINATION",
  );
  const myWork = useMyWork(eventId);
  const commercialWorkspace = useCoordinationCommercialWorkspace(eventId);
  const eventTeam = useEventTeamMembers(eventId ?? "");
  const members = useOrganizationMembers();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedItem = useMemo(
    () => myWork.data?.find((item) => item.id === selectedId) ?? null,
    [myWork.data, selectedId],
  );
  const comments = useWorkComments(
    eventId,
    selectedItem?.contextType,
    selectedItem?.contextId,
  );
  const addComment = useAddWorkComment(
    eventId,
    selectedItem?.contextType,
    selectedItem?.contextId,
  );
  const [addTaskOpen, setAddTaskOpen] = useState(false);
  const packages = useMemo(
    () =>
      assignedPackages(
        commercialWorkspace.data?.packages ?? [],
        eventTeam.data ?? [],
        session?.user.id,
      ),
    [commercialWorkspace.data?.packages, eventTeam.data, session?.user.id],
  );
  const packageNameById = useMemo(
    () =>
      new Map(
        (commercialWorkspace.data?.packages ?? []).map((deliveryPackage) => [
          deliveryPackage.id,
          deliveryPackage.name,
        ]),
      ),
    [commercialWorkspace.data?.packages],
  );
  const assignedCoordinationActions = useMemo(
    () =>
      packages.flatMap(({ deliveryPackage, packageMemberId }) => [
        ...deliveryPackage.decisions
          .filter(
            (decision) =>
              decision.status === "OPEN" &&
              decision.ownerPackageMemberId === packageMemberId,
          )
          .map((decision) => ({
            id: decision.id,
            title: decision.title,
            detail: `Decision needed ${decision.dueDate}`,
            deliveryPackage,
          })),
        ...deliveryPackage.dependencies
          .filter(
            (dependency) =>
              dependency.status === "ACTIVE" &&
              dependency.predecessorPackageId === deliveryPackage.id &&
              dependency.ownerPackageMemberId === packageMemberId,
          )
          .map((dependency) => ({
            id: dependency.id,
            title: `Enable ${packageNameById.get(dependency.successorPackageId) ?? "the waiting package"}`,
            detail: dependency.reason ?? "Dependency follow-through required",
            deliveryPackage,
          })),
      ]),
    [packageNameById, packages],
  );

  useEffect(() => {
    if (!selectedId && myWork.data?.[0]) {
      setSelectedId(myWork.data[0].id);
    }
  }, [myWork.data, selectedId]);

  const commentsForDisplay = (comments.data ?? []).map((comment) => {
    const author = members.data?.find(
      (member) => member.id === comment.authorId,
    );
    const isCurrentUser = comment.authorId === session?.user.id;
    return {
      id: comment.id,
      authorName: isCurrentUser
        ? (session?.user.employee.fullName ?? "You")
        : author
          ? `${author.firstName} ${author.lastName}`.trim()
          : "Event collaborator",
      authorInitials: isCurrentUser
        ? session?.user.employee.fullName
            .split(" ")
            .map((part) => part[0])
            .join("")
            .slice(0, 2)
            .toUpperCase()
        : initials(author?.firstName, author?.lastName),
      body: comment.body,
      timestamp: new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(comment.createdAt)),
      isCurrentUser,
    };
  });

  return (
    <DesignShell active="my-work">
      <section className="w-full px-4 pb-10 pt-6 sm:px-6 lg:px-8 lg:pb-14">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              Personal workspace
            </p>
            <h1 className="mt-1 font-sans text-2xl font-semibold text-foreground">
              My Work
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-foreground-muted">
              Clarifications and event work assigned to you, with the discussion
              and resolution context kept together.
            </p>
          </div>
          {canCreateTask ? <MainButton
            onClick={() => setAddTaskOpen(true)}
            size="sm"
            type="button"
            variant="outline"
            icon={<Icon className="mr-1.5" name="Add" size={13} />}
            isLeftIconVisible
          >
            Add task
          </MainButton> : null}
        </div>
        <AddTaskDialog
          eventId={eventId}
          members={members.data ?? []}
          onOpenChange={setAddTaskOpen}
          open={addTaskOpen}
        />

        {assignedCoordinationActions.length ? (
          <section
            aria-label="Package coordination actions assigned to you"
            className={cn("mb-6 rounded-xl bg-warning-subtle p-4 border border-border")}
          >
            <div className={cn("flex items-baseline justify-between gap-3")}>
              <div>
                <p className={cn("m-0 text-xs font-semibold text-warning")}>
                  Coordination waiting on you
                </p>
                <h2 className={cn("m-0 mt-1 text-lg font-semibold text-foreground")}>
                  Decisions and dependencies needing action
                </h2>
              </div>
              <span className={cn("text-xs text-foreground-muted")}>
                {assignedCoordinationActions.length} open
              </span>
            </div>
            <div className={cn("mt-3 divide-y divide-border rounded-lg bg-surface px-3")}>
              {assignedCoordinationActions.map((action) => (
                <div
                  className={cn("flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between")}
                  key={action.id}
                >
                  <div className={cn("min-w-0")}>
                    <p className={cn("m-0 text-sm font-medium text-foreground")}>
                      {action.title}
                    </p>
                    <p className={cn("m-0 mt-1 text-xs text-foreground-muted")}>
                      {action.deliveryPackage.name} · {action.detail}
                    </p>
                  </div>
                  <MainButton
                    href={`/events/${eventId}/coordination/packages/${action.deliveryPackage.id}`}
                    size="sm"
                    variant="outline"
                  >
                    Open Coordination
                  </MainButton>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {packages.length ? (
          <section className="mb-6 rounded-xl border border-primary/25 bg-primary/5 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                  Coordination ownership
                </p>
                <h2 className="mt-1 text-lg font-semibold text-foreground">
                  Packages assigned to you
                </h2>
              </div>
              <span className="text-xs text-foreground-muted">
                {packages.length} package{packages.length === 1 ? "" : "s"}
              </span>
            </div>
            <div className="mt-3 grid gap-2 lg:grid-cols-2">
              {packages.map(({ deliveryPackage, role }) => (
                <div
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3 py-3"
                  key={deliveryPackage.id}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {deliveryPackage.name}
                    </p>
                    <p className="mt-1 text-xs text-foreground-muted">
                      {PACKAGE_TEAM_ROLE_LABELS[role]}{" "}·{" "}
                      {deliveryPackage.lifecycleStatus
                        .replaceAll("_", " ")
                        .toLowerCase()}{" "}·{" "}
                        {deliveryPackage.deliverables.length} output
                      {deliveryPackage.deliverables.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <MainButton
                    size="sm"
                    variant="outline"
                    href={
                      "/events/" +
                      eventId +
                      "/coordination/packages/" +
                      deliveryPackage.id
                    }
                    icon={<Icon name="ArrowRight" size={12} />}
                    isRightIconVisible
                  >
                    Open Coordination
                  </MainButton>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {myWork.isLoading ? (
          <div className="rounded-xl border border-border bg-surface p-6 text-sm text-foreground-muted">
            Loading your assigned work...
          </div>
        ) : myWork.isError ? (
          <div className="rounded-xl border border-danger/20 bg-danger/8 p-6 text-sm text-danger">
            Assigned work could not be loaded. Refresh the page after confirming
            the collaboration service is available.
          </div>
        ) : !myWork.data?.length ? (
          <EmptyState
            className="border border-border bg-surface"
            icon={<Icon name="TickCircle" size={20} />}
            title="You are clear for now"
            description="New tasks, package responsibilities, and review requests will appear here."
          />
        ) : (
          <div className="grid gap-5 xl:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.4fr)]">
            <aside className="space-y-2" aria-label="Assigned work">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-foreground">
                  Assigned to me
                </h2>
                <span className="text-xs text-foreground-muted">
                  {myWork.data.length} item
                  {myWork.data.length === 1 ? "" : "s"}
                </span>
              </div>
              {myWork.data.map((item) => (
                <TaskCard
                  item={item}
                  key={item.id}
                  onSelect={(next: TaskDto) => setSelectedId(next.id)}
                  selected={item.id === selectedId}
                  contextLabel={
                    item.contextType === "DELIVERY_PACKAGE_TASK"
                      ? `Package task · ${packageNameById.get(item.parentContextId ?? "") ?? "Coordination"}`
                      : undefined
                  }
                />
              ))}
            </aside>

            {selectedItem ? (
              <div className="grid min-w-0 gap-5 2xl:grid-cols-2">
                {selectedItem.contextType === "AD_HOC" ? (
                  <AdHocTaskDetail
                    eventId={eventId!}
                    item={selectedItem}
                  />
                ) : selectedItem.itemType === "CLARIFICATION" ? (
                  <section className="rounded-xl border border-border bg-surface p-4">
                    <div className="mb-4">
                      <p className="text-xs font-semibold text-foreground-muted">
                        Resolve
                      </p>
                      <h2 className="mt-1 text-lg font-semibold text-foreground">
                        Clarification answer
                      </h2>
                    </div>
                    <ClarificationQuestionsPanel
                      emptyMessage="This task is no longer available."
                      eventId={eventId!}
                      issueIds={[selectedItem.contextId]}
                      showHeader={false}
                    />
                  </section>
                ) : (
                  <AdHocTaskDetail
                    contextLabel={
                      selectedItem.contextType === "DELIVERY_PACKAGE_TASK"
                        ? "Package task"
                        : undefined
                    }
                    eventId={eventId!}
                    item={selectedItem}
                  />
                )}
                <CommentThread
                  comments={commentsForDisplay}
                  loading={comments.isLoading}
                  onSubmit={(body) => addComment.mutateAsync(body)}
                  submitting={addComment.isPending}
                />
              </div>
            ) : null}
          </div>
        )}
      </section>
    </DesignShell>
  );
}
