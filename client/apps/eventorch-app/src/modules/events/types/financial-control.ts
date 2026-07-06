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

export interface FinancialRecordDto {
  readonly id: string;
  readonly budgetLineId: string;
  readonly serviceRequirementId: string | null;
  readonly proposalId: string | null;
  readonly parentRecordId: string | null;
  readonly recordType: FinancialRecordType;
  readonly status: FinancialRecordStatus;
  readonly amount: number;
  readonly reference: string | null;
  readonly description: string | null;
  readonly effectiveDate: string | null;
  readonly dueDate: string | null;
  readonly createdAt: string;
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
  readonly records: readonly FinancialRecordDto[];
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
}
