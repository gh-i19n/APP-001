export type ApprovalStatus =
  | "DRAFT"
  | "SENT"
  | "APPROVED"
  | "CHANGES_REQUESTED"
  | "REJECTED"
  | "WITHDRAWN"
  | "EXPIRED";

export type ApprovalSubjectType =
  | "EVENT_PLAN"
  | "SERVICE"
  | "BUDGET"
  | "PROPOSAL"
  | "PROGRAMME"
  | "CUSTOM";

export interface ApprovalResponse {
  readonly id: string;
  readonly eventId: string;
  readonly subjectType: ApprovalSubjectType;
  readonly subjectId: string | null;
  readonly title: string;
  readonly description: string | null;
  readonly status: ApprovalStatus;
  readonly requestedBy: string;
  readonly recipientName: string | null;
  readonly recipientEmail: string | null;
  readonly dueDate: string | null;
  readonly expiresAt: string | null;
  readonly sentAt: string | null;
  readonly decidedAt: string | null;
  readonly decision: string | null;
  readonly decisionComment: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreateApprovalPayload {
  readonly subjectType: ApprovalSubjectType;
  readonly subjectId?: string | null;
  readonly title: string;
  readonly description?: string | null;
  readonly requestedBy: string;
  readonly recipientName?: string | null;
  readonly recipientEmail?: string | null;
  readonly dueDate?: string | null;
}

export interface UpdateApprovalPayload {
  readonly title?: string;
  readonly description?: string | null;
  readonly recipientName?: string | null;
  readonly recipientEmail?: string | null;
  readonly dueDate?: string | null;
}

export interface SendApprovalPayload {
  readonly snapshotJson?: string | null;
}

/** Public governance portal view — token and requestedBy are omitted */
export interface GovernanceApprovalView {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly status: ApprovalStatus;
  readonly recipientName: string | null;
  readonly dueDate: string | null;
  readonly expiresAt: string | null;
  readonly snapshotJson: string | null;
  readonly expired: boolean;
}

export interface GovernanceDecisionPayload {
  readonly decision: "APPROVED" | "CHANGES_REQUESTED" | "REJECTED";
  readonly comment?: string | null;
}
