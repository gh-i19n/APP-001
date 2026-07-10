export type ControlExceptionSeverity = "CRITICAL" | "WARNING";

export type ControlExceptionType =
  | "OVERDUE_TASK"
  | "BLOCKED_TASK"
  | "OVERDUE_WORK_ITEM"
  | "BLOCKED_WORK_ITEM"
  | "SERVICE_AT_RISK"
  | "APPROVAL_OVERDUE"
  | "APPROVAL_EXPIRED"
  | "BUDGET_VARIANCE";

export interface ControlExceptionDto {
  readonly type: ControlExceptionType;
  readonly severity: ControlExceptionSeverity;
  readonly title: string;
  readonly detail: string | null;
  readonly entityType: string;
  readonly entityId: string | null;
  readonly serviceId: string | null;
  readonly dueDate: string | null;
}

export interface ControlFinancialSummaryDto {
  readonly allocatedTotal: number | null;
  readonly committedTotal: number | null;
  readonly variance: number | null;
  readonly currency: string | null;
}

export interface ControlCentreDto {
  readonly exceptions: readonly ControlExceptionDto[];
  readonly criticalCount: number;
  readonly warningCount: number;
  readonly financials: ControlFinancialSummaryDto;
}
