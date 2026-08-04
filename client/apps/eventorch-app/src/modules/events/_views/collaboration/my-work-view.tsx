"use client";

import { CommentThread } from "@eventorch/ui/lib/comment-thread";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/lib/session";
import {
  useAddWorkComment,
  useMyWork,
  useUpdateServiceTask,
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
import type { WorkItemDto } from "../../types/collaboration";
import type { DeliveryPackage } from "../../types/coordination-commercial";
import { MainButton } from "@eventorch/ui/lib/button";
import { DesignShell } from "../dashboards/shared/design-shell";
import { ClarificationQuestionsPanel } from "../planning/clarification-questions-panel";
import { AddWorkItemDialog } from "./add-work-item-dialog";
import { AdHocWorkItemDetail } from "./ad-hoc-work-item-detail";
import { ServiceWorkItemDetail } from "./service-work-item-detail";
import { WorkItemCard } from "./work-item-card";
import { canEventAction } from "../../lib/event-authorization";

/** Returns the package records assigned to the signed-in planner for this event. */
function assignedPackages(
  packages: readonly DeliveryPackage[],
  teamMembers: readonly { id: string; userId: string | null }[],
  userId: string | undefined,
): readonly DeliveryPackage[] {
  const memberIds = new Set(
    teamMembers
      .filter((member) => member.userId === userId)
      .map((member) => member.id),
  );
  return packages.filter((deliveryPackage) =>
    deliveryPackage.lifecycleStatus !== "CANCELLED" &&
    deliveryPackage.assignments.some(
      (assignment) =>
        memberIds.has(assignment.teamMemberId) &&
        assignment.role === "ACCOUNTABLE",
    ),
  );
}

function initials(firstName?: string, lastName?: string): string {
  return `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase() || "?";
}

/**
 * The signed-in planner's personal workspace: everything currently assigned
 * to them (clarification questions, service tasks, ad-hoc work items) plus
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
  const canCreateWorkItem = canEventAction(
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
  const updateServiceTask = useUpdateServiceTask(
    eventId,
    selectedItem?.parentContextId ?? undefined,
  );
  const [addWorkItemOpen, setAddWorkItemOpen] = useState(false);
  const packages = useMemo(
    () =>
      assignedPackages(
        commercialWorkspace.data?.packages ?? [],
        eventTeam.data ?? [],
        session?.user.id,
      ),
    [commercialWorkspace.data?.packages, eventTeam.data, session?.user.id],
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
            <h1 className="mt-1 font-serif text-2xl font-semibold text-foreground">
              My Work
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-foreground-muted">
              Clarifications and event work assigned to you, with the discussion
              and resolution context kept together.
            </p>
          </div>
          {canCreateWorkItem ? <MainButton
            onClick={() => setAddWorkItemOpen(true)}
            size="sm"
            type="button"
            variant="outline"
            icon={<Icon className="mr-1.5" name="Plus" size={13} />}
            isLeftIconVisible
          >
            Add work item
          </MainButton> : null}
        </div>
        <AddWorkItemDialog
          eventId={eventId}
          members={members.data ?? []}
          onOpenChange={setAddWorkItemOpen}
          open={addWorkItemOpen}
        />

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
              {packages.map((deliveryPackage) => (
                <div
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3 py-3"
                  key={deliveryPackage.id}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {deliveryPackage.name}
                    </p>
                    <p className="mt-1 text-xs text-foreground-muted">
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
          <Empty className="border border-border bg-surface">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Icon name="Check" size={20} />
              </EmptyMedia>
              <EmptyTitle>You are clear for now</EmptyTitle>
              <EmptyDescription>
                New clarification assignments will appear here.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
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
                <WorkItemCard
                  item={item}
                  key={item.id}
                  onSelect={(next: WorkItemDto) => setSelectedId(next.id)}
                  selected={item.id === selectedId}
                />
              ))}
            </aside>

            {selectedItem ? (
              <div className="grid min-w-0 gap-5 2xl:grid-cols-2">
                {selectedItem.contextType === "AD_HOC" ? (
                  <AdHocWorkItemDetail eventId={eventId!} item={selectedItem} />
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
                      emptyMessage="This work item is no longer available."
                      eventId={eventId!}
                      issueIds={[selectedItem.contextId]}
                      showHeader={false}
                    />
                  </section>
                ) : (
                  <ServiceWorkItemDetail
                    eventId={eventId!}
                    item={selectedItem}
                    onCompleteTask={(item) =>
                      updateServiceTask.mutate({
                        taskId: item.contextId,
                        status: "COMPLETED",
                      })
                    }
                    updating={updateServiceTask.isPending}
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
