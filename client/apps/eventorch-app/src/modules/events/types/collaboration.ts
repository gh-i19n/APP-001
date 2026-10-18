export interface TaskDto {
  readonly id: string;
  readonly eventId: string;
  readonly conversationId: string | null;
  readonly contextType: string;
  readonly contextId: string;
  readonly parentContextType: string | null;
  readonly parentContextId: string | null;
  readonly itemType: string;
  readonly stage: string | null;
  readonly title: string;
  readonly description: string | null;
  readonly status: string;
  readonly blockedReason: string | null;
  readonly priority: string;
  readonly assignedTo: string | null;
  readonly assignedPackageMemberId: string | null;
  readonly reportedBy: string | null;
  readonly dueDate: string | null;
  /** Server evaluation in the owning event's timezone. */
  readonly overdue?: boolean;
  /** False when the event timezone is missing or invalid. */
  readonly deadlineStatusAvailable?: boolean;
  readonly completedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly version: number;
}

/** Same shape as TaskDto, plus the owning event's identity — backs the org-wide "your open items" view on the Events list. */
export interface OrgTaskDto extends TaskDto {
  readonly eventName: string | null;
  readonly eventSlug: string | null;
  readonly eventStatus: string | null;
}

/**
 * A clarification/conflict PlanningIssue, read-only summary shape, enriched
 * with its event's identity — backs the org-wide "needs attention"
 * (unassigned) and "open items" (assigned to me) widgets on the Events list.
 */
export interface OrgPlanningIssueDto {
  readonly id: string;
  readonly eventId: string;
  readonly eventName: string | null;
  readonly eventSlug: string | null;
  readonly eventStatus: string | null;
  readonly question: string;
  readonly reason: string | null;
  readonly severity: string;
  readonly status: string;
  readonly assignedTo: string | null;
  readonly dueDate: string | null;
  readonly overdue?: boolean;
  readonly deadlineStatusAvailable?: boolean;
  readonly createdAt: string;
}

export interface CreateTaskPayload {
  readonly title: string;
  readonly description?: string | null;
  readonly stage?: string | null;
  readonly assignedTo?: string | null;
  readonly dueDate?: string | null;
  readonly priority?: string | null;
}

export interface UpdateTaskPayload {
  readonly taskId: string;
  readonly expectedVersion?: number;
  readonly title?: string;
  readonly description?: string | null;
  readonly stage?: string | null;
  readonly status?: string;
  readonly blockedReason?: string | null;
  readonly assignedTo?: string | null;
  /** Exact package-team responsibility used when updating a package task. */
  readonly assignedPackageMemberId?: string | null;
  readonly clearAssignedTo?: boolean;
  readonly dueDate?: string | null;
  readonly clearDueDate?: boolean;
  readonly priority?: string | null;
}

export interface WorkCommentDto {
  readonly id: string;
  readonly eventId: string;
  readonly conversationId: string;
  readonly authorId: string;
  readonly body: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ActivityEntryDto {
  readonly id: string;
  readonly eventId: string;
  readonly activityType: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly actorId: string | null;
  readonly summary: string;
  readonly detailsJson: string | null;
  readonly createdAt: string;
}

/** One saved package discussion update attached to a validated subject. */
export interface PackageCommentDto {
  readonly id: string;
  readonly version: number;
  readonly authorId: string;
  readonly contextType: string;
  readonly contextId: string;
  readonly replyToCommentId: string | null;
  readonly body: string | null;
  readonly mentionedPackageMemberIds: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly editedAt: string | null;
  readonly deletedAt: string | null;
}

/** One automatic package lifecycle fact, separate from human discussion. */
export interface PackageActivityDto {
  readonly id: string;
  readonly activityType: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly actorId: string | null;
  readonly summary: string;
  readonly detailsJson: string | null;
  readonly createdAt: string;
}

/** Complete package collaboration feed loaded over the durable REST path. */
export interface PackageCollaborationDto {
  readonly comments: readonly PackageCommentDto[];
  readonly activity: readonly PackageActivityDto[];
}

/** Contextual comment command; mentions use exact package membership IDs. */
export interface AddPackageCommentPayload {
  readonly contextType: string;
  readonly contextId: string;
  readonly replyToCommentId?: string | null;
  readonly body: string;
  readonly mentionedPackageMemberIds: readonly string[];
}

/** Which side of a leadership thread the caller stands on, per the server. */
export type LeadershipViewerRole = "LEAD_PLANNER" | "PACKAGE_LEAD";

/** The other side of a leadership thread, resolved by the server. */
export interface LeadershipCounterpartDto {
  readonly name: string | null;
  readonly reachable: boolean;
}

/** Private Lead Planner ↔ Package Lead thread for one delivery package. */
export interface PackageLeadershipDto {
  readonly comments: readonly PackageCommentDto[];
  readonly viewerRole: LeadershipViewerRole;
  readonly counterpart: LeadershipCounterpartDto | null;
  readonly canPost: boolean;
  readonly unavailableReason:
    | "NO_PACKAGE_LEAD"
    | "NO_LEAD_PLANNER"
    | "READ_ONLY"
    | null;
}

/** Leadership comment command; the server resolves the counterpart recipient. */
export interface AddLeadershipCommentPayload {
  readonly replyToCommentId?: string | null;
  readonly body: string;
}

/** Explicit Messages thread discriminator, mirrored by the server API. */
export type MessageThread = "PACKAGE_TEAM" | "LEADERSHIP";

/** Package team thread for active package-team members. */
export interface PackageTeamDto {
  readonly comments: readonly PackageCommentDto[];
  readonly viewerPackageRole: string | null;
  readonly canPost: boolean;
  readonly unavailableReason: "READ_ONLY" | null;
}

/** Team comment command; the server resolves the member recipients. */
export interface AddTeamCommentPayload {
  readonly replyToCommentId?: string | null;
  readonly body: string;
}

export interface UserNotificationDto {
  readonly id: string;
  readonly eventId: string;
  readonly recipientId: string;
  readonly notificationType: string;
  readonly title: string;
  readonly body: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly eventName?: string | null;
  readonly readAt: string | null;
  readonly createdAt: string;
}

export interface UserNotificationFeedDto {
  readonly items: readonly UserNotificationDto[];
  readonly page: number;
  readonly size: number;
  readonly totalItems: number;
  readonly unreadCount: number;
  readonly hasNext: boolean;
  readonly hasPrevious: boolean;
}

export interface NotificationFeedOptions {
  readonly page?: number;
  readonly size?: number;
  readonly unreadOnly?: boolean;
}
