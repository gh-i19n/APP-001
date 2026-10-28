"use client";

import {
  useAddLeadershipComment,
  useAddTeamComment,
  useDeleteLeadershipComment,
  useDeleteTeamComment,
  useEditLeadershipComment,
  useEditTeamComment,
} from "@/features/collaboration/hooks/use-collaboration";
import type { CollaborationService } from "@/features/collaboration/services/collaboration.service";
import {
  buildThreadConversations,
  filterThreadConversations,
  formatConversationTime,
  formatMessageTime,
  packageAttention,
  resolveSelectedConversationId,
  sortThreadComments,
} from "@/features/collaboration/utilities/messages-model";
import { useCoordinationCommercialWorkspace } from "@/features/delivery-packages/hooks/use-planning";
import { PACKAGE_STATUS_LABELS } from "@/features/delivery-packages/utilities/planner-language";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import {
  useEventAuthorization,
  useEventTeamMembers,
} from "@/features/event-workspace/hooks/use-planner-event";

import {
  container,
  dependencies,
} from "@/infrastructure/services/dependencies";
import { feedback } from "@/infrastructure/services/feedback";
import { useSession } from "@/infrastructure/session/index";
import type {
  MessageThread,
  PackageCommentDto,
  PackageLeadershipDto,
  PackageTeamDto,
} from "@eventorch/api/contracts/collaboration";
import type { DeliveryPackage } from "@eventorch/api/contracts/coordination-commercial";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { cn } from "@eventorch/ui/lib/utils";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import { MemberAvatar } from "@eventorch/ui/components/member-avatar";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import { TextInput } from "@eventorch/ui/components/form-controls";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useQueries } from "@tanstack/react-query";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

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

interface EditInput {
  readonly commentId: string;
  readonly expectedVersion: number;
  readonly body: string;
}

interface DeleteInput {
  readonly commentId: string;
  readonly expectedVersion: number;
}

function MessageBubble({
  comment,
  authorName,
  authorInitials,
  isMine,
  replyToBody,
  isAuthor,
  canWrite,
  editPending,
  deletePending,
  onSaveEdit,
  onConfirmDelete,
  onReply,
}: {
  readonly comment: PackageCommentDto;
  readonly authorName: string;
  readonly authorInitials: string;
  readonly isMine: boolean;
  readonly replyToBody: string | null;
  readonly isAuthor: boolean;
  readonly canWrite: boolean;
  readonly editPending: boolean;
  readonly deletePending: boolean;
  readonly onSaveEdit: (input: EditInput) => Promise<unknown>;
  readonly onConfirmDelete: (input: DeleteInput) => Promise<unknown>;
  readonly onReply: (comment: PackageCommentDto) => void;
}) {
  const viewerTime = useViewerDateTimeContext();
  const [editing, setEditing] = useState(false);
  const [editBody, setEditBody] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  async function saveEdit() {
    if (!editBody.trim()) return;
    try {
      await onSaveEdit({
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
      await onConfirmDelete({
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
            "rounded-full border border-border bg-surface-subtle px-3 py-1 text-xs font-light italic text-foreground-muted",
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
        <MemberAvatar
          className={cn("size-7 shrink-0")}
          decorative
          fallbackClassName="text-[10px] font-semibold"
          initials={authorInitials}
          name={authorName}
        />
      ) : null}
      <div className={cn("min-w-0 max-w-[88%] sm:max-w-[76%]")}>
        <p
          className={cn(
            "mb-1 text-xs text-foreground-muted",
            isMine ? "text-right" : "text-left",
          )}
        >
          {isMine ? "You" : authorName} ·{" "}
          {formatMessageTime(comment.createdAt, viewerTime)}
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
                  ? "border-primary-foreground/50 text-primary-foreground opacity-90"
                  : "border-border text-foreground-muted",
              )}
            >
              Replying to: {replyToBody}
            </p>
          ) : null}
          {editing ? (
            <div className={cn("space-y-2")}>
              <TextAreaInput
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
                <ActionButton
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditing(false);
                    setEditBody("");
                  }}
                >
                  Cancel
                </ActionButton>
                <ActionButton
                  type="button"
                  isDisabled={!editBody.trim() || editPending}
                  isLoading={editPending}
                  size="sm"
                  onClick={() => void saveEdit()}
                >
                  Save
                </ActionButton>
              </div>
            </div>
          ) : (
            <p
              className={cn(
                "whitespace-pre-wrap",
                isMine ? "text-primary-foreground" : undefined,
              )}
            >
              {comment.body}
            </p>
          )}
        </div>
        <div
          className={cn(
            "mt-1 flex items-center gap-3 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 max-md:opacity-100",
            isMine ? "justify-end" : "justify-start",
          )}
        >
          {canWrite ? (
            <ActionButton
              type="button"
              className={cn("h-auto px-0 py-0 text-xs")}
              size="sm"
              variant="link"
              onClick={() => onReply(comment)}
            >
              Reply
            </ActionButton>
          ) : null}
          {isAuthor && canWrite ? (
            <span className={cn("flex items-center gap-1")}>
              <ActionButton
                type="button"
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
              <ActionButton
                type="button"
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
          if (!open && !deletePending) setConfirmingDelete(false);
        }}
      >
        <div className={cn("flex justify-end gap-2")}>
          <ActionButton
            type="button"
            isDisabled={deletePending}
            variant="ghost"
            onClick={() => setConfirmingDelete(false)}
          >
            Keep message
          </ActionButton>
          <ActionButton
            type="button"
            isDisabled={deletePending}
            isLoading={deletePending}
            variant="destructive"
            onClick={() => void confirmDelete()}
          >
            Remove message
          </ActionButton>
        </div>
      </AppDialog>
    </li>
  );
}

/**
 * Package conversations with a role-aware thread switch. Each delivery
 * package holds two durable threads — package team and leadership — and the
 * switch renders only for the active assigned Package Lead. Everyone else
 * opens directly into the single thread they may access.
 */
export function MessagesView() {
  const viewerTime = useViewerDateTimeContext();
  const params = useParams<{ readonly eventId?: string }>();
  const searchParams = useSearchParams();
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
  const isLeadPlanner =
    authorization.data?.myEventRole === "LEAD_PLANNER" ||
    (authorization.data?.leadPlannerId != null &&
      authorization.data.leadPlannerId === session?.user.id);

  const packages = useMemo(
    () =>
      (workspace.data?.packages ?? []).filter(
        (deliveryPackage) => deliveryPackage.lifecycleStatus !== "CANCELLED",
      ),
    [workspace.data?.packages],
  );
  const packageById = useMemo(
    () => new Map(packages.map((item) => [item.id, item])),
    [packages],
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
  const teamQueries = useQueries({
    queries: packages.map((deliveryPackage) => {
      // The Lead Planner never loads the team thread — not even when
      // assigned to the team. Everyone else loads it only for packages whose
      // team carries them; the server still enforces every request.
      const member =
        !isLeadPlanner &&
        deliveryPackage.packageTeam.some(
          (packageMember) => packageMember.teamMemberId === currentTeamMemberId,
        );
      return {
        queryKey: collaborationQueryKeys.collaboration.packageTeam(
          eventId ?? "",
          deliveryPackage.id,
        ),
        queryFn: () =>
          collaborationService.getPackageTeam(eventId!, deliveryPackage.id),
        enabled: Boolean(eventId && member),
        refetchInterval: 60_000,
        staleTime: 30_000,
      };
    }),
  });
  const leadershipQueries = useQueries({
    queries: packages.map((deliveryPackage) => {
      // Only the Lead Planner and each package's accountable lead may load
      // the leadership thread; the server still enforces every request.
      const lead =
        isLeadPlanner ||
        deliveryPackage.packageTeam.some(
          (packageMember) =>
            packageMember.teamMemberId === currentTeamMemberId &&
            packageMember.role === "ACCOUNTABLE",
        );
      return {
        queryKey: collaborationQueryKeys.collaboration.packageLeadership(
          eventId ?? "",
          deliveryPackage.id,
        ),
        queryFn: () =>
          collaborationService.getPackageLeadership(
            eventId!,
            deliveryPackage.id,
          ),
        enabled: Boolean(eventId && lead),
        refetchInterval: 60_000,
        staleTime: 30_000,
      };
    }),
  });

  const threadsByPackageId = useMemo(() => {
    const entries: [
      string,
      {
        readonly team: {
          readonly comments: readonly PackageCommentDto[];
          readonly viewerPackageRole: string | null;
          readonly canPost: boolean;
        } | null;
        readonly leadership: {
          readonly comments: readonly PackageCommentDto[];
          readonly counterpartName: string | null;
          readonly viewerRole: "LEAD_PLANNER" | "PACKAGE_LEAD";
          readonly canPost: boolean;
          readonly unavailableReason:
            | "NO_PACKAGE_LEAD"
            | "NO_LEAD_PLANNER"
            | "READ_ONLY"
            | null;
        } | null;
      },
    ][] = [];
    packages.forEach((deliveryPackage, index) => {
      const team: PackageTeamDto | null = teamQueries[index]?.data ?? null;
      const leadership: PackageLeadershipDto | null =
        leadershipQueries[index]?.data ?? null;
      if (team || leadership) {
        entries.push([
          deliveryPackage.id,
          {
            team: team
              ? {
                  comments: team.comments,
                  viewerPackageRole: team.viewerPackageRole,
                  canPost: team.canPost,
                }
              : null,
            leadership: leadership
              ? {
                  comments: leadership.comments,
                  counterpartName: leadership.counterpart?.name ?? null,
                  viewerRole: leadership.viewerRole,
                  canPost: leadership.canPost,
                  unavailableReason: leadership.unavailableReason,
                }
              : null,
          },
        ]);
      }
    });
    return new Map(entries);
  }, [packages, teamQueries, leadershipQueries]);

  const conversations = useMemo(
    () =>
      buildThreadConversations({
        packages: packages.filter((deliveryPackage) =>
          threadsByPackageId.has(deliveryPackage.id),
        ),
        threadsByPackageId,
      }),
    [packages, threadsByPackageId],
  );

  const attentionByPackageId = useMemo(() => {
    const entries = packages.map((deliveryPackage) => {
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
  }, [packages]);

  const [selectedId, setSelectedId] = useState<string | null>(
    searchParams.get("package"),
  );
  const [search, setSearch] = useState("");
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [thread, setThread] = useState<MessageThread>("PACKAGE_TEAM");
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({});
  const [replyTo, setReplyTo] = useState<{
    readonly packageId: string;
    readonly thread: MessageThread;
    readonly commentId: string;
  } | null>(null);
  const threadReference = useRef<HTMLDivElement | null>(null);

  const visibleConversations = useMemo(() => {
    const searched = filterThreadConversations(conversations, search);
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
  const activeThreads = selectedConversationId
    ? (threadsByPackageId.get(selectedConversationId) ?? null)
    : null;
  // The switch renders only for the active assigned Package Lead, who sees
  // both threads. Everyone else opens directly into their single thread.
  const showThreadSwitch =
    activeThreads?.team?.viewerPackageRole === "ACCOUNTABLE" &&
    activeThreads?.leadership != null;
  const activeThread: MessageThread = showThreadSwitch
    ? thread
    : activeThreads?.leadership
      ? "LEADERSHIP"
      : "PACKAGE_TEAM";
  const activeTeam =
    activeThread === "PACKAGE_TEAM" ? activeThreads?.team : null;
  const activeLeadership =
    activeThread === "LEADERSHIP" ? activeThreads?.leadership : null;
  const threadComments = useMemo(
    () =>
      sortThreadComments(
        (activeThread === "PACKAGE_TEAM"
          ? activeTeam?.comments
          : activeLeadership?.comments) ?? [],
      ),
    [activeThread, activeTeam, activeLeadership],
  );
  const commentById = useMemo(() => {
    const entries = threadComments.map(
      (comment) => [comment.id, comment] as const,
    );
    return new Map(entries);
  }, [threadComments]);
  const replyToComment =
    replyTo &&
    replyTo.packageId === selectedConversationId &&
    replyTo.thread === activeThread
      ? (commentById.get(replyTo.commentId) ?? null)
      : null;

  const addTeam = useAddTeamComment(
    eventId,
    selectedConversationId ?? undefined,
  );
  const addLeadership = useAddLeadershipComment(
    eventId,
    selectedConversationId ?? undefined,
  );
  const editTeam = useEditTeamComment(
    eventId,
    selectedConversationId ?? undefined,
  );
  const editLeadership = useEditLeadershipComment(
    eventId,
    selectedConversationId ?? undefined,
  );
  const deleteTeam = useDeleteTeamComment(
    eventId,
    selectedConversationId ?? undefined,
  );
  const deleteLeadership = useDeleteLeadershipComment(
    eventId,
    selectedConversationId ?? undefined,
  );
  const addComment = activeThread === "PACKAGE_TEAM" ? addTeam : addLeadership;
  const editComment =
    activeThread === "PACKAGE_TEAM" ? editTeam : editLeadership;
  const deleteComment =
    activeThread === "PACKAGE_TEAM" ? deleteTeam : deleteLeadership;

  // The thread calls the other side "Package Lead" for Lead Planners and
  // "Lead Planner" for Package Leads; both labels resolve to one thread.
  const counterpartLabel =
    activeLeadership?.viewerRole === "PACKAGE_LEAD"
      ? "Lead Planner"
      : "Package Lead";
  const counterpartName =
    activeLeadership?.counterpartName ??
    (activeLeadership?.viewerRole === "PACKAGE_LEAD"
      ? "the Lead Planner"
      : "the Package Lead");
  const canWriteActive =
    (activeThread === "PACKAGE_TEAM"
      ? (activeTeam?.canPost ?? false)
      : (activeLeadership?.canPost ?? false)) &&
    (activePackage ? !isArchived(activePackage) : false);
  const draftKey = selectedConversationId
    ? `${selectedConversationId}:${activeThread}`
    : null;
  const draft = draftKey ? (drafts[draftKey] ?? "") : "";

  const isLoading =
    workspace.isLoading ||
    eventTeam.isLoading ||
    (packages.length > 0 &&
      [...teamQueries, ...leadershipQueries].some((query) => query.isLoading) &&
      threadsByPackageId.size === 0);
  const hasThreadError =
    packages.length > 0 &&
    threadsByPackageId.size === 0 &&
    [...teamQueries, ...leadershipQueries].some((query) => query.isError);
  const isError = workspace.isError || hasThreadError;

  useEffect(() => {
    const threadElement = threadReference.current;
    if (threadElement) threadElement.scrollTop = threadElement.scrollHeight;
  }, [selectedConversationId, activeThread, threadComments.length]);

  function selectConversation(packageId: string) {
    setSelectedId(packageId);
    setThread("PACKAGE_TEAM");
    setReplyTo((current) =>
      current?.packageId === packageId ? current : null,
    );
  }

  function startReply(
    deliveryPackage: DeliveryPackage,
    comment: PackageCommentDto,
  ) {
    setSelectedId(deliveryPackage.id);
    setReplyTo({
      packageId: deliveryPackage.id,
      thread: activeThread,
      commentId: comment.id,
    });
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
      setDrafts((current) =>
        draftKey ? { ...current, [draftKey]: "" } : current,
      );
      setReplyTo(null);
      feedback.success(
        activeThread === "PACKAGE_TEAM"
          ? "Message posted"
          : `Message sent to ${counterpartName}`,
      );
    } catch (error) {
      feedback.error(
        error,
        "Unable to post this message. Your draft is still here so you can retry.",
      );
    }
  }

  function unavailableCopy(): string {
    if (activeThread === "LEADERSHIP") {
      const reason = activeLeadership?.unavailableReason ?? null;
      if (reason === "NO_PACKAGE_LEAD") {
        return "No Package Lead is assigned to this package yet. Messages unlock once a Package Lead is assigned.";
      }
      if (reason === "NO_LEAD_PLANNER") {
        return "This event has no Lead Planner yet. Messages unlock once a Lead Planner is assigned.";
      }
      return "This leadership thread is currently unavailable.";
    }
    return "Package team discussion is read-only for your role.";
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
    for (const query of teamQueries) void query.refetch();
    for (const query of leadershipQueries) void query.refetch();
  }

  return (
    <DesignShell active="messages" fillWorkspaceHeight>
      <PageContainer
        as="section"
        aria-label="Package conversations"
        className="flex h-full min-h-0 flex-col py-4 sm:py-6"
      >
        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-surface md:flex-row",
          )}
        >
          <aside
            aria-label="Conversations"
            className={cn(
              "flex h-full min-h-0 w-full flex-col border-b border-border bg-surface md:w-80 md:border-b-0 md:border-r lg:w-[22rem]",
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
                <TextInput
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
                    tone="danger"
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
                      <ActionButton
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={retry}
                      >
                        Retry
                      </ActionButton>
                    </div>
                  </InlineNotice>
                </div>
              ) : conversations.length === 0 ? (
                <p className="p-4 text-sm text-foreground-muted">
                  {(workspace.data?.packages ?? []).some(
                    (deliveryPackage) =>
                      deliveryPackage.lifecycleStatus !== "CANCELLED",
                  )
                    ? "No conversations are available to you yet. Package threads open to each package's team, and leadership threads to the Lead Planner and Package Lead."
                    : "There are no active package conversations. Archived package discussions are retained as history and do not appear in Messages."}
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
                    const attention =
                      attentionByPackageId.get(conversation.id) ?? null;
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
                          <MemberAvatar
                            className={cn("size-10 shrink-0")}
                            decorative
                            fallbackClassName="text-xs font-semibold"
                            initials={counterpartInitials(
                              conversation.counterpartName,
                            )}
                            name={
                              conversation.counterpartName ?? "Conversation"
                            }
                          />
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
                                  ? formatConversationTime(
                                      conversation.latestAt,
                                      new Date(),
                                      viewerTime,
                                    )
                                  : conversation.packageCode}
                              </span>
                            </span>
                            <span
                              className={cn(
                                "mt-0.5 block truncate text-xs text-foreground-muted",
                              )}
                            >
                              {conversation.counterpartName ?? "Package team"}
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
            aria-label={
              activePackage ? `${activePackage.name} thread` : "Message thread"
            }
            className={cn(
              "flex h-full min-h-0 min-w-0 flex-1 flex-col",
              selectedConversationId ? "flex" : "hidden md:flex",
            )}
          >
            {!activePackage || !activeThreads ? (
              <div
                className={cn(
                  "flex min-h-[50svh] flex-1 items-center justify-center p-6 md:min-h-0",
                )}
              >
                <EmptyState
                  icon={<Icon name="Sms" size={20} />}
                  title="Welcome to Messages"
                  titleAs="h2"
                  description="Select a package conversation to read the thread and reply."
                  className={cn("border-0 bg-transparent")}
                />
              </div>
            ) : (
              <>
                <header className={cn("border-b border-border px-4 py-3")}>
                  <div className={cn("flex items-center gap-3")}>
                    <ActionButton
                      type="button"
                      ariaLabel="Back to conversations"
                      isIconOnly
                      icon={<Icon name="ArrowLeft2" size={15} />}
                      size="icon"
                      variant="ghost"
                      className={cn("md:hidden")}
                      onClick={() => setSelectedId(null)}
                    />
                    <MemberAvatar
                      className={cn("size-7 shrink-0")}
                      decorative
                      fallbackClassName="text-[10px] font-semibold"
                      initials={
                        activeThread === "PACKAGE_TEAM"
                          ? "TM"
                          : counterpartInitials(
                              activeLeadership?.counterpartName ?? null,
                            )
                      }
                      name={activeLeadership?.counterpartName ?? "Team"}
                    />
                    <span className={cn("min-w-0 flex-1")}>
                      <span
                        className={cn(
                          "block truncate text-sm font-semibold text-foreground",
                        )}
                      >
                        {activePackage.name}
                      </span>
                      <span
                        className={cn(
                          "block truncate text-xs text-foreground-muted",
                        )}
                      >
                        {activeThread === "PACKAGE_TEAM"
                          ? "Package team"
                          : `${counterpartName} · ${counterpartLabel}`}
                      </span>
                    </span>
                    <StatusPill variant="outline">
                      {PACKAGE_STATUS_LABELS[activePackage.lifecycleStatus]}
                    </StatusPill>
                    <ActionButton
                      type="button"
                      className={cn("hidden shrink-0 px-0 sm:inline-flex")}
                      href={`/events/${eventId}/coordination/packages/${activePackage.id}`}
                      size="sm"
                      variant="link"
                    >
                      Open package
                    </ActionButton>
                  </div>
                </header>

                {showThreadSwitch ? (
                  <div
                    aria-label="Thread"
                    className={cn("flex gap-4 border-b border-border px-4")}
                    role="tablist"
                  >
                    {(
                      [
                        { id: "PACKAGE_TEAM", label: "Package team" },
                        { id: "LEADERSHIP", label: "Lead Planner" },
                      ] as const
                    ).map((tab) => (
                      <button
                        aria-selected={activeThread === tab.id}
                        key={tab.id}
                        className={cn(
                          "-mb-px border-b-2 px-1 py-2 text-xs font-medium transition-colors",
                          activeThread === tab.id
                            ? "border-primary text-foreground"
                            : "border-transparent text-foreground-muted hover:text-foreground",
                        )}
                        onClick={() => setThread(tab.id)}
                        role="tab"
                        type="button"
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                ) : null}

                {reviewBanner && activeAttention ? (
                  <div className={cn("border-b border-border px-4 py-3")}>
                    <InlineNotice
                      tone={
                        activeAttention.tone === "warn"
                          ? "warning"
                          : activeAttention.tone === "risk"
                            ? "danger"
                            : "info"
                      }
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
                        <ActionButton
                          type="button"
                          className={cn("shrink-0 px-0")}
                          href={`/events/${eventId}/coordination/packages/${activePackage.id}`}
                          size="sm"
                          variant="link"
                        >
                          Open package
                        </ActionButton>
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
                      title={
                        activeThread === "PACKAGE_TEAM"
                          ? "No team messages yet"
                          : "No leadership messages yet"
                      }
                      description={
                        activeThread === "PACKAGE_TEAM"
                          ? `Start the ${activePackage.name} package team thread.`
                          : `Start the private thread between the Package Lead and the Lead Planner for ${activePackage.name}.`
                      }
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
                            comment={comment}
                            authorName={author?.name ?? "Package collaborator"}
                            authorInitials={author?.initials ?? "—"}
                            isMine={comment.authorId === session?.user.id}
                            replyToBody={parent?.body ?? null}
                            isAuthor={comment.authorId === session?.user.id}
                            canWrite={canWriteActive}
                            editPending={editComment.isPending}
                            deletePending={deleteComment.isPending}
                            onSaveEdit={(input) =>
                              editComment.mutateAsync(input)
                            }
                            onConfirmDelete={(input) =>
                              deleteComment.mutateAsync(input)
                            }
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
                      tone="info"
                      title={
                        activePackage && isArchived(activePackage)
                          ? "Read-only package history"
                          : "Unavailable"
                      }
                    >
                      {activePackage && isArchived(activePackage)
                        ? "This package is archived. Its messages remain visible, but no new updates can be added."
                        : activeThread === "PACKAGE_TEAM"
                          ? "Package team discussion is read-only for your role."
                          : unavailableCopy()}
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
                            <ActionButton
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setReplyTo(null)}
                            >
                              Cancel reply
                            </ActionButton>
                          </div>
                        </InlineNotice>
                      ) : null}
                      <div className={cn("mt-2 flex items-end gap-2")}>
                        <TextAreaInput
                          aria-label={
                            activeThread === "PACKAGE_TEAM"
                              ? `Message the ${activePackage.name} package team`
                              : `Message ${counterpartName}`
                          }
                          className={cn("min-h-20")}
                          maxLength={5000}
                          onChange={(event) =>
                            setDrafts((current) =>
                              draftKey
                                ? { ...current, [draftKey]: event.target.value }
                                : current,
                            )
                          }
                          onKeyDown={(event) => {
                            if (event.key === "Enter" && !event.shiftKey) {
                              event.preventDefault();
                              void submitMessage();
                            }
                          }}
                          placeholder={
                            activeThread === "PACKAGE_TEAM"
                              ? `Message the ${activePackage.name} package team…`
                              : `Message ${counterpartName}…`
                          }
                          rows={2}
                          value={draft}
                        />
                        <ActionButton
                          type="button"
                          ariaLabel={
                            activeThread === "PACKAGE_TEAM"
                              ? `Send message to the ${activePackage.name} package team`
                              : `Send message to ${counterpartName}`
                          }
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
                        </ActionButton>
                      </div>
                      <p className={cn("mt-1 text-xs text-foreground-muted")}>
                        {draft.length.toLocaleString()} / 5,000 characters ·
                        Enter sends, Shift + Enter adds a line ·{" "}
                        {activeThread === "PACKAGE_TEAM"
                          ? "Notifies the package team"
                          : `Notifies ${counterpartName}`}
                      </p>
                    </>
                  )}
                </footer>
              </>
            )}
          </section>
        </div>
      </PageContainer>
    </DesignShell>
  );
}

import { collaborationQueryKeys } from "@/features/collaboration/services/query-keys";
