export interface SupplierProfile {
  organizationId: string;
  businessName: string;
  category: string;
  location: string;
  contactEmail: string;
  contactPhone: string;
  website: string | null;
  description: string | null;
}

export interface SupplierRequestSummary {
  id: string;
  eventId: string;
  eventName: string;
  eventDate: string | null;
  title: string;
  responseDeadline: string | null;
  eventTimezone?: string | null;
  eventTimezoneConfigured?: boolean;
  responseDeadlineState?: string;
  status: string;
  invitedAt: string;
}

export interface SupplierRequest {
  supplierName: string;
  eventName: string;
  eventDate: string | null;
  venueAddress: string | null;
  title: string;
  scope: string;
  evaluationCriteria: string;
  preferredCurrency: string | null;
  responseDeadline: string | null;
  eventTimezone?: string | null;
  eventTimezoneConfigured?: boolean;
  responseDeadlineState?: string;
  responseStatus: string;
  canRespond: boolean;
}
