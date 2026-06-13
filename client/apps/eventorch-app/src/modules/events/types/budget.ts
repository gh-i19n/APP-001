import type { EventCapability } from "./corporate-planning";

export type BudgetStatus = "DRAFT" | "ACTIVE" | "LOCKED";

export interface BudgetLineDto {
  readonly id: string;
  readonly label: string;
  readonly category: string | null;
  readonly capabilityType: EventCapability | null;
  readonly workstreamId: string | null;
  readonly allocatedAmount: number;
  readonly sortOrder: number;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface BudgetResponse {
  readonly id: string | null;
  readonly eventId: string;
  readonly totalAmount: number | null;
  readonly currency: string;
  readonly status: BudgetStatus;
  readonly notes: string | null;
  readonly allocatedTotal: number;
  readonly unallocated: number | null;
  readonly lines: readonly BudgetLineDto[];
  readonly createdAt: string | null;
  readonly updatedAt: string | null;
}

export interface UpsertBudgetPayload {
  readonly totalAmount?: number | null;
  readonly currency?: string;
  readonly status?: BudgetStatus;
  readonly notes?: string | null;
}

export interface AddBudgetLinePayload {
  readonly label: string;
  readonly category?: string | null;
  readonly capabilityType?: EventCapability | null;
  readonly workstreamId?: string | null;
  readonly allocatedAmount?: number;
  readonly sortOrder?: number;
  readonly notes?: string | null;
}

export interface UpdateBudgetLinePayload {
  readonly label?: string;
  readonly category?: string | null;
  readonly capabilityType?: EventCapability | null;
  readonly workstreamId?: string | null;
  readonly allocatedAmount?: number;
  readonly sortOrder?: number;
  readonly notes?: string | null;
}
