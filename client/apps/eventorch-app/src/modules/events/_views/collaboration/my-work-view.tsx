"use client";

import { CommentThread } from "@eventorch/ui/lib/comment-thread";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@eventorch/ui/components/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@eventorch/ui/components/collapsible";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "@/lib/session";
import {
  useAddWorkComment,
  useMyWork,
  useWorkComments,
} from "../../hooks/use-collaboration";
import { useCoordinationCommercialWorkspace } from "../../hooks/use-corporate-plan";
import {
  useOrganizationMembers,
  useEventAuthorization,
} from "../../hooks/use-planner-event";
import type { TaskDto } from "../../types/collaboration";
import { MainButton } from "@eventorch/ui/lib/button";
import { DesignShell } from "../dashboards/shared/design-shell";
import { ClarificationQuestionsPanel } from "../planning/clarification-questions-panel";
import { AddTaskDialog } from "./add-task-dialog";
import { AdHocTaskDetail } from "./ad-hoc-task-detail";
import { TaskCard } from "./task-card";
import { canEventAction } from "../../lib/event-authorization";
import { cn } from "@eventorch/ui/lib/utils";
import {
  resolveSelectedWorkId,
  sortMyWork,
  workSourceLabel,
} from "./my-work-model";

function initials(firstName?: string, lastName?: string): string {
  return `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase() || "?";
}

function packageHref(eventId: string, packageId: string | null): string | undefined {
  return packageId
    ? `/events/${eventId}/coordination/packages/${packageId}`
    : undefined;
}

/**
 * The signed-in planner's assigned work for this event. The queue is the
 * primary surface; package ownership and discussion stay behind the item
 * they belong to.
 */
export function MyWorkView() {
  const params = useParams<{ readonly eventId?: string }>();
  const searchParams = useSearchParams();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const requestedId = searchParams.get("taskId");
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
  const members = useOrganizationMembers();
  const [selectedId, setSelectedId] = useState<string | null>(requestedId);
  const [addTaskOpen, setAddTaskOpen] = useState(false);
  const [discussionOpen, setDiscussionOpen] = useState(false);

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

  const items = useMemo(
    () => sortMyWork(myWork.data ?? []),
    [myWork.data],
  );

  const selectedItem = useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId],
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

  useEffect(() => {
    const nextId = resolveSelectedWorkId(items, selectedId, requestedId);
    if (nextId !== selectedId) setSelectedId(nextId);
  }, [items, requestedId, selectedId]);

  useEffect(() => {
    setDiscussionOpen(false);
  }, [selectedItem?.id]);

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
        <PageHeader
          className="mb-6"
          title="My Work"
          actions={
            canCreateTask ? (
              <MainButton
                onClick={() => setAddTaskOpen(true)}
                size="sm"
                type="button"
                variant="outline"
                icon={<Icon className="mr-1.5" name="Add" size={13} />}
                isLeftIconVisible
              >
                Add task
              </MainButton>
            ) : null
          }
        />
        <AddTaskDialog
          eventId={eventId}
          members={members.data ?? []}
          onOpenChange={setAddTaskOpen}
          open={addTaskOpen}
        />

        {myWork.isLoading ? (
          <div className="grid gap-5 xl:grid-cols-[minmax(18rem,0.9fr)_minmax(0,1.4fr)]">
            <Card className="gap-3 p-4">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </Card>
            <Card className="gap-3 p-4">
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-20 w-full" />
            </Card>
          </div>
        ) : myWork.isError ? (
          <Card>
            <CardContent className="text-sm text-danger">
              Assigned work could not be loaded. Refresh the page to try again.
            </CardContent>
          </Card>
        ) : !items.length ? (
          <EmptyState
            className="border border-border bg-surface"
            icon={<Icon name="TickCircle" size={20} />}
            title="No assigned work"
            description="Tasks assigned to you on this event will appear here."
          />
        ) : (
          <div className="grid gap-5 xl:grid-cols-[minmax(18rem,0.9fr)_minmax(0,1.4fr)]">
            <Card className="gap-0 overflow-hidden p-0 py-0">
              <CardHeader className="border-b border-border px-4 py-3">
                <CardTitle>
                  {items.length} assigned
                </CardTitle>
              </CardHeader>
              <CardContent className="px-0">
                <div
                  aria-label="Assigned work"
                  className="flex flex-col divide-y divide-border"
                  role="list"
                >
                  {items.map((item) => (
                    <div key={item.id} role="listitem">
                      <TaskCard
                        item={item}
                        onSelect={(next: TaskDto) => setSelectedId(next.id)}
                        selected={item.id === selectedId}
                        contextLabel={workSourceLabel(item, packageNameById)}
                      />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {selectedItem && eventId ? (
              <div className="flex min-w-0 flex-col gap-4">
                {selectedItem.itemType === "CLARIFICATION" ? (
                  <section className="rounded-lg border border-border bg-surface p-4">
                    <ClarificationQuestionsPanel
                      emptyMessage="This task is no longer available."
                      eventId={eventId}
                      issueIds={[selectedItem.contextId]}
                      showHeader={false}
                    />
                  </section>
                ) : (
                  <AdHocTaskDetail
                    contextLabel={workSourceLabel(selectedItem, packageNameById)}
                    eventId={eventId}
                    item={selectedItem}
                    packageHref={
                      selectedItem.contextType === "DELIVERY_PACKAGE_TASK"
                        ? packageHref(eventId, selectedItem.parentContextId)
                        : undefined
                    }
                  />
                )}
                <Collapsible onOpenChange={setDiscussionOpen} open={discussionOpen}>
                  <div className="rounded-lg border border-border bg-surface">
                    <CollapsibleTrigger asChild>
                      <MainButton
                        className="h-auto w-full justify-between rounded-lg px-4 py-3"
                        type="button"
                        variant="ghost"
                      >
                        <span className="flex items-center gap-2 text-sm font-medium">
                          <Icon name="MessageNotif" size={14} />
                          Discussion
                          {commentsForDisplay.length ? (
                            <span className="font-mono text-xs text-foreground-muted">
                              {commentsForDisplay.length}
                            </span>
                          ) : null}
                        </span>
                        <Icon
                          className={cn(
                            "text-foreground-muted transition-transform",
                            discussionOpen && "rotate-180",
                          )}
                          name="ArrowDown2"
                          size={14}
                        />
                      </MainButton>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <CommentThread
                        className="rounded-none border-0 border-t border-border"
                        comments={commentsForDisplay}
                        description={null}
                        emptyMessage="No comments yet."
                        showHeader={false}
                        loading={comments.isLoading}
                        onSubmit={(body) => addComment.mutateAsync(body)}
                        placeholder="Add an update"
                        submitting={addComment.isPending}
                        title="Discussion"
                      />
                    </CollapsibleContent>
                  </div>
                </Collapsible>
              </div>
            ) : null}
          </div>
        )}
      </section>
    </DesignShell>
  );
}
