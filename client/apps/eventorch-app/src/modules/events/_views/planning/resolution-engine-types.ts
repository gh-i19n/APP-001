import type { ClientContact } from "../../types/corporate-planning";

export type ResolutionQueueStatus = "ALL" | "OPEN" | "RESOLVED";

interface OpenItemBase {
  readonly id: string;
  readonly label: string;
  readonly reason?: string | null;
  readonly severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  readonly status?: string;
  readonly source?: string;
  readonly readinessWeight?: number;
  readonly answerJson?: string | null;
  readonly resolvedAt?: string | null;
  readonly assignedTo?: string | null;
  readonly convertedServiceRequirementId?: string | null;
  readonly convertedServiceName?: string | null;
  readonly convertedTargetType?:
    | "SERVICE_REQUIREMENT"
    | "CONSTRAINT"
    | "RISK"
    | null;
  readonly convertedConstraintServiceName?: string | null;
  readonly convertedRiskId?: string | null;
  readonly convertedRiskDescription?: string | null;
  readonly dueDate?: string | null;
  readonly overdue?: boolean;
  readonly resolutionMode?: string | null;
  readonly resolutionItemType?: string | null;
  readonly gapType?: string | null;
  readonly affectedObjectsJson?: string | null;
  /** Open brief-vs-form conflict on a canonical event field (decision card). */
  readonly fieldDecision?: boolean;
  /** The brief's value for the conflicted field. */
  readonly proposedValue?: string | null;
  /** The event form's current value for the conflicted field. */
  readonly fieldCurrentValue?: string | null;
  readonly comparisonUnavailable?: boolean;
}

export interface InternalAssignee {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
}

export type OpenItem =
  | (OpenItemBase & {
      readonly kind: "issue";
      readonly answerSchemaJson?: string | null;
    })
  | (OpenItemBase & {
      readonly kind: "empty-workstream";
      readonly workstreamId: string;
    });

export type ResolvableOpenItem = Exclude<
  OpenItem,
  { readonly kind: "empty-workstream" }
>;

export interface ResolutionEngineProps {
  readonly items: readonly OpenItem[];
  readonly saving: boolean;
  /** Event context used by external-request journeys such as client escalation. */
  readonly eventId?: string;
  /** Groups rows into one quiet workspace surface instead of separate cards. */
  readonly appearance?: "cards" | "workspace";
  /** The event's planning currency, used to format MONEY-valueType fields. */
  readonly currency?: string | null;
  readonly layout?: "list" | "grid";
  readonly showHeader?: boolean;
  readonly showFilters?: boolean;
  readonly emptyMessage?: string;
  readonly clientContacts?: ReadonlyArray<ClientContact>;
  /** Whether the Brief Understanding has been confirmed by the client. */
  readonly briefConfirmed?: boolean;
  /** Whether the confirmed Brief Understanding has been edited since confirmation. */
  readonly briefEdited?: boolean;
  /** Current user id, used to show resolution controls only for assigned work. */
  readonly currentUserId?: string | null;
  /** Event governance may administer the entire clarification queue. */
  readonly canManageQuestions?: boolean;
  readonly canApproveQuestions?: boolean;
  /** Assigned collaborators and reviewers may answer their own questions. */
  readonly canResolveAssignedQuestions?: boolean;
  readonly internalAssignees?: readonly InternalAssignee[];
  readonly onResolveIssue: (input: {
    issueId: string;
    answer: Record<string, unknown>;
  }) => void | Promise<unknown>;
  readonly onApproveAnswer?: (input: {
    issueId: string;
  }) => void | Promise<unknown>;
  readonly onRejectAnswer?: (input: {
    issueId: string;
  }) => void | Promise<unknown>;
  readonly onDismissIssue?: (input: { issueId: string }) => void | Promise<unknown>;
  readonly onReopenIssue?: (input: { issueId: string }) => void | Promise<unknown>;
  readonly onAddService: (input: { workstreamId: string }) => void;
  readonly onEscalateIssue?: (input: {
    issueId: string;
    kind: "issue";
    clientEmail: string;
    clientName: string;
    answerSchemaJson?: string | null;
  }) => void | Promise<unknown>;
  readonly addingClientContact?: boolean;
  readonly onAddClientContact?: (input: {
    name: string;
    email: string;
    role: string;
  }) => Promise<ClientContact>;
  readonly onAssignIssue?: (input: {
    issueId: string;
    kind: "issue";
    assigneeId: string | null;
  }) => void | Promise<unknown>;
  readonly onConvertToService?: (item: ResolvableOpenItem) => void;
  readonly onConvertToConstraint?: (item: ResolvableOpenItem) => void;
  readonly onConvertToRisk?: (item: ResolvableOpenItem) => void;
  readonly onCheckBlastRadius?: (item: ResolvableOpenItem) => void;
  readonly onSetDueDate?: (input: {
    issueId: string;
    dueDate: string | null;
  }) => void | Promise<unknown>;
}

export function isResolvedItem(item: OpenItem): boolean {
  return item.status === "RESOLVED" || item.status === "DISMISSED";
}
