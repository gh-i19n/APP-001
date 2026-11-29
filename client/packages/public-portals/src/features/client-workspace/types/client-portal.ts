export type ClientPortalAccessStatus = "INVITED" | "ACTIVE" | "REVOKED";

export type ClientPortalApprovalStatus =
  | "DRAFT"
  | "SENT"
  | "APPROVED"
  | "CHANGES_REQUESTED"
  | "REJECTED"
  | "WITHDRAWN"
  | "EXPIRED";

export type ClientPortalApprovalSubjectType =
  | "EVENT_PLAN"
  | "SERVICE"
  | "BUDGET"
  | "PROPOSAL"
  | "PROGRAMME"
  | "CUSTOM";

export interface ClientPortalApprovalView {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly status: ClientPortalApprovalStatus;
  readonly recipientName: string | null;
  readonly dueDate: string | null;
  readonly expiresAt: string | null;
  readonly sentAt: string | null;
  readonly decidedAt: string | null;
  readonly decision: "APPROVED" | "CHANGES_REQUESTED" | "REJECTED" | null;
  readonly decisionComment: string | null;
  readonly snapshotJson: string | null;
  readonly expired: boolean;
  readonly subjectType: ClientPortalApprovalSubjectType;
}

export type ClientPortalReviewStatus =
  | "PENDING"
  | "APPROVED"
  | "CHANGES_REQUESTED";

export interface ClientPortalReviewTask {
  readonly reviewType: "BRIEF_UNDERSTANDING" | "BIG_IDEA";
  readonly reviewToken: string;
  readonly title: string;
  readonly status: ClientPortalReviewStatus;
  readonly clientComment: string | null;
  readonly expiresAt: string | null;
  readonly expired: boolean;
}

export interface ClientPortalView {
  readonly accessId: string;
  readonly accessStatus: ClientPortalAccessStatus;
  readonly stakeholderName: string | null;
  readonly stakeholderEmail: string | null;
  readonly eventId: string;
  readonly eventName: string;
  readonly approvals: readonly ClientPortalApprovalView[];
  readonly reviews: readonly ClientPortalReviewTask[];
}

export interface ClientPortalDecisionPayload {
  readonly decision: "APPROVED" | "CHANGES_REQUESTED" | "REJECTED";
  readonly comment?: string | null;
}
