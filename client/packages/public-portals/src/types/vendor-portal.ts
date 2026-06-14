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

export interface VendorPortalView {
  readonly accessId: string;
  readonly accessStatus: string;
  readonly eventId: string;
  readonly eventName: string;
  readonly eventDate: string | null;
  readonly vendorName: string | null;
  readonly requests: readonly VendorPortalRequestView[];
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
