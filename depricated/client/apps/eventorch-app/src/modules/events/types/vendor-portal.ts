export type VendorPortalStatus =
  | "PENDING"
  | "ACCEPTED"
  | "DECLINED"
  | "EXPIRED";

export interface VendorProposalPortalView {
  readonly token: string;
  readonly status: VendorPortalStatus;
  readonly expired: boolean;
  readonly vendorName: string | null;
  readonly eventName: string | null;
  readonly eventDate: string | null;
  readonly organizerName: string | null;
  readonly serviceName: string;
  readonly serviceCategory: string;
  readonly serviceDescription: string | null;
  readonly proposalTitle: string;
  readonly proposedAmount: number | null;
  readonly currency: string | null;
  readonly proposedScope: string | null;
  readonly submittedAt: string | null;
  readonly dueDate: string | null;
}

export interface VendorPortalResponsePayload {
  readonly decision: "ACCEPTED" | "DECLINED";
  readonly comment: string | null;
}
