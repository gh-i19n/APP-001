export type ApprovalStatus =
  | "DRAFT"
  | "SENT"
  | "APPROVED"
  | "CHANGES_REQUESTED"
  | "REJECTED"
  | "WITHDRAWN"
  | "EXPIRED";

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
