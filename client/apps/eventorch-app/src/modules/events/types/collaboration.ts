export interface WorkItemDto {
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
  readonly priority: string;
  readonly assignedTo: string | null;
  readonly reportedBy: string | null;
  readonly dueDate: string | null;
  readonly completedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly version: number;
}

/** Same shape as WorkItemDto, plus the owning event's identity — backs the org-wide "your open items" view on the Events list. */
export interface OrgWorkItemDto extends WorkItemDto {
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
  readonly createdAt: string;
}

export interface CreateWorkItemPayload {
  readonly title: string;
  readonly description?: string | null;
  readonly stage?: string | null;
  readonly assignedTo?: string | null;
  readonly dueDate?: string | null;
  readonly priority?: string | null;
}

export interface UpdateWorkItemPayload {
  readonly workItemId: string;
  readonly expectedVersion?: number;
  readonly title?: string;
  readonly description?: string | null;
  readonly stage?: string | null;
  readonly status?: string;
  readonly assignedTo?: string | null;
  readonly clearAssignedTo?: boolean;
  readonly dueDate?: string | null;
  readonly clearDueDate?: boolean;
  readonly priority?: string | null;
}

export interface ServiceCoordinationTaskDto {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly status:
    | "PENDING"
    | "READY"
    | "IN_PROGRESS"
    | "COMPLETED"
    | "BLOCKED"
    | "CANCELLED";
  readonly priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  readonly assignedTo: string | null;
  readonly dueDate: string | null;
  readonly blockedReason: string | null;
  readonly sortOrder: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ServiceCoordinationProposalDto {
  readonly id: string;
  readonly providerId: string;
  readonly providerName: string;
  readonly offeringId: string | null;
  readonly invitationId: string | null;
  readonly title: string;
  readonly proposedScope: string | null;
  readonly proposedAmount: number | null;
  readonly currency: string;
  readonly validUntil: string | null;
  readonly status: string;
  readonly submittedAt: string | null;
  readonly reviewedAt: string | null;
  readonly reviewNotes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ServiceCoordinationAssignmentDto {
  readonly id: string;
  readonly providerId: string;
  readonly providerName: string;
  readonly offeringId: string | null;
  readonly status: string;
  readonly agreedScope: string | null;
  readonly agreedCost: number | null;
  readonly contractReference: string | null;
  readonly startDate: string | null;
  readonly endDate: string | null;
  readonly invitationId: string | null;
  readonly assignedBy: string;
  readonly assignedAt: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ServiceCoordinationInvitationDto {
  readonly id: string;
  readonly providerId: string;
  readonly providerName: string;
  readonly status: string;
  readonly channel: string;
  readonly phoneSnapshot: string;
  readonly sentAt: string;
  readonly respondedAt: string | null;
  readonly expiresAt: string;
}

export interface ServiceCoordinationActivityDto {
  readonly id: string;
  readonly activityType: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly actorId: string | null;
  readonly summary: string;
  readonly detailsJson: string | null;
  readonly createdAt: string;
}

export interface ServiceCoordinationWorkspaceDto {
  readonly serviceId: string;
  readonly planId: string;
  readonly serviceName: string;
  readonly category: string;
  readonly lifecycleStatus: string;
  readonly priority: string;
  readonly assignedTeamMemberId: string | null;
  readonly owner: {
    readonly teamMemberId: string;
    readonly userId: string;
    readonly name: string;
    readonly role: string | null;
  } | null;
  readonly workspaceBriefJson: string | null;
  readonly taskProgressPercent: number;
  readonly tasks: readonly ServiceCoordinationTaskDto[];
  readonly proposals: readonly ServiceCoordinationProposalDto[];
  readonly assignments: readonly ServiceCoordinationAssignmentDto[];
  readonly invitations: readonly ServiceCoordinationInvitationDto[];
  readonly vendorActivity: readonly ServiceCoordinationActivityDto[];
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

export interface UserNotificationDto {
  readonly id: string;
  readonly eventId: string;
  readonly recipientId: string;
  readonly notificationType: string;
  readonly title: string;
  readonly body: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly readAt: string | null;
  readonly createdAt: string;
}
