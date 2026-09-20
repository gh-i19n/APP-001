"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Avatar, AvatarFallback } from "@eventorch/ui/components/avatar";
import { Badge } from "@eventorch/ui/components/badge";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { Input } from "@eventorch/ui/components/input";
import { Textarea } from "@eventorch/ui/components/textarea";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { useQueries } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "@/lib/session";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { feedback } from "@/lib/tools/feedback";
import { container, dependencies } from "@/lib/tools/dependencies";
import {
  useAddLeadershipComment,
  useDeleteLeadershipComment,
  useEditLeadershipComment,
} from "../../hooks/use-collaboration";
import { useCoordinationCommercialWorkspace } from "../../hooks/use-corporate-plan";
import {
  useEventAuthorization,
  useEventTeamMembers,
} from "../../hooks/use-planner-event";
import type { CollaborationService } from "../../services/collaboration.service";
import type { DeliveryPackage } from "../../types/coordination-commercial";
import type {
  PackageCommentDto,
  PackageLeadershipDto,
} from "../../types/collaboration";
import { PACKAGE_STATUS_LABELS } from "../coordination/planner-language";
import { DesignShell } from "../dashboards/shared/design-shell";
import {
  buildLeadershipConversations,
  filterLeadershipConversations,
  formatConversationTime,
  formatMessageTime,
  packageAttention,
  resolveSelectedConversationId,
  sortThreadComments,
} from "./messages-model";

function isArchived(deliveryPackage: DeliveryPackage): boolean {
  return (
    deliveryPackage.lifecycleStatus === "CANCELLED" ||
    deliveryPackage.lifecycleStatus === "CLOSED"
  );
}

/** Initials for the counterpart avatar, derived from the server-resolved name. */
function counterpartInitials(name: string | null): string {
  if (!name) return "—";
  const initials = name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return initials || "—";
}

function MessageBubble({
  eventId,
  deliveryPackage,
  comment,
  authorName,
  authorInitials,
  isMine,
  replyToBody,
  isAuthor,
  canWrite,
  onReply,
}: {
  readonly eventId: string;
  readonly deliveryPackage: DeliveryPackage;
  readonly comment: PackageCommentDto;
  readonly authorName: string;
  readonly authorInitials: string;
  readonly isMine: boolean;
  readonly replyToBody: string | null;
  readonly isAuthor: boolean;
  readonly canWrite: boolean;
  readonly onReply: (comment: PackageCommentDto) => void;
}) {
  const editComment = useEditLeadershipComment(eventId, deliveryPackage.id);
  const deleteComment = useDeleteLeadershipComment(eventId, deliveryPackage.id);
  const [editing, setEditing] = useState(false);
  const [editBody, setEditBody] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  async function saveEdit() {
    if (!editBody.trim()) return;
    try {
      await editComment.mutateAsync({
        commentId: comment.id,
        expectedVersion: comment.version,
        body: editBody.trim(),
      });
      setEditing(false);
      setEditBody("");
      feedback.success("Message corrected");
    } catch (error) {
      feedback.error(
        error,
        "Unable to save the correction. Review the latest message and retry.",
      );
    }
  }

  async function confirmDelete() {
    try {
      await deleteComment.mutateAsync({
        commentId: comment.id,
        expectedVersion: comment.version,
      });
      setConfirmingDelete(false);
      feedback.success("Message removed");
    } catch (error) {
      feedback.error(
        error,
        "Unable to remove this message. Review the latest version and retry.",
      );
    }
  }

  if (comment.deletedAt) {
    return (
      <li className={cn("flex justify-center")}>
        <p
          className={cn(
            "rounded-full border border-border bg-surface-subtle px-3 py-1 text-xs italic text-foreground-muted",
          )}
        >
          This message was removed by its author.
        </p>
      </li>
    );
  }

  return (
    <li
      className={cn(
        "group flex items-end gap-2",
        isMine ? "justify-end" : "justify-start",
      )}
    >
      {!isMine ? (
        <Avatar className={cn("size-7 shrink-0")}>
          <AvatarFallback className={cn("text-[10px] font-semibold")}>
            {authorInitials}
          </AvatarFallback>
        </Avatar>
      ) : null}
      <div className={cn("min-w-0 max-w-[88%] sm:max-w-[76%]")}>
        <p
          className={cn(
            "mb-1 text-xs text-foreground-muted",
            isMine ? "text-right" : "text-left",
          )}
        >
          {isMine ? "You" : authorName} · {formatMessageTime(comment.createdAt)}
          {comment.editedAt ? " · edited" : ""}
        </p>
        <div
          className={cn(
            "px-3.5 py-2.5 text-sm leading-relaxed shadow-none",
            isMine
              ? "rounded-2xl rounded-br-md bg-primary text-primary-foreground"
              : "rounded-2xl rounded-bl-md border border-border bg-surface-subtle text-foreground",
          )}
        >
          {replyToBody ? (
            <p
              className={cn(
                "mb-2 border-l-2 pl-2 text-xs",
                isMine
                  ? "border-primary-foreground/50 opacity-90"
                  : "border-border text-foreground-muted",
              )}
            >
              Replying to: {replyToBody}
            </p>
          ) : null}
          {editing ? (
            <div className={cn("space-y-2")}>
              <Textarea
                aria-label="Edit message"
                className={cn(
                  isMine
                    ? "border-primary-foreground/40 bg-primary text-primary-foreground placeholder:text-primary-foreground/70"
                    : undefined,
                )}
                maxLength={5000}
                onChange={(event) => setEditBody(event.target.value)}
                value={editBody}
              />
              <div className={cn("flex justify-end gap-2")}>
                <MainButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditing(false);
                    setEditBody("");
                  }}
                >
                  Cancel
                </MainButton>
                <MainButton
                  isDisabled={!editBody.trim() || editComment.isPending}
                  isLoading={editComment.isPending}
                  size="sm"
                  onClick={() => void saveEdit()}
                >
                  Save
                </MainButton>
              </div>
            </div>
          ) : (
            <p className={cn("whitespace-pre-wrap")}>{comment.body}</p>
          )}
        </div>
        <div
          className={cn(
            "mt-1 flex items-center gap-3 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 max-md:opacity-100",
            isMine ? "justify-end" : "justify-start",
          )}
        >
          {canWrite ? (
            <MainButton
              className={cn("h-auto px-0 py-0 text-xs")}
              size="sm"
              variant="link"
              onClick={() => onReply(comment)}
            >
              Reply
            </MainButton>
          ) : null}
          {isAuthor && canWrite ? (
            <span className={cn("flex items-center gap-1")}>
              <MainButton
                ariaLabel="Edit message"
                isIconOnly
                icon={<Icon name="Edit" size={12} />}
                size="icon"
                className={cn("size-7")}
                variant="ghost"
                onClick={() => {
                  setEditing(true);
                  setEditBody(comment.body ?? "");
                }}
              />
              <MainButton
                ariaLabel="Remove message"
                isIconOnly
                icon={<Icon name="Trash" size={12} />}
                size="icon"
                className={cn("size-7")}
                variant="ghost"
                onClick={() => setConfirmingDelete(true)}
              />
            </span>
          ) : null}
        </div>
      </div>

      <AppDialog
        open={confirmingDelete}
        title="Remove message?"
        description="The message text will no longer be visible, but the package history will retain that a message was removed."
        onOpenChange={(open) => {
          if (!open && !deleteComment.isPending) setConfirmingDelete(false);
        }}
      >
        <div className={cn("flex justify-end gap-2")}>
          <MainButton
            isDisabled={deleteComment.isPending}
            variant="ghost"
            onClick={() => setConfirmingDelete(false)}
          >
            Keep message
          </MainButton>
          <MainButton
            isDisabled={deleteComment.isPending}
            isLoading={deleteComment.isPending}
            variant="destructive"
            onClick={() => void confirmDelete()}
          >
            Remove message
          </MainButton>
        </div>
      </AppDialog>
    </li>
  );
}

/**
 * One private leadership thread per delivery package: Lead Planner ↔ Package
 * Lead only. Thread membership, posting rights, and the counterpart are all
 * resolved on the server; this view renders exactly what it returns.
 */
export function MessagesView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const { data: session } = useSession();
  const authorization = useEventAuthorization(eventId);
  const eventTeam = useEventTeamMembers(eventId ?? "");
  const workspace = useCoordinationCommercialWorkspace(eventId);

  const teamMembers = useMemo(() => eventTeam.data ?? [], [eventTeam.data]);
  const currentTeamMemberId =
    teamMembers.find((member) => member.userId === session?.user.id)?.id ??
    null;
  const isLeadPlanner = authorization.data?.myEventRole === "LEAD_PLANNER";
  const isOrgOperator = authorization.data
    ? authorization.data.myEventRole === null &&
      authorization.data.myPermissions.includes("EDIT_PLAN")
    : false;

  const candidatePackages = useMemo(() => {
    const all = workspace.data?.packages ?? [];
    // The server admits exactly the Lead Planner and each package's
    // accountable lead. Querying anything else would only produce forbidden
    // responses, so those packages never enter the conversation list.
    if (isLeadPlanner || isOrgOperator) return all;
    return all.filter((deliveryPackage) =>
      deliveryPackage.packageTeam.some(
        (packageMember) =>
          packageMember.teamMemberId === currentTeamMemberId &&
          packageMember.role === "ACCOUNTABLE",
      ),
    );
  }, [
    workspace.data?.packages,
    currentTeamMemberId,
    isLeadPlanner,
    isOrgOperator,
  ]);
  const packageById = useMemo(
    () => new Map(candidatePackages.map((item) => [item.id, item])),
    [candidatePackages],
  );
  const eventMemberByUserId = useMemo(
    () =>
      new Map(
        teamMembers
          .filter((member) => Boolean(member.userId))
          .map((member) => [member.userId as string, member]),
      ),
    [teamMembers],
  );

  const collaborationService = useMemo(
    () =>
      container.get<CollaborationService>(dependencies.COLLABORATION_SERVICE),
    [],
  );
  const leadershipQueries = useQueries({
    queries: candidatePackages.map((deliveryPackage) => ({
      queryKey: queryKeyRegistry.collaboration.packageLeadership(
        eventId ?? "",
        deliveryPackage.id,
      ),
      queryFn: () =>
        collaborationService.getPackageLeadership(
          eventId!,
          deliveryPackage.id,
        ),
      enabled: Boolean(eventId),
      refetchInterval: 60_000,
      staleTime: 30_000,
    })),
  });

  const leadershipByPackageId = useMemo(() => {
    const entries: [string, PackageLeadershipDto][] = [];
    leadershipQueries.forEach((query, index) => {
      const deliveryPackage = candidatePackages[index];
      if (deliveryPackage && query.data) {
        entries.push([deliveryPackage.id, query.data]);
      }
    });
    return new Map(entries);
  }, [candidatePackages, leadershipQueries]);

  const conversations = useMemo(
    () =>
      buildLeadershipConversations({
        packages: candidatePackages.filter((deliveryPackage) =>
          leadershipByPackageId.has(deliveryPackage.id),
        ),
        threadsByPackageId: new Map(
          [...leadershipByPackageId.entries()].map(
            ([packageId, thread]) =>
              [
                packageId,
                {
                  comments: thread.comments,
                  counterpartName: thread.counterpart?.name ?? null,
                  viewerRole: thread.viewerRole,
                },
              ] as const,
          ),
        ),
      }),
    [candidatePackages, leadershipByPackageId],
  );

  const attentionByPackageId = useMemo(() => {
    const entries = candidatePackages.map((deliveryPackage) => {
      const attention = packageAttention({
        lifecycleStatus: deliveryPackage.lifecycleStatus,
        health: deliveryPackage.health,
        hasReviewFeedback: Boolean(deliveryPackage.reviewFeedback?.trim()),
        hasBlockedTask: deliveryPackage.tasks.some(
          (task) => task.status === "BLOCKED",
        ),
      });
      return [deliveryPackage.id, attention] as const;
    });
    return new Map(entries);
  }, [candidatePackages]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({});
  const [replyTo, setReplyTo] = useState<{
    readonly packageId: string;
    readonly commentId: string;
  } | null>(null);
  const threadReference = useRef<HTMLDivElement | null>(null);

  const visibleConversations = useMemo(() => {
    const searched = filterLeadershipConversations(conversations, search);
    if (!attentionOnly) return searched;
    return searched.filter(
      (conversation) => attentionByPackageId.get(conversation.id) != null,
    );
  }, [conversations, search, attentionOnly, attentionByPackageId]);
  const selectedConversationId = resolveSelectedConversationId(
    conversations,
    selectedId,
  );
  const activePackage = selectedConversationId
    ? (packageById.get(selectedConversationId) ?? null)
    : null;
  const activeThread = selectedConversationId
    ? (leadershipByPackageId.get(selectedConversationId) ?? null)
    : null;
  const threadComments = useMemo(
    () =>
      activeThread ? sortThreadComments(activeThread.comments) : [],
    [activeThread],
  );
  const commentById = useMemo(() => {
    const entries = threadComments.map(
      (comment) => [comment.id, comment] as const,
    );
    return new Map(entries);
  }, [threadComments]);
  const replyToComment =
    replyTo && replyTo.packageId === selectedConversationId
      ? (commentById.get(replyTo.commentId) ?? null)
      : null;
  const addComment = useAddLeadershipComment(
    eventId,
    selectedConversationId ?? undefined,
  );
  // The thread calls the other side "Package Lead" for Lead Planners and
  // "Lead Planner" for Package Leads; both labels resolve to this one thread.
  const counterpartLabel =
    activeThread?.viewerRole === "PACKAGE_LEAD"
      ? "Lead Planner"
      : "Package Lead";
  const counterpartName =
    activeThread?.counterpart?.name ??
    (activeThread?.viewerRole === "PACKAGE_LEAD"
      ? "the Lead Planner"
      : "the Package Lead");
  const canWriteActive =
    (activeThread?.canPost ?? false) &&
    (activePackage ? !isArchived(activePackage) : false);
  const draft = selectedConversationId
    ? (drafts[selectedConversationId] ?? "")
    : "";

  const isLoading =
    workspace.isLoading ||
    eventTeam.isLoading ||
    (candidatePackages.length > 0 &&
      leadershipQueries.some((query) => query.isLoading) &&
      leadershipByPackageId.size === 0);
  const hasLeadershipError =
    candidatePackages.length > 0 &&
    leadershipByPackageId.size === 0 &&
    leadershipQueries.some((query) => query.isError);
  const isError = workspace.isError || hasLeadershipError;

  useEffect(() => {
    const thread = threadReference.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [selectedConversationId, threadComments.length]);

  function selectConversation(packageId: string) {
    setSelectedId(packageId);
    setReplyTo((current) =>
      current?.packageId === packageId ? current : null,
    );
  }

  function startReply(
    deliveryPackage: DeliveryPackage,
    comment: PackageCommentDto,
  ) {
    setSelectedId(deliveryPackage.id);
    setReplyTo({ packageId: deliveryPackage.id, commentId: comment.id });
  }

  async function submitMessage() {
    if (!activePackage || !selectedConversationId || !draft.trim()) return;
    if (draft.trim().length > 5000) {
      feedback.error(
        new Error("Message too long"),
        "Keep the message to 5,000 characters or fewer.",
      );
      return;
    }
    try {
      await addComment.mutateAsync({
        replyToCommentId: replyToComment?.id ?? null,
        body: draft.trim(),
      });
      setDrafts((current) => ({ ...current, [activePackage.id]: "" }));
      setReplyTo(null);
      feedback.success(`Message sent to ${counterpartName}`);
    } catch (error) {
      feedback.error(
        error,
        "Unable to post this message. Your draft is still here so you can retry.",
      );
    }
  }

  function unavailableCopy(reason: string | null): string {
    if (reason === "NO_PACKAGE_LEAD") {
      return "No Package Lead is assigned to this package yet. Messages unlock once a Package Lead is assigned.";
    }
    if (reason === "NO_LEAD_PLANNER") {
      return "This event has no Lead Planner yet. Messages unlock once a Lead Planner is assigned.";
    }
    return "This leadership thread is currently unavailable.";
  }

  const activeAttention = selectedConversationId
    ? (attentionByPackageId.get(selectedConversationId) ?? null)
    : null;
  const reviewBanner = useMemo(() => {
    if (!activePackage || !activeAttention) return null;
    switch (activeAttention.key) {
      case "blocked":
        return {
          title: "Blocked",
          detail:
            activePackage.healthReason?.trim() ||
            "Delivery is blocked. Review the blocked work in the package workspace.",
        };
      case "in-review":
        return {
          title: "In review with the Lead Planner",
          detail:
            "This package has been submitted. Confirm it or return it with required changes from the package workspace.",
        };
      case "changes-requested":
        return {
          title: "Changes requested",
          detail:
            activePackage.reviewFeedback?.trim() ||
            "The Lead Planner requested changes before this package can be confirmed.",
        };
      case "needs-attention":
        return {
          title: "Needs attention",
          detail:
            activePackage.healthReason?.trim() ||
            "This package needs attention before it can progress.",
        };
      default:
        return null;
    }
  }, [activePackage, activeAttention]);

  function retry() {
    void workspace.refetch();
    for (const query of leadershipQueries) void query.refetch();
  }

  return (
    <DesignShell active="messages">
      <section
        aria-label="Package conversations"
        className="w-full px-4 pb-10 pt-6 sm:px-6 lg:px-8 lg:pb-14"
      >
        <div
          className={cn(
            "flex min-h-[70svh] flex-col overflow-hidden rounded-xl border border-border bg-surface md:flex-row lg:h-[calc(100svh-12rem)] lg:min-h-[34rem]",
          )}
        >
          <aside
            aria-label="Conversations"
            className={cn(
              "flex w-full flex-col border-b border-border bg-surface md:h-full md:w-80 md:border-b-0 md:border-r lg:w-[22rem]",
              selectedConversationId ? "hidden md:flex" : "flex",
            )}
          >
            <div className={cn("border-b border-border p-4")}>
              <h1 className="font-sans text-2xl font-semibold text-foreground">
                Messages
              </h1>
              <div className={cn("relative mt-3")}>
                <Icon
                  name="SearchNormal"
                  size={15}
                  className={cn(
                    "pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-foreground-muted",
                  )}
                />
                <Input
                  aria-label="Search conversations"
                  className={cn("pl-9")}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search packages, people, messages"
                  value={search}
                />
              </div>
              <div className={cn("mt-2 flex gap-2")}>
                <button
                  aria-pressed={!attentionOnly}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    !attentionOnly
                      ? "border-transparent bg-primary text-primary-foreground"
                      : "border-border text-foreground-muted hover:text-foreground",
                  )}
                  onClick={() => setAttentionOnly(false)}
                  type="button"
                >
                  All
                </button>
                <button
                  aria-pressed={attentionOnly}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    attentionOnly
                      ? "border-transparent bg-primary text-primary-foreground"
                      : "border-border text-foreground-muted hover:text-foreground",
                  )}
                  onClick={() => setAttentionOnly(true)}
                  type="button"
                >
                  Needs attention (
                  {
                    conversations.filter(
                      (conversation) =>
                        attentionByPackageId.get(conversation.id) != null,
                    ).length
                  }
                  )
                </button>
              </div>
            </div>
            <div className={cn("min-h-0 flex-1 overflow-y-auto")}>
              {isLoading ? (
                <p className="p-4 text-sm text-foreground-muted">
                  Loading conversations…
                </p>
              ) : isError ? (
                <div className="p-4">
                  <InlineNotice
                    tone="risk"
                    title="Conversations could not be loaded"
                  >
                    <div
                      className={cn(
                        "mt-1 flex items-start justify-between gap-3",
                      )}
                    >
                      <p className={cn("text-xs text-foreground-muted")}>
                        Your work has not been changed. Retry when the
                        connection is available.
                      </p>
                      <MainButton
                        size="sm"
                        variant="outline"
                        onClick={retry}
                      >
                        Retry
                      </MainButton>
                    </div>
                  </InlineNotice>
                </div>
              ) : conversations.length === 0 ? (
                <p className="p-4 text-sm text-foreground-muted">
                  {(workspace.data?.packages ?? []).length > 0
                    ? "Leadership threads are private to the Lead Planner and each package's Package Lead."
                    : "Conversations will appear here"}
                </p>
              ) : visibleConversations.length === 0 ? (
                <p className="p-4 text-sm text-foreground-muted">
                  {attentionOnly
                    ? "No conversations need attention right now."
                    : `No conversations match “${search.trim()}”.`}
                </p>
              ) : (
                <ol className="divide-y divide-rule">
                  {visibleConversations.map((conversation) => {
                    const selected = conversation.id === selectedConversationId;
                    const attention = attentionByPackageId.get(conversation.id) ?? null;
                    return (
                      <li key={conversation.id}>
                        <button
                          aria-current={selected ? "true" : undefined}
                          aria-label={`Open ${conversation.name} conversation`}
                          className={cn(
                            "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors",
                            selected
                              ? "bg-surface-subtle"
                              : "hover:bg-surface-subtle/70",
                          )}
                          onClick={() => selectConversation(conversation.id)}
                          type="button"
                        >
                          <Avatar className={cn("size-10 shrink-0")}>
                            <AvatarFallback
                              className={cn("text-xs font-semibold")}
                            >
                              {counterpartInitials(conversation.counterpartName)}
                            </AvatarFallback>
                          </Avatar>
                          <span className={cn("min-w-0 flex-1")}>
                            <span className={cn("flex items-baseline gap-2")}>
                              <span
                                className={cn(
                                  "min-w-0 flex-1 truncate text-sm font-medium text-foreground",
                                )}
                              >
                                {conversation.name}
                              </span>
                              <span
                                className={cn(
                                  "shrink-0 font-mono text-xs text-foreground-muted",
                                )}
                              >
                                {conversation.latestAt
                                  ? formatConversationTime(conversation.latestAt)
                                  : conversation.packageCode}
                              </span>
                            </span>
                            <span
                              className={cn(
                                "mt-0.5 block truncate text-xs text-foreground-muted",
                              )}
                            >
                              {conversation.counterpartName ??
                                "Leadership thread"}
                            </span>
                            <span
                              className={cn(
                                "mt-0.5 block truncate text-xs text-foreground-muted",
                              )}
                            >
                              {attention ? (
                                <span
                                  className={cn(
                                    "font-semibold",
                                    attention.tone === "risk"
                                      ? "text-danger"
                                      : attention.tone === "info"
                                        ? "text-primary"
                                        : "text-warning",
                                  )}
                                >
                                  {attention.label} ·{" "}
                                </span>
                              ) : null}
                              {conversation.latestPreview}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </aside>

          <section
            aria-label={activePackage ? `${activePackage.name} leadership thread` : "Message thread"}
            className={cn(
              "min-w-0 flex-1 flex-col md:h-full",
              selectedConversationId ? "flex" : "hidden md:flex",
            )}
          >
            {!activePackage || !activeThread ? (
              <div className={cn("flex min-h-[50svh] flex-1 items-center justify-center p-6 md:min-h-0")}>
                <EmptyState
                  icon={<Icon name="Sms" size={20} />}
                  title="Welcome to Messages"
                  titleAs="h2"
                  description="Select a package conversation to read the leadership thread and reply."
                  className={cn("border-0 bg-transparent")}
                />
              </div>
            ) : (
              <>
                <header className={cn("border-b border-border px-4 py-3")}>
                  <div className={cn("flex items-center gap-3")}>
                    <MainButton
                      ariaLabel="Back to conversations"
                      isIconOnly
                      icon={<Icon name="ArrowLeft2" size={15} />}
                      size="icon"
                      variant="ghost"
                      className={cn("md:hidden")}
                      onClick={() => setSelectedId(null)}
                    />
                    <Avatar className={cn("size-7 shrink-0")}>
                      <AvatarFallback
                        className={cn("text-[10px] font-semibold")}
                      >
                        {counterpartInitials(
                          activeThread.counterpart?.name ?? null,
                        )}
                      </AvatarFallback>
                    </Avatar>
                    <span className={cn("min-w-0 flex-1")}>
                      <span className={cn("block truncate text-sm font-semibold text-foreground")}>
                        {activePackage.name}
                      </span>
                      <span className={cn("block truncate text-xs text-foreground-muted")}>
                        {counterpartName} · {counterpartLabel}
                      </span>
                    </span>
                    <Badge variant="outline">
                      {PACKAGE_STATUS_LABELS[activePackage.lifecycleStatus]}
                    </Badge>
                    <MainButton
                      className={cn("hidden shrink-0 px-0 sm:inline-flex")}
                      href={`/events/${eventId}/coordination/packages/${activePackage.id}`}
                      size="sm"
                      variant="link"
                    >
                      Open package
                    </MainButton>
                  </div>
                </header>

                {reviewBanner && activeAttention ? (
                  <div className={cn("border-b border-border px-4 py-3")}>
                    <InlineNotice
                      tone={activeAttention.tone}
                      title={reviewBanner.title}
                    >
                      <div
                        className={cn(
                          "mt-1 flex items-start justify-between gap-3",
                        )}
                      >
                        <p className={cn("text-xs text-foreground-muted")}>
                          {reviewBanner.detail}
                        </p>
                        <MainButton
                          className={cn("shrink-0 px-0")}
                          href={`/events/${eventId}/coordination/packages/${activePackage.id}`}
                          size="sm"
                          variant="link"
                        >
                          Open package
                        </MainButton>
                      </div>
                    </InlineNotice>
                  </div>
                ) : null}

                <div
                  ref={threadReference}
                  className={cn(
                    "max-h-[60svh] min-h-0 flex-1 overflow-y-auto px-4 py-4 md:max-h-none",
                  )}
                >
                  {threadComments.length === 0 ? (
                    <EmptyState
                      icon={<Icon name="Sms" size={20} />}
                      title="No leadership messages yet"
                      description={`Start the private thread between the Package Lead and the Lead Planner for ${activePackage.name}.`}
                      className={cn("border-0 bg-transparent")}
                    />
                  ) : (
                    <ol className={cn("space-y-4")}>
                      {threadComments.map((comment) => {
                        const author = comment.authorId
                          ? eventMemberByUserId.get(comment.authorId)
                          : undefined;
                        const parent = comment.replyToCommentId
                          ? commentById.get(comment.replyToCommentId)
                          : undefined;
                        return (
                          <MessageBubble
                            key={comment.id}
                            eventId={eventId ?? ""}
                            deliveryPackage={activePackage}
                            comment={comment}
                            authorName={author?.name ?? "Package collaborator"}
                            authorInitials={author?.initials ?? "—"}
                            isMine={comment.authorId === session?.user.id}
                            replyToBody={parent?.body ?? null}
                            isAuthor={comment.authorId === session?.user.id}
                            canWrite={canWriteActive}
                            onReply={(target) =>
                              startReply(activePackage, target)
                            }
                          />
                        );
                      })}
                    </ol>
                  )}
                </div>

                <footer className={cn("border-t border-border px-4 py-3")}>
                  {!canWriteActive ? (
                    <InlineNotice
                      tone="neutral"
                      title={
                        activePackage && isArchived(activePackage)
                          ? "Read-only package history"
                          : "Unavailable"
                      }
                    >
                      {activePackage && isArchived(activePackage)
                        ? "This package is archived. Its messages remain visible, but no new updates can be added."
                        : unavailableCopy(
                            activeThread.unavailableReason ?? null,
                          )}
                    </InlineNotice>
                  ) : (
                    <>
                      {replyToComment ? (
                        <InlineNotice tone="info" title="Replying to a message">
                          <div
                            className={cn(
                              "mt-1 flex items-start justify-between gap-3",
                            )}
                          >
                            <p className={cn("text-xs text-foreground-muted")}>
                              {replyToComment.body ??
                                "The original message is no longer visible."}
                            </p>
                            <MainButton
                              size="sm"
                              variant="ghost"
                              onClick={() => setReplyTo(null)}
                            >
                              Cancel reply
                            </MainButton>
                          </div>
                        </InlineNotice>
                      ) : null}
                      <div className={cn("mt-2 flex items-end gap-2")}>
                        <Textarea
                          aria-label={`Message ${counterpartName}`}
                          className={cn("min-h-20")}
                          maxLength={5000}
                          onChange={(event) =>
                            setDrafts((current) => ({
                              ...current,
                              [activePackage.id]: event.target.value,
                            }))
                          }
                          onKeyDown={(event) => {
                            if (event.key === "Enter" && !event.shiftKey) {
                              event.preventDefault();
                              void submitMessage();
                            }
                          }}
                          placeholder={`Message ${counterpartName}…`}
                          rows={2}
                          value={draft}
                        />
                        <MainButton
                          ariaLabel={`Send message to ${counterpartName}`}
                          isDisabled={
                            !draft.trim() ||
                            draft.trim().length > 5000 ||
                            addComment.isPending
                          }
                          isLoading={addComment.isPending}
                          icon={<Icon name="Send2" size={14} />}
                          isRightIconVisible={!addComment.isPending}
                          onClick={() => void submitMessage()}
                        >
                          Send
                        </MainButton>
                      </div>
                      <p className={cn("mt-1 text-xs text-foreground-muted")}>
                        {draft.length.toLocaleString()} / 5,000 characters ·
                        Enter sends, Shift + Enter adds a line · Notifies{" "}
                        {counterpartName}
                      </p>
                    </>
                  )}
                </footer>
              </>
            )}
          </section>
        </div>
      </section>
    </DesignShell>
  );
}
