export interface QuoteRequestInvitation {
  readonly supplierName: string;
  readonly eventName: string;
  readonly eventDate: string | null;
  readonly venueAddress: string | null;
  readonly title: string;
  readonly scope: string;
  readonly evaluationCriteria: string;
  readonly preferredCurrency: string | null;
  readonly responseDeadline: string | null;
  readonly eventTimezone?: string | null;
  readonly eventTimezoneConfigured?: boolean;
  readonly responseDeadlineState?: string;
  readonly responseStatus: "INVITED" | "RESPONDED" | "DECLINED" | string;
  readonly canRespond: boolean;
}

export interface SubmitQuoteRequestPayload {
  readonly amount: number;
  readonly currency: string;
  readonly deliverySummary: string;
  readonly terms?: string;
  readonly validUntil?: string;
}
