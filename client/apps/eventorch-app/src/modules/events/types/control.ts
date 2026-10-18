export type ControlExceptionSeverity = "CRITICAL" | "WARNING";

export type ControlExceptionType =
  | "OVERDUE_TASK"
  | "BLOCKED_TASK"
  | "SERVICE_AT_RISK"
  | "APPROVAL_OVERDUE"
  | "APPROVAL_EXPIRED"
  | "BUDGET_VARIANCE"
  | "OVERDUE_DELIVERABLE"
  | "PACKAGE_BLOCKED"
  | "SCOPE_CHANGE"
  | "SCHEDULE_CHANGE"
  | "COST_CHANGE"
  | "OWNERSHIP_CHANGE"
  | "SUPPLIER_RFP_OVERDUE";

export interface ControlExceptionDto {
  readonly type: ControlExceptionType;
  readonly severity: ControlExceptionSeverity;
  readonly title: string;
  readonly detail: string | null;
  readonly entityType: string;
  readonly entityId: string | null;
  readonly serviceId: string | null;
  readonly dueDate: string | null;
  readonly route: string;
  readonly reapprovalRequired: boolean;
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
  readonly eventTimezoneConfigured: boolean;
  readonly financials: ControlFinancialSummaryDto;
  readonly baseline: {
    readonly version: number;
    readonly approverId: string;
    readonly approverName: string;
    readonly approvedAt: string;
    readonly acceptedExceptionCount: number;
  } | null;
  readonly supplierServices: readonly {
    readonly serviceEngagementId: string;
    readonly deliveryPackageId: string;
    readonly packageName: string;
    readonly serviceName: string;
    readonly targetDeliveryDate: string | null;
    readonly responseDeadline: string | null;
    readonly rfpId: string | null;
    readonly rfpStatus: string | null;
    readonly statusLabel: string;
    readonly complete: boolean;
    readonly route: string;
  }[];
}
