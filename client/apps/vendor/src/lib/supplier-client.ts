import { formatViewerCalendarDate } from "@eventorch/ui/lib/utils/date-time";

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

export class SupplierApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "SupplierApiError";
  }
}

export async function supplierApi<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/supplier/${path}`, {
    ...options,
    headers: {
      ...(options?.body ? { "Content-Type": "application/json" } : {}),
      ...options?.headers,
    },
    cache: "no-store",
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.status !== "success") {
    throw new SupplierApiError(result?.message || "This request could not be completed.", response.status);
  }
  return result.data as T;
}

export function displayDate(value: string | null) {
  if (!value) return "No deadline set";
  return formatViewerCalendarDate(value.slice(0, 10), {
    day: "numeric", month: "short", year: "numeric",
  }) ?? value;
}
