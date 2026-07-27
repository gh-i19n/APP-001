import type { EventCapability } from "./corporate-planning";

export type BudgetStatus = "DRAFT" | "ACTIVE" | "LOCKED";

/** A service funded by a budget line — just enough to name it in the UI. */
export interface LinkedServiceDto {
  readonly id: string;
  readonly name: string;
  readonly code: string | null;
}

export interface BudgetLineDto {
  readonly id: string;
  readonly label: string;
  readonly category: string | null;
  readonly capabilityType: EventCapability | null;
  readonly workstreamId: string | null;
  readonly allocatedAmount: number;
  readonly sortOrder: number;
  readonly notes: string | null;
  /**
   * Services this line funds. Empty means the money is allocated but not yet
   * assigned to any work — a normal mid-planning state, not an error. Note the
   * add/update line endpoints always return this empty; read the full budget
   * to render link state.
   */
  readonly linkedServices: readonly LinkedServiceDto[];
  /**
   * How much of this line its services are costed at, and what is left
   * undecomposed. The remainder is a planning package — money committed to the
   * lane but not yet broken down, which is a normal mid-planning state rather
   * than an error. Negative when services have been costed past the line.
   *
   * Null from the add/update endpoints, which do not compute it; read the full
   * budget to render it.
   */
  readonly workPackageTotal: number | null;
  readonly planningPackage: number | null;
  readonly overAllocated: boolean;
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
}

export interface SeedFromEstimateResponse {
  readonly imported: number;
  readonly skipped: number;
  /** Services created for scope the catalog had no service for. */
  readonly servicesCreated: number;
  readonly budget: BudgetResponse;
}

/** Whether the approved Concept estimate has anything left to import into the operational budget. */
export interface PendingEstimateImportResponse {
  readonly pendingLineCount: number;
  /**
   * Scope whose money is already imported but which still has no service
   * delivering it. Counted separately so the import action stays available for
   * a budget whose lines are all present — money across, work absent.
   */
  readonly pendingServiceCount: number;
  readonly contingencyPending: boolean;
  readonly hasPending: boolean;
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
