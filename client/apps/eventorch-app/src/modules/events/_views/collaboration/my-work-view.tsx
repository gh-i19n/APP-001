"use client";

import { CommentThread } from "@eventorch/ui/lib/comment-thread";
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
import { useOrganizationMembers } from "../../hooks/use-planner-event";
import type { WorkItemDto } from "../../types/collaboration";
import { Button } from "@eventorch/ui/components/button";
import { DesignShell } from "../dashboards/shared/design-shell";
import { ClarificationQuestionsPanel } from "../planning/clarification-questions-panel";
import { AddWorkItemDialog } from "./add-work-item-dialog";
import { AdHocWorkItemDetail } from "./ad-hoc-work-item-detail";
import { ServiceWorkItemDetail } from "./service-work-item-detail";
import { WorkItemCard } from "./work-item-card";

function initials(firstName?: string, lastName?: string): string {
  return `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase() || "?";
}

export function MyWorkView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const { data: session } = useSession();
  const myWork = useMyWork(eventId);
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
            <p className="text-xs font-semibold uppercase tracking-widest text-accent">
              Personal workspace
            </p>
            <h1 className="mt-1 font-serif text-2xl font-semibold text-ink">
              My Work
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-4">
              Clarifications and event work assigned to you, with the discussion
              and resolution context kept together.
            </p>
          </div>
          <Button
            onClick={() => setAddWorkItemOpen(true)}
            size="sm"
            type="button"
            variant="outline"
          >
            <Icon className="mr-1.5" name="Plus" size={13} />
            Add work item
          </Button>
        </div>
        <AddWorkItemDialog
          eventId={eventId}
          members={members.data ?? []}
          onOpenChange={setAddWorkItemOpen}
          open={addWorkItemOpen}
        />

        {myWork.isLoading ? (
          <div className="rounded-xl border border-rule bg-eo-card p-6 text-sm text-ink-4">
            Loading your assigned work...
          </div>
        ) : myWork.isError ? (
          <div className="rounded-xl border border-danger/20 bg-danger/8 p-6 text-sm text-danger">
            Assigned work could not be loaded. Refresh the page after confirming
            the collaboration service is available.
          </div>
        ) : !myWork.data?.length ? (
          <div className="rounded-xl border border-rule bg-eo-card p-10 text-center">
            <span className="mx-auto grid size-10 place-items-center rounded-full bg-ok-tint text-ok">
              <Icon name="Check" size={18} />
            </span>
            <h2 className="mt-3 font-serif text-lg font-semibold text-ink">
              You are clear for now
            </h2>
            <p className="mt-1 text-sm text-ink-4">
              New clarification assignments will appear here.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 xl:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.4fr)]">
            <aside className="space-y-2" aria-label="Assigned work">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-serif text-lg font-semibold text-ink">
                  Assigned to me
                </h2>
                <span className="text-xs text-ink-5">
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
                  <section className="rounded-xl border border-rule bg-eo-card p-4">
                    <div className="mb-4">
                      <p className="text-xs font-semibold uppercase tracking-widest text-ink-5">
                        Resolve
                      </p>
                      <h2 className="mt-1 font-serif text-lg font-semibold text-ink">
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
