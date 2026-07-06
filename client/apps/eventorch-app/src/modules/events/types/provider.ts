export type ProviderPricingModel =
  | "FIXED"
  | "HOURLY"
  | "PER_ATTENDEE"
  | "PER_DAY"
  | "QUOTED"
  | "FREE";

export type ProviderAssignmentStatus =
  | "PROPOSED"
  | "PENDING_ACCEPTANCE"
  | "ACCEPTED"
  | "DECLINED"
  | "ACTIVE"
  | "COMPLETED"
  | "CANCELLED";

export interface ProviderOfferingResponse {
  readonly id: string;
  readonly providerId: string;
  readonly name: string;
  readonly category: string;
  readonly description: string | null;
  readonly eventTypes: string | null;
  readonly locations: string | null;
  readonly pricingModel: ProviderPricingModel;
  readonly capacity: number | null;
  readonly leadTimeDays: number | null;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreateOfferingPayload {
  readonly name: string;
  readonly category: string;
  readonly description?: string | null;
  readonly eventTypes?: string | null;
  readonly locations?: string | null;
  readonly pricingModel?: ProviderPricingModel | null;
  readonly capacity?: number | null;
  readonly leadTimeDays?: number | null;
}

export interface ProviderAssignmentResponse {
  readonly id: string;
  readonly serviceRequirementId: string;
  readonly providerId: string;
  readonly offeringId: string | null;
  readonly status: ProviderAssignmentStatus;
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

export interface CreateProviderAssignmentPayload {
  readonly providerId: string;
  readonly offeringId?: string | null;
  readonly agreedScope?: string | null;
  readonly agreedCost?: number | null;
  readonly startDate?: string | null;
  readonly endDate?: string | null;
  readonly invitationId?: string | null;
}
