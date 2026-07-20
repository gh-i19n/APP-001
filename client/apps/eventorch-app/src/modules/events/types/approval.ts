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

export interface ApprovalRecipientDto {
  readonly id: string;
  readonly contactId: string;
  readonly name: string;
  readonly email: string;
  readonly decision: string | null;
  readonly decisionComment: string | null;
  readonly decidedAt: string | null;
  readonly isPrimary: boolean;
}

export interface ApprovalResponse {
  readonly id: string;
  readonly eventId: string;
  readonly subjectType: ApprovalSubjectType;
  readonly subjectId: string | null;
  readonly title: string;
  readonly description: string | null;
  readonly status: ApprovalStatus;
  readonly requestedBy: string;
  readonly recipientContactId: string | null;
  readonly recipientName: string | null;
  readonly recipientEmail: string | null;
  readonly dueDate: string | null;
  readonly expiresAt: string | null;
  readonly sentAt: string | null;
  readonly decidedAt: string | null;
  readonly decision: string | null;
  readonly decisionComment: string | null;
  readonly snapshotJson: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly recipients: readonly ApprovalRecipientDto[];
}

export interface CreateApprovalPayload {
  readonly subjectType: ApprovalSubjectType;
  readonly subjectId?: string | null;
  readonly title: string;
  readonly description?: string | null;
  readonly requestedBy: string;
  readonly recipientContactId?: string | null;
  readonly dueDate?: string | null;
}

export interface UpdateApprovalPayload {
  readonly title?: string;
  readonly description?: string | null;
  readonly recipientContactId?: string | null;
  readonly dueDate?: string | null;
}

export interface SendApprovalPayload {
  readonly snapshotJson?: string | null;
}

export interface AddRecipientPayload {
  readonly contactId: string;
}

export type ConceptReviewStatus =
  | "PENDING"
  | "APPROVED"
  | "CHANGES_REQUESTED"
  | "WITHDRAWN"
  | "SUPERSEDED";

export interface ConceptInternalReviewResponse {
  readonly id: string;
  readonly eventId: string;
  readonly requestedBy: string;
  readonly reviewerId: string;
  readonly status: ConceptReviewStatus;
  readonly comment: string | null;
  readonly decidedAt: string | null;
  readonly createdAt: string;
}

export interface RequestConceptReviewPayload {
  readonly reviewerId: string;
}

export interface DecideConceptReviewPayload {
  readonly decision: "APPROVED" | "CHANGES_REQUESTED";
  readonly comment?: string | null;
}

export interface ConceptReopenImpact {
  readonly servicesInSourcingOrLater: number;
  readonly servicesCommittedOrBeyond: number;
  readonly committedTotal: number;
  readonly workstreamsInProgress: number;
}

export interface ConceptApprovalObjective {
  readonly text: string;
  readonly target: string | null;
  readonly priority: number;
}

export interface ConceptApprovalCapabilityShare {
  readonly capability: string | null;
  readonly amount: number | null;
  readonly shareOfTotal: number | null;
}

export interface ConceptApprovalBudgetEstimate {
  readonly currency: string | null;
  readonly givenBudget: number | null;
  readonly estimatedTotal: number | null;
  readonly variance: number | null;
  readonly variancePercent: number | null;
  readonly status: string | null;
  readonly overallConfidence: string | null;
  readonly factorsConsidered: readonly string[];
  readonly breakdown: readonly ConceptApprovalCapabilityShare[];
}

export interface ConceptApprovalSnapshot {
  readonly eventName: string | null;
  readonly startDate: string | null;
  readonly endDate: string | null;
  readonly venueName: string | null;
  readonly attendeeCount: number | null;
  readonly bigIdeaTheme: string | null;
  readonly bigIdeaTagline: string | null;
  readonly bigIdeaKeyMessage: string | null;
  readonly businessObjective: string | null;
  readonly objectives: readonly ConceptApprovalObjective[];
  readonly scopeInclusions: readonly string[];
  readonly scopeExclusions: readonly string[];
  readonly scopeDeliverables: readonly string[];
  readonly budgetEstimate: ConceptApprovalBudgetEstimate | null;
}
