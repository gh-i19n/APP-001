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
  readonly contingencyAmount: number | null;
  readonly allocatedTotal: number;
  readonly subtotal: number;
  readonly grandTotal: number;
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
  readonly contingencyAmount?: number | null;
}

export interface SeedFromEstimateResponse {
  readonly imported: number;
  readonly skipped: number;
  readonly budget: BudgetResponse;
}

export interface BudgetSnapshotLine {
  readonly label: string;
  readonly category: string | null;
  readonly capabilityType: EventCapability | null;
  readonly workstreamId: string | null;
  readonly allocatedAmount: number;
  readonly sortOrder: number;
}

/** The frozen shape of the budget as it was approved. */
export interface BudgetSnapshot {
  readonly totalAmount: number | null;
  readonly currency: string;
  readonly contingencyAmount: number | null;
  readonly notes: string | null;
  readonly subtotal: number;
  readonly grandTotal: number;
  readonly lines: readonly BudgetSnapshotLine[];
  readonly capturedAt: string;
}

export interface BudgetVersionView {
  readonly id: string;
  readonly versionNumber: number;
  readonly approvalId: string | null;
  readonly approvedAt: string;
  readonly snapshot: BudgetSnapshot | null;
}

export interface SendBudgetForApprovalPayload {
  readonly recipientContactId: string;
  readonly title?: string | null;
  readonly description?: string | null;
  readonly dueDate?: string | null;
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
