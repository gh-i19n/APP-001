import type { EventCapability } from "./corporate-planning";

export type FinancialRecordType =
  | "ESTIMATE"
  | "QUOTE"
  | "COMMITMENT"
  | "INVOICE"
  | "PAYMENT"
  | "BUDGET_CHANGE";

export type FinancialRecordStatus =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "ISSUED"
  | "PARTIALLY_PAID"
  | "PAID"
  | "REJECTED"
  | "VOID";

export type FundingSource = "BUDGET" | "CONTINGENCY";

export interface FinancialRecordDto {
  readonly id: string;
  readonly budgetLineId: string;
  readonly serviceRequirementId: string | null;
  readonly proposalId: string | null;
  readonly parentRecordId: string | null;
  readonly recordType: FinancialRecordType;
  readonly status: FinancialRecordStatus;
  readonly amount: number;
  readonly fundingSource: FundingSource;
  readonly reference: string | null;
  readonly description: string | null;
  readonly effectiveDate: string | null;
  readonly dueDate: string | null;
  readonly createdAt: string;
}

export interface LineRollup {
  readonly budgetLineId: string;
  readonly label: string;
  readonly category: string | null;
  readonly capabilityType: EventCapability | null;
  readonly allocated: number;
  readonly estimated: number;
  readonly quoted: number;
  readonly committed: number;
  readonly invoiced: number;
  readonly paid: number;
  readonly outstanding: number;
  readonly variance: number;
  /** Committed ÷ allocated; null when nothing is allocated. */
  readonly utilisation: number | null;
}

export interface CategoryRollup {
  readonly category: string;
  readonly lineCount: number;
  readonly allocated: number;
  readonly committed: number;
  readonly invoiced: number;
  readonly paid: number;
  readonly outstanding: number;
  readonly variance: number;
  readonly utilisation: number | null;
}

export interface FinancialControlResponse {
  readonly eventBudgetId: string | null;
  readonly currency: string;
  readonly allocatedTotal: number;
  readonly estimatedTotal: number;
  readonly quotedTotal: number;
  readonly committedTotal: number;
  readonly invoicedTotal: number;
  readonly paidTotal: number;
  readonly outstandingTotal: number;
  readonly variance: number;
  readonly contingencyAmount: number;
  readonly contingencyUsed: number;
  readonly contingencyRemaining: number;
  readonly records: readonly FinancialRecordDto[];
  readonly lineRollups: readonly LineRollup[];
  readonly categoryRollups: readonly CategoryRollup[];
}

export interface CreateFinancialRecordPayload {
  readonly budgetLineId: string;
  readonly parentRecordId?: string | null;
  readonly recordType: FinancialRecordType;
  readonly status?: FinancialRecordStatus;
  readonly amount: number;
  readonly reference?: string | null;
  readonly description?: string | null;
  readonly effectiveDate?: string | null;
  readonly dueDate?: string | null;
  readonly fundingSource?: FundingSource;
}
