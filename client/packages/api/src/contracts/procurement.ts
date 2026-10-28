/** Frontend contract for package-centred RFP procurement. */

export interface RfpCandidate {
  readonly id: string;
  readonly providerId: string;
  readonly providerName: string;
  readonly contactEmail: string | null;
  readonly contactPhone: string | null;
  readonly status:
    | "SHORTLISTED"
    | "INVITED"
    | "DELIVERY_FAILED"
    | "REVOKED"
    | "DECLINED"
    | "RESPONDED";
  readonly invitedAt: string | null;
  readonly respondedAt: string | null;
  readonly invitationExpiresAt: string | null;
  readonly invitationOpenedAt: string | null;
  readonly responseNote: string | null;
}

export interface RfpProposal {
  readonly id: string;
  readonly candidateId: string;
  readonly proposedAmount: number;
  readonly currency: string;
  readonly deliverySummary: string;
  readonly terms: string | null;
  readonly validUntil: string | null;
  readonly status:
    | "RECEIVED"
    | "UNDER_REVIEW"
    | "RECOMMENDED"
    | "REJECTED"
    | "AWARDED";
}

export interface ProcurementRfp {
  readonly id: string;
  readonly deliveryPackageId: string;
  readonly serviceEngagementId: string;
  readonly title: string;
  readonly scope: string;
  readonly evaluationCriteria: string;
  readonly responseDeadline: string | null;
  /** Server-calculated: the RFP deadline passed without any proposal. */
  readonly responseDeadlineMissed: boolean;
  /** Explicitly identifies when the event timezone is needed to evaluate a deadline. */
  readonly responseDeadlineState:
    | "NO_DEADLINE"
    | "OPEN"
    | "OVERDUE"
    | "EVENT_TIMEZONE_REQUIRED"
    | "NOT_EVALUATED";
  readonly status:
    | "DRAFT"
    | "ISSUED"
    | "RESPONSES_RECEIVED"
    | "EVALUATION"
    | "RECOMMENDED"
    | "AWARDED"
    | "CLOSED"
    | "CANCELLED";
  readonly issuedAt: string | null;
  readonly awardedAt: string | null;
  readonly awardApprovedBy: string | null;
  readonly awardApprovedAt: string | null;
  /** Internal review feedback; supplier quote contents stay unchanged. */
  readonly recommendationReturnReason?: string | null;
  readonly recommendationReturnedBy?: string | null;
  readonly recommendationReturnedAt?: string | null;
  readonly candidates: readonly RfpCandidate[];
  readonly proposals: readonly RfpProposal[];
}

export interface ProcurementWorkspace {
  readonly eventId: string;
  readonly rfps: readonly ProcurementRfp[];
}
