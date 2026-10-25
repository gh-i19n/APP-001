"use client";

import { ConflictQuestion } from "@/features/concept/components/conflict-question";
import { IssueAssigneeControl } from "@/features/concept/components/issue-assignee-control";
import { PlanningIssueEscalationFlow } from "@/features/concept/components/planning-issue-escalation-flow";
import { ResolutionField } from "@/features/concept/components/resolution-field-registry";
import { useIssueEscalationStatus } from "@/features/concept/hooks/use-planning";
import type {
  OpenItem,
  ResolutionEngineProps,
  ResolvableOpenItem,
} from "@/features/concept/types/resolution-engine-types";
import { isResolvedItem } from "@/features/concept/types/resolution-engine-types";
import { feedback } from "@/infrastructure/services/feedback";
import type { ClientContact } from "@eventorch/api/contracts/corporate-planning";
import {
  answerValue,
  coerceResolutionValue,
  formatResolutionAnswerValue,
  parseResolutionSchema,
  type ResolutionFieldSchema,
  validateResolutionValue,
} from "@eventorch/event-documents/utilities/resolution-schema";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { ConfirmDialog } from "@eventorch/ui/components/confirm-dialog";
import { DatePicker } from "@eventorch/ui/components/inputs/index";
import { cn } from "@eventorch/ui/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@eventorch/ui/primitives/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@eventorch/ui/primitives/dropdown-menu";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";

const SEVERITY_DOT: Record<OpenItem["severity"], string> = {
  LOW: "bg-foreground-muted",
  MEDIUM: "bg-warning",
  HIGH: "bg-warning",
  CRITICAL: "bg-danger",
};

function isPriorityItem(item: OpenItem): boolean {
  return item.severity === "HIGH" || item.severity === "CRITICAL";
}

/** Plain-language stand-in for "REQUIRED" — planners, not engineers, read this. */
function NeedsThisFirstTag() {
  return (
    <span className={cn("text-xs font-semibold text-warning")}>
      Needs this first
    </span>
  );
}

function StatusPill({ children }: { readonly children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium text-foreground-muted",
      )}
    >
      {children}
    </span>
  );
}

const SEVERITY_HOVER: Record<OpenItem["severity"], string> = {
  LOW: "hover:border-foreground-muted/30 hover:bg-surface-subtle",
  MEDIUM: "hover:border-warning/40 hover:bg-warning-subtle/20",
  HIGH: "hover:border-warning/40 hover:bg-warning-subtle/20",
  CRITICAL: "hover:border-danger/30 hover:bg-danger-subtle/20",
};

const SEVERITY_ACTIVE: Record<OpenItem["severity"], string> = {
  LOW: "border-foreground-muted/30 bg-surface-subtle",
  MEDIUM: "border-warning/40 bg-warning-subtle/20",
  HIGH: "border-warning/40 bg-warning-subtle/20",
  CRITICAL: "border-danger/30 bg-danger-subtle/20",
};

function parseAffectedCategories(json?: string | null): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json) as { serviceCategories?: string[] };
    return parsed.serviceCategories ?? [];
  } catch {
    return [];
  }
}

function formatCategory(slug: string): string {
  if (slug === "all") return "All services";
  return slug
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

const GAP_TYPE_LABEL: Record<string, string> = {
  INFORMATION_GAP: "Info needed",
  DECISION_GAP: "Decision required",
  PLANNING_GAP: "Planning gap",
};

const GAP_TYPE_CLASS: Record<string, string> = {
  INFORMATION_GAP: "bg-surface-subtle text-primary",
  DECISION_GAP: "bg-warning-subtle/20 text-warning",
  PLANNING_GAP: "bg-surface-subtle text-foreground-muted",
};

const ITEM_TYPE_LABEL: Record<string, string> = {
  MISSING_INFORMATION: "Missing",
  AMBIGUOUS_INFORMATION: "Ambiguous",
  CONFLICTING_INFORMATION: "Conflict",
  INVALID_INFORMATION: "Invalid",
  CLIENT_DECISION: "Client decision",
  PLANNER_DECISION: "Planner decision",
  BUDGET_DECISION: "Budget",
  FEASIBILITY_CHECK: "Feasibility",
  RISK_ACCEPTANCE: "Risk acceptance",
};

function hasActionableAnswer(value: unknown): boolean {
  if (value === null || value === undefined || value === false) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value).length > 0;
  return true;
}

function formatBriefValue(
  value: unknown,
  field: ResolutionFieldSchema,
  currency?: string | null,
): string | null {
  if (
    typeof value === "string" &&
    (value.startsWith("[") || value.startsWith("{"))
  ) {
    try {
      const entries: unknown = JSON.parse(value);
      if (Array.isArray(entries)) {
        if (
          entries.some((entry) => entry !== null && typeof entry === "object")
        ) {
          return JSON.stringify(entries, null, 2);
        }
        return formatResolutionAnswerValue(entries, field, currency);
      }
      if (entries !== null && typeof entries === "object") {
        return JSON.stringify(entries, null, 2);
      }
    } catch {
      // A plain text fact may start with a bracket.
    }
  }
  return formatResolutionAnswerValue(value, field, currency);
}

export function resolutionFieldFor(
  item: ResolvableOpenItem,
): ResolutionFieldSchema {
  return (
    parseResolutionSchema(item.answerSchemaJson)?.field ?? {
      key: "value",
      label: item.label,
      valueType: "STRING",
      control: "INVALID_SCHEMA",
      required: true,
      placeholder: null,
      options: [],
      constraints: {},
    }
  );
}

/**
 * The right-hand action cluster on an open item row: review buttons for a
 * submitted answer (approve/reject), a resolve button for decisions the
 * current user can make directly, and an overflow menu (assign, due date,
 * escalate, or reopen) for everything else. Which buttons show is entirely
 * driven by the boolean `can*` props passed in — this component makes no
 * permission decisions of its own.
 */
function OpenItemActions({
  assigned,
  escalated,
  canAssign,
  canEscalate,
  canResolveDecision,
  fieldDecision,
  resolved,
  disabled,
  canConvertToRisk,
  canCheckBlastRadius,
  convertedRiskId,
  convertedRiskDescription,
  hasDueDate,
  canSetDueDate,
  onAssign,
  onEscalate,
  onSetDueDate,
  onConvertToRisk,
  onCheckBlastRadius,
  onResolveDecision,
  canReviewAnswer,
  onApproveAnswer,
  onRejectAnswer,
  canDismiss,
  canReopen,
  onDismiss,
  onReopen,
  workspace,
}: {
  readonly assigned: boolean;
  readonly escalated: boolean;
  readonly canAssign: boolean;
  readonly canEscalate: boolean;
  readonly canResolveDecision: boolean;
  readonly fieldDecision: boolean;
  readonly resolved: boolean;
  readonly disabled: boolean;
  readonly canConvertToRisk: boolean;
  readonly canCheckBlastRadius: boolean;
  readonly convertedRiskId?: string | null;
  readonly convertedRiskDescription?: string | null;
  readonly hasDueDate: boolean;
  readonly canSetDueDate: boolean;
  readonly onAssign: () => void;
  readonly onEscalate: () => void;
  readonly onSetDueDate: () => void;
  readonly onConvertToRisk: () => void;
  readonly onCheckBlastRadius: () => void;
  readonly onResolveDecision: () => void;
  readonly canReviewAnswer: boolean;
  readonly onApproveAnswer: () => void;
  readonly onRejectAnswer: () => void;
  readonly canDismiss: boolean;
  readonly canReopen: boolean;
  readonly onDismiss: () => Promise<void>;
  readonly onReopen: () => void;
  readonly workspace: boolean;
}) {
  const [dismissOpen, setDismissOpen] = useState(false);
  const [dismissPending, setDismissPending] = useState(false);
  const alreadyConverted = Boolean(convertedRiskId ?? convertedRiskDescription);
  const convertedLabel = alreadyConverted ? "Added to risk register" : null;

  const hasSecondaryActions =
    canAssign ||
    canSetDueDate ||
    canEscalate ||
    canDismiss ||
    canReopen ||
    canCheckBlastRadius ||
    alreadyConverted ||
    (resolved && canConvertToRisk);

  return (
    <>
      <div
        className={cn(
          "flex shrink-0 items-center gap-1.5",
          workspace && "max-sm:w-full max-sm:justify-end",
        )}
        onClick={(event) => event.stopPropagation()}
      >
        {canReviewAnswer && (
          <>
            <ActionButton
              className={cn(
                "h-7 px-2.5 text-xs",
                workspace && "max-sm:min-h-11",
              )}
              isDisabled={disabled}
              onClick={onRejectAnswer}
              size="sm"
              type="button"
              variant="secondary"
            >
              Reject change
            </ActionButton>
            <ActionButton
              className={cn(
                "h-7 px-2.5 text-xs",
                workspace && "max-sm:min-h-11",
              )}
              isDisabled={disabled}
              onClick={onApproveAnswer}
              size="sm"
              type="button"
              variant="primary"
            >
              Approve change
            </ActionButton>
          </>
        )}
        {canResolveDecision && (
          <ActionButton
            className={cn(
              "h-7 px-2.5 text-xs",
              workspace && "max-sm:min-h-11 max-sm:flex-1",
            )}
            isDisabled={disabled}
            onClick={onResolveDecision}
            size="sm"
            type="button"
            variant="primary"
          >
            {fieldDecision ? "Resolve decision" : "Resolve"}
          </ActionButton>
        )}
        {hasSecondaryActions && (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <ActionButton
                ariaLabel="More actions"
                className={cn(
                  "size-7 shrink-0 border-border text-foreground-muted hover:bg-surface-subtle hover:text-foreground",
                  workspace && "max-sm:size-11",
                )}
                icon={<Icon name="MoreHorizontal" size={15} />}
                isIconOnly
                size="icon"
                title="More contradiction actions"
                type="button"
                variant="ghost"
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className={cn("min-w-52 border-border bg-surface")}
            >
              {canAssign && (
                <DropdownMenuItem
                  disabled={disabled}
                  className={cn("cursor-pointer text-xs")}
                  onSelect={onAssign}
                >
                  <Icon name="User" size={14} />
                  {assigned ? "Change assignment" : "Assign internally"}
                </DropdownMenuItem>
              )}
              {canSetDueDate && (
                <DropdownMenuItem
                  disabled={disabled}
                  className={cn("cursor-pointer text-xs")}
                  onSelect={onSetDueDate}
                >
                  <Icon name="Calendar" size={14} />
                  {hasDueDate ? "Change due date" : "Set due date"}
                </DropdownMenuItem>
              )}
              {canEscalate && (
                <DropdownMenuItem
                  disabled={disabled}
                  className={cn("cursor-pointer text-xs")}
                  onSelect={onEscalate}
                >
                  <Icon name="Export" size={14} />
                  {escalated ? "Resend to client" : "Escalate to client"}
                </DropdownMenuItem>
              )}
              {canDismiss && (
                <DropdownMenuItem
                  disabled={disabled}
                  onSelect={() => setDismissOpen(true)}
                >
                  <Icon name="CloseCircle" size={14} />
                  Dismiss contradiction
                </DropdownMenuItem>
              )}
              {canReopen && (
                <DropdownMenuItem disabled={disabled} onSelect={onReopen}>
                  <Icon name="Refresh" size={14} />
                  Reopen contradiction
                </DropdownMenuItem>
              )}
              {alreadyConverted ? (
                <DropdownMenuItem disabled className={cn("text-xs")}>
                  <Icon name="TickCircle" size={14} />
                  {convertedLabel}
                </DropdownMenuItem>
              ) : resolved && canConvertToRisk ? (
                <DropdownMenuItem
                  disabled={disabled}
                  className={cn("cursor-pointer text-xs")}
                  onSelect={onConvertToRisk}
                >
                  <Icon name="Flash" size={14} />
                  Convert to risk
                </DropdownMenuItem>
              ) : (
                canCheckBlastRadius && (
                  <DropdownMenuItem
                    disabled={disabled}
                    className={cn("cursor-pointer text-xs")}
                    onSelect={onCheckBlastRadius}
                  >
                    <Icon name="Flash" size={14} />
                    Check blast radius
                  </DropdownMenuItem>
                )
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <ConfirmDialog
        open={dismissOpen}
        onOpenChange={setDismissOpen}
        title="Dismiss this contradiction?"
        description="It will stop blocking the Brief. The contradiction remains visible and can be reopened later."
        confirmLabel="Dismiss contradiction"
        isPending={dismissPending}
        pendingLabel="Dismissing…"
        onConfirm={() => {
          setDismissPending(true);
          void onDismiss()
            .then(() => setDismissOpen(false))
            .catch(() => undefined)
            .finally(() => setDismissPending(false));
        }}
      />
    </>
  );
}

/**
 * One row in the resolution queue for a single open planning item (a
 * brief contradiction, decision, or missing-workstream gap). Renders a
 * different layout depending on the item's current mode — resolved,
 * answered-awaiting-approval, escalated, or one of several in-place editing
 * modes (resolve/decision/assign/escalate/due-date) — so the reader/owner
 * only ever sees the controls relevant to what happens next.
 */
export function ResolutionItemCard({
  item,
  appearance = "cards",
  eventId,
  saving,
  currency,
  clientContacts,
  currentUserId,
  canManageQuestions = true,
  canApproveQuestions = true,
  canResolveAssignedQuestions = true,
  onResolveIssue,
  onAddService,
  onEscalateIssue,
  addingClientContact = false,
  onAddClientContact,
  internalAssignees = [],
  onAssignIssue,
  onConvertToRisk,
  onCheckBlastRadius,
  onSetDueDate,
  onApproveAnswer,
  onRejectAnswer,
  onDismissIssue,
  onReopenIssue,
}: {
  readonly item: OpenItem;
  readonly appearance?: "cards" | "workspace";
  readonly eventId?: string;
  readonly saving: boolean;
  readonly currency?: ResolutionEngineProps["currency"];
  readonly clientContacts?: ReadonlyArray<ClientContact>;
  readonly briefConfirmed?: boolean;
  readonly currentUserId?: string | null;
  readonly canManageQuestions?: boolean;
  readonly canApproveQuestions?: boolean;
  readonly canResolveAssignedQuestions?: boolean;
  readonly onResolveIssue: ResolutionEngineProps["onResolveIssue"];
  readonly onAddService: ResolutionEngineProps["onAddService"];
  readonly onEscalateIssue?: ResolutionEngineProps["onEscalateIssue"];
  readonly addingClientContact?: boolean;
  readonly onAddClientContact?: ResolutionEngineProps["onAddClientContact"];
  readonly internalAssignees?: ResolutionEngineProps["internalAssignees"];
  readonly onAssignIssue?: ResolutionEngineProps["onAssignIssue"];
  readonly onConvertToRisk?: ResolutionEngineProps["onConvertToRisk"];
  readonly onCheckBlastRadius?: ResolutionEngineProps["onCheckBlastRadius"];
  readonly onSetDueDate?: ResolutionEngineProps["onSetDueDate"];
  readonly onApproveAnswer?: ResolutionEngineProps["onApproveAnswer"];
  readonly onRejectAnswer?: ResolutionEngineProps["onRejectAnswer"];
  readonly onDismissIssue?: ResolutionEngineProps["onDismissIssue"];
  readonly onReopenIssue?: ResolutionEngineProps["onReopenIssue"];
}) {
  const resolved = isResolvedItem(item);
  const answered = item.status === "ANSWERED";
  const [mode, setMode] = useState<
    | "idle"
    | "resolve"
    | "decision"
    | "confirm-decision"
    | "assign"
    | "escalate"
    | "due-date"
  >("idle");
  const [localEscalated, setLocalEscalated] = useState(false);
  const [pendingDecisionAnswer, setPendingDecisionAnswer] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const isEscalated = item.status === "ESCALATED" || localEscalated;
  const escalationStatus = useIssueEscalationStatus(
    eventId,
    isEscalated ? item.id : undefined,
  );
  const contacts = clientContacts ?? [];
  const field =
    item.kind === "empty-workstream" ? null : resolutionFieldFor(item);
  const affectedCategories = parseAffectedCategories(item.affectedObjectsJson);
  const gapLabel =
    item.gapType != null ? (GAP_TYPE_LABEL[item.gapType] ?? null) : null;
  const gapClass =
    item.gapType != null
      ? (GAP_TYPE_CLASS[item.gapType] ??
        "bg-surface-subtle text-foreground-muted")
      : null;
  const itemLabel =
    item.resolutionItemType != null
      ? (ITEM_TYPE_LABEL[item.resolutionItemType] ?? null)
      : null;
  const methods = useForm<Record<string, unknown>>({
    defaultValues: {
      [field?.key ?? "value"]:
        resolved && field ? answerValue(item.answerJson, field.key) : "",
    },
  });
  const assigneeControl =
    item.kind !== "empty-workstream" && onAssignIssue ? (
      <IssueAssigneeControl
        assignees={internalAssignees}
        value={item.assignedTo}
        disabled={saving}
        onValueChange={(assigneeId) =>
          Promise.resolve(
            onAssignIssue({ issueId: item.id, kind: item.kind, assigneeId }),
          )
        }
        onClose={() => setMode("idle")}
      />
    ) : null;
  const alreadyConverted = Boolean(
    item.kind !== "empty-workstream" && item.convertedRiskId,
  );
  const resolvedValue =
    (resolved || answered) && field
      ? answerValue(item.answerJson, field.key)
      : null;
  const submittedAnswer = formatResolutionAnswerValue(
    resolvedValue,
    field,
    currency,
  );
  const actionableAnswer = !resolved || hasActionableAnswer(resolvedValue);
  const actions =
    item.kind !== "empty-workstream" ? (
      <OpenItemActions
        assigned={Boolean(item.assignedTo)}
        escalated={isEscalated}
        canAssign={canManageQuestions && Boolean(onAssignIssue) && !resolved}
        canEscalate={
          canManageQuestions &&
          Boolean(onEscalateIssue) &&
          !resolved &&
          !answered
        }
        resolved={resolved}
        disabled={saving || !actionableAnswer}
        canConvertToRisk={
          item.status === "RESOLVED" &&
          actionableAnswer &&
          !alreadyConverted &&
          Boolean(onConvertToRisk)
        }
        canCheckBlastRadius={
          !resolved &&
          Boolean(onCheckBlastRadius) &&
          (item.severity === "HIGH" || item.severity === "CRITICAL")
        }
        canResolveDecision={
          !resolved &&
          !answered &&
          !(item.fieldDecision && item.comparisonUnavailable) &&
          (canApproveQuestions ||
            (canResolveAssignedQuestions && item.assignedTo === currentUserId))
        }
        canReviewAnswer={
          answered &&
          canApproveQuestions &&
          Boolean(onApproveAnswer) &&
          Boolean(onRejectAnswer)
        }
        onApproveAnswer={() => {
          void (async () => {
            try {
              await onApproveAnswer?.({
                issueId: item.id,
                applyToEventDetails: false,
              });
              feedback.success("Answer approved");
            } catch (error) {
              feedback.error(error, "Could not approve the answer. Try again.");
            }
          })();
        }}
        onRejectAnswer={() => {
          void (async () => {
            try {
              await onRejectAnswer?.({ issueId: item.id });
              feedback.success(
                "Answer rejected. The contradiction is open again.",
              );
            } catch (error) {
              feedback.error(error, "Could not reject the answer. Try again.");
            }
          })();
        }}
        canDismiss={
          canApproveQuestions &&
          !item.fieldDecision &&
          (item.status === "OPEN" ||
            item.status === "REOPENED" ||
            item.status === "ESCALATED") &&
          Boolean(onDismissIssue)
        }
        canReopen={
          canApproveQuestions &&
          resolved &&
          !(item.kind === "issue" && item.fieldDecision) &&
          Boolean(onReopenIssue)
        }
        onDismiss={async () => {
          try {
            await onDismissIssue?.({ issueId: item.id });
            feedback.success("Contradiction dismissed");
          } catch (error) {
            feedback.error(
              error,
              "Could not dismiss the contradiction. Try again.",
            );
            throw error;
          }
        }}
        onReopen={() => {
          void (async () => {
            try {
              await onReopenIssue?.({ issueId: item.id });
              feedback.success("Contradiction reopened");
            } catch (error) {
              feedback.error(
                error,
                "Could not reopen the contradiction. Try again.",
              );
            }
          })();
        }}
        workspace={appearance === "workspace"}
        fieldDecision={Boolean(item.fieldDecision)}
        convertedRiskId={item.convertedRiskId}
        convertedRiskDescription={item.convertedRiskDescription}
        hasDueDate={Boolean(item.dueDate)}
        canSetDueDate={
          item.kind === "issue" &&
          canManageQuestions &&
          Boolean(onSetDueDate) &&
          !resolved
        }
        onAssign={() => setMode("assign")}
        onEscalate={() => setMode("escalate")}
        onSetDueDate={() => setMode("due-date")}
        onResolveDecision={() =>
          setMode(item.fieldDecision ? "decision" : "resolve")
        }
        onConvertToRisk={() => onConvertToRisk?.(item)}
        onCheckBlastRadius={() => onCheckBlastRadius?.(item)}
      />
    ) : null;

  const resolve = methods.handleSubmit(async (values) => {
    if (!field || item.kind === "empty-workstream") return;
    const rawValue = values[field.key];
    const error = validateResolutionValue(rawValue, field);
    if (error) {
      methods.setError(field.key, { type: "validate", message: error });
      return;
    }
    const value = coerceResolutionValue(rawValue, field.valueType);
    const answer = { [field.key]: value };
    setActionError(null);
    if (item.kind === "issue" && item.fieldDecision) {
      setPendingDecisionAnswer(answer);
      setMode("confirm-decision");
      return;
    }
    try {
      await onResolveIssue({
        issueId: item.id,
        answer,
        applyToEventDetails: false,
      });
      feedback.success("Answer recorded");
      setMode("idle");
    } catch (error) {
      setActionError("The answer could not be saved. Check it and try again.");
      feedback.error(error, "The answer could not be saved. Try again.");
    }
  });

  const confirmDecision = async () => {
    if (
      !pendingDecisionAnswer ||
      item.kind !== "issue" ||
      !item.fieldDecision
    ) {
      return;
    }
    setActionError(null);
    try {
      await onResolveIssue({
        issueId: item.id,
        answer: pendingDecisionAnswer,
        applyToEventDetails: false,
      });
      feedback.success("Decision recorded");
      setPendingDecisionAnswer(null);
      setMode("idle");
    } catch (error) {
      setActionError("The decision could not be saved. Try again.");
      feedback.error(error, "The decision could not be saved. Try again.");
    }
  };

  if (item.status === "DISMISSED") {
    return (
      <li
        className={cn(
          "flex items-center gap-3 rounded-md bg-surface-subtle p-3",
        )}
      >
        <Icon name="CloseCircle" size={16} />
        <div className={cn("min-w-0 flex-1")}>
          <p className={cn("m-0 text-sm font-medium text-foreground")}>
            {item.label}
          </p>
          <p className={cn("m-0 mt-1 text-xs text-foreground-muted")}>
            Dismissed · Does not block the Brief
          </p>
        </div>
        {actions}
      </li>
    );
  }

  if (resolved) {
    const resolvedAnswer = formatResolutionAnswerValue(
      resolvedValue,
      field,
      currency,
    );
    return (
      <li
        className={cn(
          "flex items-start gap-2.5 bg-surface border border-border rounded-md p-2.5",
          appearance === "workspace" && "max-sm:flex-col",
        )}
      >
        <span
          className={cn("mt-1 size-1.5 shrink-0 rounded-full bg-success")}
        />
        <div className={cn("min-w-0 flex-1")}>
          <div
            className={cn(
              "font-medium text-foreground-muted leading-snug line-through decoration-ink-5",
              appearance === "workspace" ? "text-sm" : "text-xs",
            )}
          >
            {item.label}
          </div>
          {resolvedAnswer ? (
            <p
              className={cn("m-0 mt-1 text-xs leading-relaxed text-foreground")}
            >
              <span className={cn("font-semibold text-foreground-muted")}>
                Answer:{" "}
              </span>
              {resolvedAnswer}
            </p>
          ) : null}
          {item.convertedRiskId ? (
            <span
              className={cn("mt-0.5 block text-xs font-medium text-success")}
            >
              Added to risk register
            </span>
          ) : item.resolvedAt ? (
            <span
              className={cn(
                "mt-0.5 block font-mono text-xs text-foreground-muted",
              )}
            >
              resolved
            </span>
          ) : null}
          {mode === "assign" && assigneeControl ? (
            <div className={cn("mt-2")}>{assigneeControl}</div>
          ) : null}
        </div>
        {actions}
      </li>
    );
  }

  if (answered) {
    return (
      <li
        className={cn(
          "flex items-start gap-2.5 rounded-md border border-warning/30 bg-warning/5 p-2.5",
          appearance === "workspace" && "max-sm:flex-col",
        )}
      >
        <span
          className={cn("mt-1 size-1.5 shrink-0 rounded-full bg-warning")}
        />
        <div className={cn("min-w-0 flex-1")}>
          <div
            className={cn(
              "font-medium leading-snug text-foreground",
              appearance === "workspace" ? "text-sm" : "text-xs",
            )}
          >
            {item.label}
          </div>
          <p className={cn("m-0 mt-1 text-xs text-foreground-muted")}>
            Answer submitted — awaiting Concept approval. The plan has not
            changed yet.
          </p>
          {submittedAnswer ? (
            <div
              className={cn(
                "mt-2 rounded-md border border-border bg-surface px-2.5 py-2 text-xs text-foreground",
              )}
            >
              <div className={cn("font-semibold text-foreground-muted")}>
                Reviewer selected
              </div>
              <div className={cn("mt-0.5")}>{submittedAnswer}</div>
            </div>
          ) : item.proposedValue ? (
            <div
              className={cn(
                "mt-2 rounded-md border border-border bg-surface px-2.5 py-2 text-xs text-foreground",
              )}
            >
              <div className={cn("font-semibold text-foreground-muted")}>
                Proposed value
              </div>
              <div className={cn("mt-0.5")}>{item.proposedValue}</div>
            </div>
          ) : null}
          {actions}
        </div>
      </li>
    );
  }

  if (isEscalated && mode === "idle") {
    return (
      <li
        className={cn("rounded-md border border-warning/20 bg-surface p-2.5")}
      >
        <div
          className={cn(
            "flex items-start gap-2.5",
            appearance === "workspace" && "max-sm:flex-col",
          )}
        >
          <span
            className={cn("mt-1 size-1.5 shrink-0 rounded-full bg-warning")}
          />
          <div className={cn("min-w-0 flex-1")}>
            <div className={cn("mb-1 flex flex-wrap items-center gap-2")}>
              {isPriorityItem(item) ? <NeedsThisFirstTag /> : null}
              <StatusPill>
                {escalationStatus.data?.expired
                  ? "Client request expired"
                  : "Awaiting client response"}
              </StatusPill>
            </div>
            <div
              className={cn(
                "font-medium text-foreground leading-snug",
                appearance === "workspace" ? "text-sm" : "text-xs",
              )}
            >
              {item.label}
            </div>
            {escalationStatus.data?.clientName && (
              <p className={cn("m-0 mt-2 text-xs text-foreground-muted")}>
                Sent to {escalationStatus.data.clientName}
                {escalationStatus.data.expired
                  ? " · Resend to request an answer"
                  : ""}
              </p>
            )}
          </div>
          {actions}
        </div>
      </li>
    );
  }

  if (item.kind === "empty-workstream") {
    return (
      <li
        className={cn(
          "group flex items-start gap-2.5 bg-surface border border-border rounded-md p-2.5 transition-colors",
          appearance === "workspace" && "max-sm:flex-col",
          SEVERITY_HOVER[item.severity],
        )}
      >
        <span
          className={cn(
            "mt-1 size-1.5 shrink-0 rounded-full",
            SEVERITY_DOT[item.severity],
          )}
        />
        <div className={cn("min-w-0 flex-1")}>
          <div
            className={cn(
              "font-medium text-foreground leading-snug",
              appearance === "workspace" ? "text-sm" : "text-xs",
            )}
          >
            {item.label}
          </div>
        </div>
        <ActionButton
          type="button"
          variant="ghost"
          isDisabled={saving}
          onClick={() => onAddService({ workstreamId: item.workstreamId! })}
          className={cn(
            "mt-0.5 h-auto shrink-0 gap-1 p-0 text-xs font-semibold text-primary shadow-none hover:bg-transparent hover:text-primary",
          )}
          icon={<Icon name="Add" size={10} />}
          isLeftIconVisible
        >
          Add service
        </ActionButton>
      </li>
    );
  }

  if (!field) return null;

  if (mode === "escalate") {
    if (!eventId || item.kind !== "issue" || !onEscalateIssue) return null;

    return (
      <li className={cn("bg-surface")}>
        <PlanningIssueEscalationFlow
          addingContact={addingClientContact}
          clientContacts={contacts}
          onAddContact={onAddClientContact}
          onCancel={() => setMode("idle")}
          onSend={async (contact) => {
            await onEscalateIssue({
              answerSchemaJson: item.answerSchemaJson,
              clientEmail: contact.email,
              clientName: contact.name,
              issueId: item.id,
              kind: "issue",
            });
          }}
          onSent={() => {
            setLocalEscalated(true);
            setMode("idle");
          }}
          question={item.label}
        />
      </li>
    );
  }

  if (
    item.kind === "issue" &&
    item.fieldDecision &&
    field &&
    (mode === "decision" || mode === "resolve" || mode === "confirm-decision")
  ) {
    const decide = (value: unknown) => {
      try {
        setPendingDecisionAnswer({
          [field.key]: coerceResolutionValue(value, field.valueType),
        });
        setActionError(null);
        setMode("confirm-decision");
      } catch {
        setActionError(
          "This value could not be selected. Enter another value.",
        );
      }
    };
    const cancelDecision = () => {
      setMode("idle");
      setPendingDecisionAnswer(null);
      setActionError(null);
    };
    const selectedAnswer = pendingDecisionAnswer?.[field.key];
    const structuredValue =
      item.proposedValue?.startsWith("[") ||
      item.proposedValue?.startsWith("{");
    return (
      <li className={cn("bg-surface border rounded-md p-2.5")}>
        <div className={cn("flex items-center gap-2.5")}>
          <span
            className={cn(
              "size-1.5 shrink-0 rounded-full",
              SEVERITY_DOT[item.severity],
            )}
          />
          <div
            className={cn("min-w-0 flex-1 text-xs font-medium text-foreground")}
          >
            {item.label}
          </div>
          {actions}
        </div>
        <Dialog
          open={mode === "decision" || mode === "resolve"}
          onOpenChange={(open) => {
            if (!open) cancelDecision();
          }}
        >
          <DialogContent className={cn("sm:max-w-4xl")}>
            <DialogHeader>
              <DialogTitle>Resolve brief contradiction</DialogTitle>
              <DialogDescription>
                Choose the value to keep in the Brief Understanding. Event
                details synchronize when all contradictions are resolved.
              </DialogDescription>
            </DialogHeader>
            {mode === "decision" ? (
              <>
                <div className={cn("mt-6 grid gap-3 sm:grid-cols-2")}>
                  <div className={cn("flex flex-col gap-2")}>
                    <p
                      className={cn(
                        "m-0 flex items-center gap-1.5 text-xs font-medium text-success",
                      )}
                    >
                      <span aria-hidden="true">
                        <Icon name="Import" size={14} />
                      </span>
                      Uploaded brief
                    </p>
                    <div
                      className={cn(
                        "flex flex-1 flex-col rounded-md bg-surface-subtle p-3",
                      )}
                    >
                      <div className={cn("flex-1")}>
                        <p
                          className={cn(
                            "m-0 mt-1 whitespace-pre-wrap wrap-break-word text-sm font-normal text-foreground",
                          )}
                        >
                          {formatBriefValue(
                            item.proposedValue,
                            field,
                            currency,
                          ) ?? "—"}
                        </p>
                      </div>
                      <ActionButton
                        className={cn("mt-5 self-start")}
                        isDisabled={
                          saving ||
                          item.comparisonUnavailable ||
                          item.proposedValue == null
                        }
                        onClick={() =>
                          item.proposedValue != null &&
                          decide(item.proposedValue)
                        }
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        Use brief value
                      </ActionButton>
                    </div>
                  </div>
                  <div className={cn("flex flex-col gap-2")}>
                    <p
                      className={cn(
                        "m-0 flex items-center gap-1.5 text-xs font-medium text-warning",
                      )}
                    >
                      <span aria-hidden="true">
                        <Icon name="Export" size={14} />
                      </span>
                      Current Understanding of the Brief
                    </p>
                    <div
                      className={cn(
                        "flex flex-1 flex-col rounded-md bg-surface-subtle p-3",
                      )}
                    >
                      <div className={cn("flex-1")}>
                        <p
                          className={cn(
                            "m-0 mt-1 whitespace-pre-wrap wrap-break-word text-sm font-normal text-foreground",
                          )}
                        >
                          {formatBriefValue(
                            item.fieldCurrentValue,
                            field,
                            currency,
                          ) ?? "—"}
                        </p>
                      </div>
                      <ActionButton
                        className={cn("mt-5 self-start")}
                        isDisabled={
                          saving ||
                          item.comparisonUnavailable ||
                          item.fieldCurrentValue == null
                        }
                        onClick={() =>
                          item.fieldCurrentValue != null &&
                          decide(item.fieldCurrentValue)
                        }
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        Keep understanding value
                      </ActionButton>
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <ActionButton
                    isDisabled={saving}
                    onClick={cancelDecision}
                    size="sm"
                    type="button"
                    variant="ghost"
                  >
                    Cancel
                  </ActionButton>
                  {!structuredValue ? (
                    <ActionButton
                      isDisabled={saving || item.comparisonUnavailable}
                      onClick={() => setMode("resolve")}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      Enter another value
                    </ActionButton>
                  ) : null}
                </DialogFooter>
              </>
            ) : (
              <FormProvider {...methods}>
                <form onSubmit={resolve} className={cn("flex flex-col gap-4")}>
                  <ResolutionField field={field} disabled={saving} />
                  {actionError ? (
                    <p role="alert" className={cn("m-0 text-sm text-danger")}>
                      {actionError}
                    </p>
                  ) : null}
                  <DialogFooter>
                    <ActionButton
                      isDisabled={saving}
                      onClick={() => setMode("decision")}
                      size="sm"
                      type="button"
                      variant="ghost"
                    >
                      Back
                    </ActionButton>
                    <ActionButton
                      isDisabled={saving}
                      size="sm"
                      type="submit"
                      variant="primary"
                    >
                      Continue
                    </ActionButton>
                  </DialogFooter>
                </form>
              </FormProvider>
            )}
          </DialogContent>
        </Dialog>
        <ConfirmDialog
          open={mode === "confirm-decision"}
          onOpenChange={(open) => {
            if (!open) setMode("decision");
          }}
          title="Confirm contradiction decision?"
          description={
            <>
              Keep{" "}
              <strong>
                {formatBriefValue(selectedAnswer, field, currency) ??
                  "the selected value"}
              </strong>{" "}
              in the Brief Understanding.
            </>
          }
          confirmLabel="Resolve contradiction"
          pendingLabel="Resolving…"
          isPending={saving}
          onConfirm={() => void confirmDecision()}
        >
          {actionError ? (
            <p role="alert" className={cn("m-0 text-sm text-danger")}>
              {actionError}
            </p>
          ) : null}
        </ConfirmDialog>
      </li>
    );
  }

  if (mode === "resolve") {
    return (
      <li
        className={cn(
          "bg-surface border rounded-md p-2.5 flex flex-col gap-2.5",
          SEVERITY_ACTIVE[item.severity],
        )}
      >
        <div
          className={cn(
            "flex items-start gap-2.5",
            appearance === "workspace" && "max-sm:flex-col",
          )}
        >
          <span
            className={cn(
              "mt-1 size-1.5 shrink-0 rounded-full",
              SEVERITY_DOT[item.severity],
            )}
          />
          <div className={cn("min-w-0 flex-1")}>
            {isPriorityItem(item) ? (
              <div className={cn("mb-1")}>
                <NeedsThisFirstTag />
              </div>
            ) : null}
            <div
              className={cn(
                "font-medium text-foreground leading-snug",
                appearance === "workspace" ? "text-sm" : "text-xs",
              )}
            >
              {item.label}
            </div>
            {item.reason ? (
              <p
                className={cn(
                  "m-0 mt-0.5 text-xs leading-snug text-foreground-muted",
                )}
              >
                {item.reason}
              </p>
            ) : null}
            {affectedCategories.length > 0 ? (
              <p className={cn("m-0 mt-1 text-xs text-foreground-muted")}>
                Affects: {affectedCategories.map(formatCategory).join(" · ")}
              </p>
            ) : null}
          </div>
          {actions}
        </div>
        <FormProvider {...methods}>
          <form onSubmit={resolve} className={cn("flex flex-col gap-2 pl-4.5")}>
            <ResolutionField field={field} disabled={saving} />
            <div className={cn("flex gap-1.5 flex-wrap")}>
              <ActionButton
                type="submit"
                variant="primary"
                size="sm"
                className={cn("h-6 px-2.5 text-xs")}
                ariaLabel={`resolve-${item.id}`}
                isDisabled={saving}
              >
                Confirm
              </ActionButton>
              <ActionButton
                type="button"
                variant="ghost"
                size="sm"
                className={cn("h-6 px-2 text-xs")}
                isDisabled={saving}
                onClick={() => setMode("idle")}
              >
                Cancel
              </ActionButton>
            </div>
          </form>
        </FormProvider>
        {actionError && (
          <p role="alert" className={cn("m-0 pl-4.5 text-sm text-danger")}>
            {actionError}
          </p>
        )}
      </li>
    );
  }

  if (mode === "assign") {
    return (
      <li>
        <Dialog
          open={mode === "assign"}
          onOpenChange={(open) => !open && setMode("idle")}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {item.assignedTo ? "Change assignment" : "Assign internally"}
              </DialogTitle>
              <DialogDescription>
                Select the teammate responsible for this planning item.
              </DialogDescription>
            </DialogHeader>
            {assigneeControl}
          </DialogContent>
        </Dialog>
      </li>
    );
  }

  if (mode === "due-date") {
    return (
      <li>
        <Dialog
          open={mode === "due-date"}
          onOpenChange={(open) => !open && setMode("idle")}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {item.dueDate ? "Change due date" : "Set due date"}
              </DialogTitle>
              <DialogDescription>
                Choose when this planning item is due.
              </DialogDescription>
            </DialogHeader>
            <DatePicker
              value={item.dueDate ?? undefined}
              placeholder="Select due date"
              onChange={(iso) => {
                void (async () => {
                  try {
                    await onSetDueDate?.({
                      issueId: item.id,
                      dueDate: iso || null,
                    });
                    feedback.success("Due date updated");
                    setMode("idle");
                  } catch (error) {
                    feedback.error(
                      error,
                      "Could not update the due date. Try again.",
                    );
                  }
                })();
              }}
            />
            <DialogFooter>
              {item.dueDate ? (
                <ActionButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  className={cn("text-danger")}
                  onClick={() => {
                    void (async () => {
                      try {
                        await onSetDueDate?.({
                          issueId: item.id,
                          dueDate: null,
                        });
                        feedback.success("Due date cleared");
                        setMode("idle");
                      } catch (error) {
                        feedback.error(
                          error,
                          "Could not clear the due date. Try again.",
                        );
                      }
                    })();
                  }}
                >
                  Clear
                </ActionButton>
              ) : null}
              <ActionButton
                type="button"
                variant="ghost"
                size="sm"
                className={cn("h-9 px-3")}
                onClick={() => setMode("idle")}
              >
                Cancel
              </ActionButton>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </li>
    );
  }

  return (
    <li
      className={cn(
        "group flex items-start gap-2.5 bg-surface border border-border rounded-md p-2.5 transition-colors",
        appearance === "workspace" && "max-sm:flex-col",
        SEVERITY_HOVER[item.severity],
      )}
    >
      <span
        className={cn(
          "mt-1 size-1.5 shrink-0 rounded-full",
          SEVERITY_DOT[item.severity],
        )}
      />
      <div className={cn("min-w-0 flex-1")}>
        <div className={cn("mb-2 flex flex-wrap items-center gap-2")}>
          {isPriorityItem(item) ? <NeedsThisFirstTag /> : null}
          <StatusPill>{item.assignedTo ? "Assigned" : "Unassigned"}</StatusPill>
        </div>
        <div
          className={cn(
            "text-foreground leading-snug mb-4",
            appearance === "workspace" ? "text-sm" : "text-xs",
          )}
        >
          {/* For a brief-vs-Understanding conflict the wordy question hides two
              near-identical values behind quote marks. ConflictQuestion keeps
              the sentence but highlights them: the incoming brief value as the
              change, the current Understanding value as struck-through. Other
              item kinds render the label plainly. */}
          {item.kind === "issue" && item.fieldDecision ? (
            <ConflictQuestion
              currentValue={item.fieldCurrentValue}
              incomingValue={item.proposedValue}
              text={item.label}
            />
          ) : (
            item.label
          )}
        </div>
        {(gapLabel !== null || itemLabel !== null) && (
          <div className={cn("my-2 flex flex-wrap gap-2")}>
            {gapLabel !== null && gapClass !== null && (
              <span
                className={cn(
                  "inline-flex items-center rounded px-1.5 py-px text-xs font-light",
                  gapClass,
                )}
              >
                {gapLabel}
              </span>
            )}
            {itemLabel !== null && (
              <span
                className={cn(
                  "inline-flex items-center rounded bg-surface-subtle px-1.5 py-px text-xs font-light text-foreground-muted",
                )}
              >
                {itemLabel}
              </span>
            )}
          </div>
        )}
        {item.overdue ? (
          <span
            className={cn(
              "mt-0.5 inline-block rounded-full bg-danger-subtle px-1.5 py-px text-xs font-light text-danger",
            )}
          >
            Overdue
          </span>
        ) : (
          item.dueDate && (
            <span className={cn("mt-0.5 block text-xs text-foreground-muted")}>
              Due {item.dueDate}
            </span>
          )
        )}
        {item.reason && (
          <p
            className={cn(
              "m-0 mt-0.5 line-clamp-2 text-xs leading-snug text-foreground-muted",
            )}
          >
            {item.reason}
          </p>
        )}
        {affectedCategories.length > 0 && (
          <p className={cn("m-0 mt-1 text-xs italic")}>
            Affects: {affectedCategories.map(formatCategory).join(" · ")}
          </p>
        )}
      </div>
      {actions}
    </li>
  );
}
