export type ProposalStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "ACCEPTED"
  | "REJECTED"
  | "WITHDRAWN"
  | "EXPIRED";

export interface ProposalResponse {
  readonly id: string;
  readonly serviceRequirementId: string;
  readonly providerId: string;
  readonly offeringId: string | null;
  readonly invitationId: string | null;
  readonly title: string;
  readonly proposedScope: string | null;
  readonly proposedAmount: number | null;
  readonly currency: string;
  readonly validUntil: string | null;
  readonly status: ProposalStatus;
  readonly terms: string | null;
  readonly submittedAt: string | null;
  readonly reviewedBy: string | null;
  readonly reviewedAt: string | null;
  readonly reviewNotes: string | null;
  readonly version: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreateProposalPayload {
  readonly providerId: string;
  readonly offeringId?: string | null;
  readonly invitationId?: string | null;
  readonly title: string;
  readonly proposedScope?: string | null;
  readonly proposedAmount?: number | null;
  readonly currency?: string;
  readonly validUntil?: string | null;
  readonly terms?: string | null;
}

export interface UpdateProposalPayload {
  readonly title?: string;
  readonly proposedScope?: string | null;
  readonly proposedAmount?: number | null;
  readonly currency?: string;
  readonly validUntil?: string | null;
  readonly terms?: string | null;
}

export interface ReviewDecisionPayload {
  readonly reviewerId: string;
  readonly notes?: string | null;
}
