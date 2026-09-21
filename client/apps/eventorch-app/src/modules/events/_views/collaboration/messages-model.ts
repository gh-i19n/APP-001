import type {
  LeadershipViewerRole,
  MessageThread,
} from "../../types/collaboration";

export interface ThreadPackageInput {
  readonly id: string;
  readonly name: string;
  readonly packageCode: string;
}

export interface ThreadCommentInput {
  readonly id: string;
  readonly body: string | null;
  readonly createdAt: string;
  readonly deletedAt: string | null;
}

export interface AccessibleThreadInput {
  readonly comments: readonly ThreadCommentInput[];
}

export interface AccessibleLeadershipInput extends AccessibleThreadInput {
  readonly counterpartName: string | null;
  readonly viewerRole: LeadershipViewerRole;
}

export interface AccessibleTeamInput extends AccessibleThreadInput {
  readonly viewerPackageRole: string | null;
}

export interface AccessibleThreads {
  readonly team: AccessibleTeamInput | null;
  readonly leadership: AccessibleLeadershipInput | null;
}

export interface ThreadConversation {
  readonly id: string;
  readonly name: string;
  readonly packageCode: string;
  readonly counterpartName: string | null;
  readonly viewerRole: LeadershipViewerRole | null;
  readonly viewerPackageRole: string | null;
  readonly hasTeamThread: boolean;
  readonly hasLeadershipThread: boolean;
  readonly messageCount: number;
  readonly latestAt: string | null;
  readonly latestThread: MessageThread | null;
  readonly latestPreview: string;
  readonly searchText: string;
}

/** Collapses whitespace and truncates a conversation-list preview. */
export function messagePreview(
  body: string | null | undefined,
  deletedAt: string | null | undefined,
  maxLength = 120,
): string {
  if (deletedAt) return "Message removed";
  const normalized = (body ?? "").replace(/\s+/g, " ").trim();
  if (!normalized) return "No message text";
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}

function latestComment(
  comments: readonly ThreadCommentInput[],
): ThreadCommentInput | null {
  const [latest] = [...comments].sort((left, right) => {
    if (left.createdAt !== right.createdAt) {
      return right.createdAt.localeCompare(left.createdAt);
    }
    return right.id.localeCompare(left.id);
  });
  return latest ?? null;
}

/**
 * Builds one conversation per package from the threads the caller may
 * access. Preview, latest activity, counts, and search text derive only from
 * those threads — inaccessible threads never contribute metadata.
 */
export function buildThreadConversations({
  packages,
  threadsByPackageId,
}: {
  readonly packages: readonly ThreadPackageInput[];
  readonly threadsByPackageId: ReadonlyMap<string, AccessibleThreads>;
}): readonly ThreadConversation[] {
  return [...packages]
    .map((deliveryPackage) => {
      const threads = threadsByPackageId.get(deliveryPackage.id);
      const teamLatest = threads?.team
        ? latestComment(threads.team.comments)
        : null;
      const leadershipLatest = threads?.leadership
        ? latestComment(threads.leadership.comments)
        : null;
      const latest =
        teamLatest && leadershipLatest
          ? leadershipLatest.createdAt.localeCompare(teamLatest.createdAt) >= 0
            ? { comment: leadershipLatest, thread: "LEADERSHIP" as const }
            : { comment: teamLatest, thread: "PACKAGE_TEAM" as const }
          : leadershipLatest
            ? { comment: leadershipLatest, thread: "LEADERSHIP" as const }
            : teamLatest
              ? { comment: teamLatest, thread: "PACKAGE_TEAM" as const }
              : null;
      const counterpartName = threads?.leadership?.counterpartName ?? null;

      return {
        id: deliveryPackage.id,
        name: deliveryPackage.name,
        packageCode: deliveryPackage.packageCode,
        counterpartName,
        viewerRole: threads?.leadership?.viewerRole ?? null,
        viewerPackageRole: threads?.team?.viewerPackageRole ?? null,
        hasTeamThread: threads?.team != null,
        hasLeadershipThread: threads?.leadership != null,
        messageCount:
          (threads?.team?.comments.length ?? 0) +
          (threads?.leadership?.comments.length ?? 0),
        latestAt: latest?.comment.createdAt ?? null,
        latestThread: latest?.thread ?? null,
        latestPreview: latest
          ? messagePreview(latest.comment.body, latest.comment.deletedAt)
          : "No messages yet",
        searchText:
          `${deliveryPackage.name} ${deliveryPackage.packageCode} ${counterpartName ?? ""} ${teamLatest?.body ?? ""} ${leadershipLatest?.body ?? ""}`.toLowerCase(),
      };
    })
    .sort((left, right) => {
      if (left.latestAt && right.latestAt && left.latestAt !== right.latestAt) {
        return right.latestAt.localeCompare(left.latestAt);
      }
      if ((left.latestAt ?? null) !== (right.latestAt ?? null)) {
        return left.latestAt ? -1 : 1;
      }
      return left.name.localeCompare(right.name);
    });
}

/** Matches a conversation against package, counterpart, or message text. */
export function filterThreadConversations(
  conversations: readonly ThreadConversation[],
  query: string,
): readonly ThreadConversation[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return conversations;
  return conversations.filter((conversation) =>
    conversation.searchText.includes(normalized),
  );
}

/** Keeps a valid conversation selection and otherwise leaves none selected. */
export function resolveSelectedConversationId(
  conversations: readonly ThreadConversation[],
  selectedId: string | null,
): string | null {
  if (selectedId && conversations.some((item) => item.id === selectedId)) {
    return selectedId;
  }
  return null;
}

/** Orders one thread oldest-first for chat reading order. */
export function sortThreadComments<T extends ThreadCommentInput>(
  comments: readonly T[],
): readonly T[] {
  return [...comments].sort((left, right) => {
    if (left.createdAt !== right.createdAt) {
      return left.createdAt.localeCompare(right.createdAt);
    }
    return left.id.localeCompare(right.id);
  });
}

/**
 * Shows clock time for today’s activity and a compact date otherwise. The
 * caller supplies `now` so the boundary is deterministic in tests.
 */
export function formatConversationTime(value: string, now: Date = new Date()): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  if (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  ) {
    return new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(date);
  }
  if (date.getFullYear() === now.getFullYear()) {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
    }).format(date);
  }
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

/** Formats a full timestamp for an individual chat message. */
export function formatMessageTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export interface PackageAttentionInput {
  readonly lifecycleStatus: string;
  readonly health: string;
  readonly hasReviewFeedback: boolean;
  readonly hasBlockedTask: boolean;
}

export interface PackageAttention {
  readonly key: "blocked" | "in-review" | "changes-requested" | "needs-attention";
  readonly label: string;
  readonly tone: "risk" | "info" | "warn";
}

/**
 * Derives a cross-package attention flag from real package state — never from
 * fabricated unread counts. Blocked work outranks review state.
 */
export function packageAttention(
  input: PackageAttentionInput,
): PackageAttention | null {
  if (
    input.lifecycleStatus === "CANCELLED" ||
    input.lifecycleStatus === "CLOSED"
  ) {
    return null;
  }
  if (input.health === "BLOCKED" || input.hasBlockedTask) {
    return { key: "blocked", label: "Blocked", tone: "risk" };
  }
  if (input.lifecycleStatus === "PLANNED") {
    return { key: "in-review", label: "In review", tone: "info" };
  }
  if (input.lifecycleStatus === "DRAFT" && input.hasReviewFeedback) {
    return { key: "changes-requested", label: "Changes requested", tone: "warn" };
  }
  if (input.health === "AT_RISK") {
    return { key: "needs-attention", label: "Needs attention", tone: "warn" };
  }
  return null;
}
