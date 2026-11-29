export type VendorRequestStatus =
  | "PENDING"
  | "ACCEPTED"
  | "DECLINED"
  | "EXPIRED";

export interface VendorPortalQuoteView {
  readonly proposalId: string;
  readonly title: string;
  readonly amount: number | null;
  readonly currency: string | null;
  readonly scope: string | null;
  readonly status: string;
  readonly submittedAt: string | null;
  readonly reviewedAt: string | null;
  readonly reviewNotes: string | null;
}

export interface VendorPortalRequestView {
  readonly invitationId: string;
  readonly serviceId: string;
  readonly serviceName: string;
  readonly serviceCategory: string;
  readonly serviceDescription: string | null;
  readonly invitationStatus: VendorRequestStatus;
  readonly invitedAt: string | null;
  readonly respondedAt: string | null;
  readonly expiresAt: string | null;
  readonly quote: VendorPortalQuoteView | null;
}

export type VendorDeliverableStatus =
  | "DEFINED"
  | "IN_PROGRESS"
  | "SUBMITTED"
  | "CHANGES_REQUIRED"
  | "ACCEPTED"
  | "WAIVED";

export interface VendorPortalDeliverableView {
  readonly deliverableId: string;
  readonly name: string;
  readonly description: string | null;
  readonly acceptanceCriteria: string | null;
  readonly status: VendorDeliverableStatus;
  readonly dueDate: string | null;
  readonly submittedAt: string | null;
  readonly submissionEvidenceUrl: string | null;
  readonly submissionNote: string | null;
}

export interface VendorPortalAwardedServiceView {
  readonly engagementId: string;
  readonly packageName: string;
  readonly serviceName: string;
  readonly brief: string | null;
  readonly status: string;
  readonly committedAmount: number | null;
  readonly invoicedAmount: number | null;
  readonly paidAmount: number | null;
  readonly currency: string | null;
  readonly targetDeliveryDate: string | null;
  readonly latestInvoiceStatus: string | null;
  readonly latestInvoiceReference: string | null;
  readonly latestInvoiceMessage: string | null;
  readonly deliverables: readonly VendorPortalDeliverableView[];
}

export interface VendorPortalView {
  readonly accessId: string;
  readonly accessStatus: string;
  readonly eventId: string;
  readonly eventName: string;
  readonly eventDate: string | null;
  readonly vendorName: string | null;
  readonly requests: readonly VendorPortalRequestView[];
  readonly awardedServices: readonly VendorPortalAwardedServiceView[];
}

export interface VendorQuotePayload {
  readonly title: string;
  readonly proposedAmount: number | null;
  readonly currency?: string | null;
  readonly proposedScope?: string | null;
  readonly terms?: string | null;
}

export interface VendorDeclinePayload {
  readonly comment: string | null;
}

export interface VendorDeliverableSubmission {
  readonly deliverableId: string;
  readonly evidenceUrl: string | null;
  readonly note: string | null;
}
