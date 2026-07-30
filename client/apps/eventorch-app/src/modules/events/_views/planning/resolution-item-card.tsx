"use client";

import { MainButton } from "@eventorch/ui/lib/button";
import { DatePicker } from "@eventorch/ui/lib/inputs";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import { FormProvider, useForm } from "react-hook-form";
import { useState } from "react";
import type {
  OpenItem,
  ResolvableOpenItem,
  ResolutionEngineProps,
} from "./resolution-engine-types";
import { isResolvedItem } from "./resolution-engine-types";
import { ResolutionField } from "./resolution-field-registry";
import {
  answerValue,
  coerceResolutionValue,
  formatResolutionAnswerValue,
  parseResolutionSchema,
  type ResolutionFieldSchema,
  validateResolutionValue,
} from "./resolution-schema";
import { IssueAssigneeControl } from "./issue-assignee-control";
import type { ClientContact } from "../../types/corporate-planning";

const SEVERITY_DOT: Record<OpenItem["severity"], string> = {
  LOW: "bg-ink-5",
  MEDIUM: "bg-warn",
  HIGH: "bg-warn",
  CRITICAL: "bg-risk",
};

function isPriorityItem(item: OpenItem): boolean {
  return item.severity === "HIGH" || item.severity === "CRITICAL";
}

/** Plain-language stand-in for "REQUIRED" — planners, not engineers, read this. */
function NeedsThisFirstTag() {
  return (
    <span className="text-xs font-semibold uppercase tracking-wider text-warn">
      Needs this first
    </span>
  );
}

function StatusPill({ children }: { readonly children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-paper-2 px-2 py-0.5 text-xs font-medium text-ink-4">
      {children}
    </span>
  );
}

const SEVERITY_HOVER: Record<OpenItem["severity"], string> = {
  LOW: "hover:border-ink-5/30 hover:bg-paper-2",
  MEDIUM: "hover:border-warn/40 hover:bg-warn-tint/20",
  HIGH: "hover:border-warn/40 hover:bg-warn-tint/20",
  CRITICAL: "hover:border-risk/30 hover:bg-risk-tint/20",
};

const SEVERITY_ACTIVE: Record<OpenItem["severity"], string> = {
  LOW: "border-ink-5/30 bg-paper-2",
  MEDIUM: "border-warn/40 bg-warn-tint/20",
  HIGH: "border-warn/40 bg-warn-tint/20",
  CRITICAL: "border-risk/30 bg-risk-tint/20",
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
  INFORMATION_GAP: "bg-paper-2 text-accent",
  DECISION_GAP: "bg-warn-tint/20 text-warn",
  PLANNING_GAP: "bg-paper-2 text-ink-4",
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
 * escalate, convert) for everything else. Which buttons show is entirely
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
  canConvert,
  canConvertToConstraint,
  canConvertToRisk,
  canCheckBlastRadius,
  convertedServiceName,
  convertedTargetType,
  convertedConstraintServiceName,
  convertedRiskDescription,
  hasDueDate,
  canSetDueDate,
  onAssign,
  onEscalate,
  onSetDueDate,
  onConvert,
  onConvertToConstraint,
  onConvertToRisk,
  onCheckBlastRadius,
  onResolveDecision,
  canReviewAnswer,
  onApproveAnswer,
  onRejectAnswer,
}: {
  readonly assigned: boolean;
  readonly escalated: boolean;
  readonly canAssign: boolean;
  readonly canEscalate: boolean;
  readonly canResolveDecision: boolean;
  readonly fieldDecision: boolean;
  readonly resolved: boolean;
  readonly disabled: boolean;
  readonly canConvert: boolean;
  readonly canConvertToConstraint: boolean;
  readonly canConvertToRisk: boolean;
  readonly canCheckBlastRadius: boolean;
  readonly convertedServiceName?: string | null;
  readonly convertedTargetType?:
    | "SERVICE_REQUIREMENT"
    | "CONSTRAINT"
    | "RISK"
    | null;
  readonly convertedConstraintServiceName?: string | null;
  readonly convertedRiskDescription?: string | null;
  readonly hasDueDate: boolean;
  readonly canSetDueDate: boolean;
  readonly onAssign: () => void;
  readonly onEscalate: () => void;
  readonly onSetDueDate: () => void;
  readonly onConvert: () => void;
  readonly onConvertToConstraint: () => void;
  readonly onConvertToRisk: () => void;
  readonly onCheckBlastRadius: () => void;
  readonly onResolveDecision: () => void;
  readonly canReviewAnswer: boolean;
  readonly onApproveAnswer: () => void;
  readonly onRejectAnswer: () => void;
}) {
  const alreadyConverted = Boolean(
    convertedServiceName ??
    convertedConstraintServiceName ??
    convertedRiskDescription,
  );
  const convertedLabel =
    convertedTargetType === "CONSTRAINT"
      ? `Added as constraint to ${convertedConstraintServiceName ?? "service"}`
      : convertedTargetType === "RISK"
        ? "Added to risk graph"
        : convertedServiceName
          ? `Added to ${convertedServiceName}`
          : null;

  return (
    <div
      className="flex shrink-0 items-center gap-1.5"
      onClick={(event) => event.stopPropagation()}
    >
      {canReviewAnswer ? (
        <>
          <MainButton className="h-7 px-2.5 text-xs" isDisabled={disabled} onClick={onRejectAnswer} size="sm" type="button" variant="secondary">
            Reject change
          </MainButton>
          <MainButton className="h-7 px-2.5 text-xs" isDisabled={disabled} onClick={onApproveAnswer} size="sm" type="button" variant="primary">
            Approve change
          </MainButton>
        </>
      ) : null}
      {canResolveDecision ? (
        <MainButton
          className="h-7 px-2.5 text-xs"
          isDisabled={disabled}
          onClick={onResolveDecision}
          size="sm"
          type="button"
          variant="primary"
        >
          {fieldDecision ? "Resolve decision" : "Resolve"}
        </MainButton>
      ) : null}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="More actions"
            title="Assign internally, set a due date, or escalate to client"
            className="grid size-7 shrink-0 place-items-center rounded-md border border-rule text-ink-4 transition-colors hover:bg-paper-2 hover:text-ink"
          >
            <Icon name="MoreHorizontal" size={15} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="min-w-52 border-rule bg-paper"
        >
          {canAssign ? (
            <DropdownMenuItem
              disabled={disabled}
              className="cursor-pointer text-xs"
              onSelect={onAssign}
            >
              <Icon name="User" size={14} />
              {assigned ? "Change assignment" : "Assign internally"}
            </DropdownMenuItem>
          ) : null}
          {canSetDueDate ? (
            <DropdownMenuItem
              disabled={disabled}
              className="cursor-pointer text-xs"
              onSelect={onSetDueDate}
            >
              <Icon name="Calendar" size={14} />
              {hasDueDate ? "Change due date" : "Set due date"}
            </DropdownMenuItem>
          ) : null}
          {canEscalate ? (
            <DropdownMenuItem
              disabled={disabled}
              className="cursor-pointer text-xs"
              onSelect={onEscalate}
            >
              <Icon name="ExternalLink" size={14} />
              {escalated ? "Resend to client" : "Escalate to client"}
            </DropdownMenuItem>
          ) : null}
          {alreadyConverted ? (
            <DropdownMenuItem disabled className="text-xs">
              <Icon name="Check" size={14} />
              {convertedLabel}
            </DropdownMenuItem>
          ) : resolved ? (
            <>
              <DropdownMenuItem
                disabled={!canConvert || disabled}
                className="cursor-pointer text-xs"
                onSelect={onConvert}
              >
                <Icon name="Plus" size={14} />
                Convert to service requirement
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!canConvertToConstraint || disabled}
                className="cursor-pointer text-xs"
                onSelect={onConvertToConstraint}
              >
                <Icon name="AlertTriangle" size={14} />
                Convert to constraint
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!canConvertToRisk || disabled}
                className="cursor-pointer text-xs"
                onSelect={onConvertToRisk}
              >
                <Icon name="Flame" size={14} />
                Convert to risk
              </DropdownMenuItem>
            </>
          ) : canCheckBlastRadius ? (
            <DropdownMenuItem
              disabled={disabled}
              className="cursor-pointer text-xs"
              onSelect={onCheckBlastRadius}
            >
              <Icon name="Flame" size={14} />
              Check blast radius
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/**
 * One row in the resolution queue for a single open planning item (a
 * clarification question, decision, or missing-workstream gap). Renders a
 * different layout depending on the item's current mode — resolved,
 * answered-awaiting-approval, escalated, or one of several in-place editing
 * modes (resolve/decision/assign/escalate/due-date) — so the reader/owner
 * only ever sees the controls relevant to what happens next.
 */
export function ResolutionItemCard({
  item,
  saving,
  currency,
  clientContacts,
  briefConfirmed = false,
  briefEdited = false,
  currentUserId,
  canManageQuestions = true,
  canResolveAssignedQuestions = true,
  onResolveIssue,
  onAddService,
  onEscalateIssue,
  internalAssignees = [],
  onAssignIssue,
  onConvertToService,
  onConvertToConstraint,
  onConvertToRisk,
  onCheckBlastRadius,
  onSetDueDate,
  onApproveAnswer,
  onRejectAnswer,
  onResolved,
}: {
  readonly item: OpenItem;
  readonly saving: boolean;
  readonly currency?: ResolutionEngineProps["currency"];
  readonly clientContacts?: ReadonlyArray<ClientContact>;
  readonly briefConfirmed?: boolean;
  readonly briefEdited?: boolean;
  readonly currentUserId?: string | null;
  readonly canManageQuestions?: boolean;
  readonly canResolveAssignedQuestions?: boolean;
  readonly onResolveIssue: ResolutionEngineProps["onResolveIssue"];
  readonly onAddService: ResolutionEngineProps["onAddService"];
  readonly onEscalateIssue?: ResolutionEngineProps["onEscalateIssue"];
  readonly internalAssignees?: ResolutionEngineProps["internalAssignees"];
  readonly onAssignIssue?: ResolutionEngineProps["onAssignIssue"];
  readonly onConvertToService?: ResolutionEngineProps["onConvertToService"];
  readonly onConvertToConstraint?: ResolutionEngineProps["onConvertToConstraint"];
  readonly onConvertToRisk?: ResolutionEngineProps["onConvertToRisk"];
  readonly onCheckBlastRadius?: ResolutionEngineProps["onCheckBlastRadius"];
  readonly onSetDueDate?: ResolutionEngineProps["onSetDueDate"];
  readonly onApproveAnswer?: ResolutionEngineProps["onApproveAnswer"];
  readonly onRejectAnswer?: ResolutionEngineProps["onRejectAnswer"];
  readonly onResolved: (
    item: ResolvableOpenItem,
    answer: Readonly<Record<string, unknown>>,
    resolvedAt: string,
  ) => void;
}) {
  const resolved = isResolvedItem(item);
  const answered = item.status === "ANSWERED";
  const [mode, setMode] = useState<
    "idle" | "resolve" | "decision" | "assign" | "escalate" | "due-date"
  >("idle");
  const [localEscalated, setLocalEscalated] = useState(false);
  const isEscalated = item.status === "ESCALATED" || localEscalated;
  const [selectedContactEmail, setSelectedContactEmail] = useState("");
  const [escSaving, setEscSaving] = useState(false);
  const [escError, setEscError] = useState<string | null>(null);
  const contacts = clientContacts ?? [];
  const field =
    item.kind === "empty-workstream" ? null : resolutionFieldFor(item);
  const affectedCategories = parseAffectedCategories(item.affectedObjectsJson);
  const gapLabel =
    item.gapType != null ? (GAP_TYPE_LABEL[item.gapType] ?? null) : null;
  const gapClass =
    item.gapType != null
      ? (GAP_TYPE_CLASS[item.gapType] ?? "bg-paper-2 text-ink-4")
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
        onValueChange={(assigneeId) => {
          void onAssignIssue({ issueId: item.id, kind: item.kind, assigneeId });
        }}
        onClose={() => setMode("idle")}
      />
    ) : null;
  const alreadyConverted = Boolean(
    item.kind !== "empty-workstream" &&
    (item.convertedServiceName ??
      item.convertedConstraintServiceName ??
      item.convertedRiskId),
  );
  const resolvedValue =
    (resolved || answered) && field ? answerValue(item.answerJson, field.key) : null;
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
        canEscalate={canManageQuestions && Boolean(onEscalateIssue) && !resolved}
        resolved={resolved}
        disabled={saving || escSaving || !actionableAnswer}
        canConvert={
          item.status === "RESOLVED" &&
          actionableAnswer &&
          !alreadyConverted &&
          Boolean(onConvertToService)
        }
        canConvertToConstraint={
          item.status === "RESOLVED" &&
          actionableAnswer &&
          !alreadyConverted &&
          Boolean(onConvertToConstraint)
        }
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
          (canManageQuestions ||
            (canResolveAssignedQuestions && item.assignedTo === currentUserId))
        }
        canReviewAnswer={answered && canManageQuestions && Boolean(onApproveAnswer) && Boolean(onRejectAnswer)}
        onApproveAnswer={() => void onApproveAnswer?.({ issueId: item.id })}
        onRejectAnswer={() => void onRejectAnswer?.({ issueId: item.id })}
        fieldDecision={Boolean(item.fieldDecision)}
        convertedServiceName={item.convertedServiceName}
        convertedTargetType={item.convertedTargetType}
        convertedConstraintServiceName={item.convertedConstraintServiceName}
        convertedRiskDescription={item.convertedRiskDescription}
        hasDueDate={Boolean(item.dueDate)}
        canSetDueDate={
          item.kind === "issue" && canManageQuestions && Boolean(onSetDueDate) && !resolved
        }
        onAssign={() => setMode("assign")}
        onEscalate={() => setMode("escalate")}
        onSetDueDate={() => setMode("due-date")}
        onConvert={() => onConvertToService?.(item)}
        onResolveDecision={() =>
          setMode(item.fieldDecision ? "decision" : "resolve")
        }
        onConvertToConstraint={() => onConvertToConstraint?.(item)}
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
    await onResolveIssue({ issueId: item.id, answer });
    const resolvedAt = new Date().toISOString();
    onResolved(item, answer, resolvedAt);
    setMode("idle");
  });

  async function handleEscalate(e: React.FormEvent) {
    e.preventDefault();
    const contact = contacts.find((c) => c.email === selectedContactEmail);
    if (!contact) {
      setEscError("Select a client contact.");
      return;
    }
    setEscError(null);
    setEscSaving(true);
    try {
      await onEscalateIssue?.({
        issueId: item.id,
        kind: "issue",
        clientEmail: contact.email,
        clientName: contact.name,
        answerSchemaJson: item.kind === "issue" ? item.answerSchemaJson : null,
      });
      setLocalEscalated(true);
      setMode("idle");
      setSelectedContactEmail("");
    } catch {
      setEscError("Failed to send escalation. Please try again.");
    } finally {
      setEscSaving(false);
    }
  }

  if (resolved) {
    const resolvedAnswer = formatResolutionAnswerValue(
      resolvedValue,
      field,
      currency,
    );
    return (
      <li className="flex items-start gap-2.5 bg-eo-card border border-rule rounded-md p-2.5">
        <span className="mt-1 size-1.5 shrink-0 rounded-full bg-ok" />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-ink-4 leading-snug line-through decoration-ink-5">
            {item.label}
          </div>
          {resolvedAnswer ? (
            <p className="m-0 mt-1 text-xs leading-relaxed text-ink-2">
              <span className="font-semibold text-ink-4">Answer: </span>
              {resolvedAnswer}
            </p>
          ) : null}
          {item.convertedTargetType === "CONSTRAINT" &&
          item.convertedConstraintServiceName ? (
            <span className="mt-0.5 block text-xs font-medium text-ok">
              Added as constraint to {item.convertedConstraintServiceName}
            </span>
          ) : item.convertedTargetType === "RISK" ? (
            <span className="mt-0.5 block text-xs font-medium text-ok">
              Added to risk graph
            </span>
          ) : item.convertedServiceName ? (
            <span className="mt-0.5 block text-xs font-medium text-ok">
              Added to {item.convertedServiceName}
            </span>
          ) : item.resolvedAt ? (
            <span className="mt-0.5 block font-mono text-xs text-ink-5">
              resolved
            </span>
          ) : null}
          {mode === "assign" && assigneeControl ? (
            <div className="mt-2">{assigneeControl}</div>
          ) : null}
        </div>
        {actions}
      </li>
    );
  }

  if (answered) {
    return (
      <li className="flex items-start gap-2.5 rounded-md border border-warn/30 bg-warn/5 p-2.5">
        <span className="mt-1 size-1.5 shrink-0 rounded-full bg-warn" />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium leading-snug text-ink">{item.label}</div>
          <p className="m-0 mt-1 text-xs text-ink-4">Answer submitted — awaiting Concept approval. The plan has not changed yet.</p>
          {submittedAnswer ? (
            <div className="mt-2 rounded-md border border-rule bg-paper px-2.5 py-2 text-xs text-ink-2">
              <div className="font-semibold text-ink-4">Reviewer selected</div>
              <div className="mt-0.5">{submittedAnswer}</div>
            </div>
          ) : item.proposedValue ? (
            <div className="mt-2 rounded-md border border-rule bg-paper px-2.5 py-2 text-xs text-ink-2">
              <div className="font-semibold text-ink-4">Proposed value</div>
              <div className="mt-0.5">{item.proposedValue}</div>
            </div>
          ) : null}
          {actions}
        </div>
      </li>
    );
  }

  if (isEscalated && mode === "idle") {
    return (
      <li className="rounded-md border border-warn/20 bg-eo-card p-2.5">
        <div className="flex items-start gap-2.5">
          <span className="mt-1 size-1.5 shrink-0 rounded-full bg-warn" />
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              {isPriorityItem(item) ? <NeedsThisFirstTag /> : null}
              <StatusPill>Awaiting client response</StatusPill>
            </div>
            <div className="text-xs font-medium text-ink leading-snug">
              {item.label}
            </div>
          </div>
          {actions}
        </div>
      </li>
    );
  }

  if (item.kind === "empty-workstream") {
    return (
      <li
        className={`group flex items-start gap-2.5 bg-eo-card border border-rule rounded-md p-2.5 transition-colors ${SEVERITY_HOVER[item.severity]}`}
      >
        <span
          className={`mt-1 size-1.5 shrink-0 rounded-full ${SEVERITY_DOT[item.severity]}`}
        />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-ink leading-snug">
            {item.label}
          </div>
        </div>
        <MainButton
          type="button"
          variant="ghost"
          isDisabled={saving}
          onClick={() => onAddService({ workstreamId: item.workstreamId! })}
          className="mt-0.5 h-auto shrink-0 gap-1 p-0 text-xs font-semibold text-accent shadow-none hover:bg-transparent hover:text-accent-ink"
          icon={<Icon name="Plus" size={10} />}
          isLeftIconVisible
        >
          Add service
        </MainButton>
      </li>
    );
  }

  if (!field) return null;

  if (mode === "escalate") {
    return (
      <li className="flex flex-col gap-2.5 rounded-md border border-warn/20 bg-eo-card p-2.5">
        <div className="flex items-start gap-2.5">
          <span
            className={`shrink-0 w-1.5 h-1.5 mt-1.25 rounded-full ${SEVERITY_DOT[item.severity]}`}
          />
          <div className="min-w-0 flex-1">
            {isPriorityItem(item) ? (
              <div className="mb-1">
                <NeedsThisFirstTag />
              </div>
            ) : null}
            <div className="text-xs font-medium text-ink leading-snug">
              {item.label}
            </div>
            {item.reason ? (
              <p className="m-0 mt-0.5 text-xs leading-snug text-ink-4">
                {item.reason}
              </p>
            ) : null}
          </div>
          {actions}
        </div>
        <form onSubmit={handleEscalate} className="flex flex-col gap-2 pl-4.5">
          <div className="text-xs font-semibold uppercase tracking-widest text-warn">
            Escalate to client
          </div>
          {contacts.length > 0 ? (
            <Select
              value={selectedContactEmail}
              onValueChange={setSelectedContactEmail}
              disabled={escSaving || (briefConfirmed && !briefEdited)}
            >
              <SelectTrigger className="h-7 w-full border-rule bg-paper text-xs shadow-none">
                <SelectValue placeholder="Select client contact" />
              </SelectTrigger>
              <SelectContent>
                {contacts.map((c) => (
                  <SelectItem key={c.email} value={c.email} className="text-xs">
                    {c.name} · {c.role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <p className="m-0 text-xs text-danger">
              No client contacts saved. Add contacts in the event details first.
            </p>
          )}
          {escError ? (
            <p className="m-0 text-xs text-danger">{escError}</p>
          ) : null}
          <div className="flex gap-1.5">
            <MainButton
              type="submit"
              variant="primary"
              size="sm"
              className="h-6 px-2.5 text-xs"
              ariaLabel={`escalate-${item.id}`}
              isDisabled={
                escSaving || !selectedContactEmail || contacts.length === 0
              }
            >
              {escSaving ? "Sending…" : "Send"}
            </MainButton>
            <MainButton
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              isDisabled={escSaving}
              onClick={() => {
                setMode("idle");
                setEscError(null);
              }}
            >
              Cancel
            </MainButton>
          </div>
        </form>
      </li>
    );
  }

  if (mode === "decision" && item.kind === "issue") {
    const decide = async (value: string) => {
      const answer = { [field.key]: value };
      await onResolveIssue({ issueId: item.id, answer });
      onResolved(item, answer, new Date().toISOString());
      setMode("idle");
    };
    return (
      <li
        className={`bg-eo-card border rounded-md p-2.5 flex flex-col gap-2.5 ${SEVERITY_ACTIVE[item.severity]}`}
      >
        <div className="flex items-start gap-2.5">
          <span
            className={`mt-1 size-1.5 shrink-0 rounded-full ${SEVERITY_DOT[item.severity]}`}
          />
          <div className="min-w-0 flex-1">
            {isPriorityItem(item) ? (
              <div className="mb-1">
                <NeedsThisFirstTag />
              </div>
            ) : null}
            <div className="text-xs font-medium text-ink leading-snug">
              {item.label}
            </div>
          </div>
          {actions}
        </div>
        <div className="grid gap-2 pl-4.5 sm:grid-cols-2">
          <div className="rounded-md border border-rule bg-paper p-2.5">
            <p className="m-0 text-xs uppercase tracking-wider text-ink-5">
              Uploaded brief
            </p>
            <p className="m-0 mt-1 wrap-break-word text-xs font-medium text-ink">
              {formatResolutionAnswerValue(item.proposedValue, field, currency) ??
                "—"}
            </p>
            <MainButton
              className="mt-2 h-6 px-2.5 text-xs"
              isDisabled={saving || !item.proposedValue}
              onClick={() => item.proposedValue && decide(item.proposedValue)}
              size="sm"
              type="button"
              variant="outline"
            >
              Use brief value
            </MainButton>
          </div>
          <div className="rounded-md border border-rule bg-paper p-2.5">
            <p className="m-0 text-xs uppercase tracking-wider text-ink-5">
              Current Understanding of the Brief
            </p>
            <p className="m-0 mt-1 wrap-break-word text-xs font-medium text-ink">
              {formatResolutionAnswerValue(
                item.fieldCurrentValue,
                field,
                currency,
              ) ?? "—"}
            </p>
            <MainButton
              className="mt-2 h-6 px-2.5 text-xs"
              isDisabled={saving || item.fieldCurrentValue == null}
              onClick={() =>
                item.fieldCurrentValue != null && decide(item.fieldCurrentValue)
              }
              size="sm"
              type="button"
              variant="outline"
            >
              Keep understanding value
            </MainButton>
          </div>
        </div>
        <div className="flex gap-1.5 pl-4.5">
          <MainButton
            className="h-6 px-2 text-xs"
            isDisabled={saving}
            onClick={() => setMode("resolve")}
            size="sm"
            type="button"
            variant="ghost"
          >
            Enter another value…
          </MainButton>
          <MainButton
            className="h-6 px-2 text-xs"
            isDisabled={saving}
            onClick={() => setMode("idle")}
            size="sm"
            type="button"
            variant="ghost"
          >
            Cancel
          </MainButton>
        </div>
      </li>
    );
  }

  if (mode === "resolve") {
    return (
      <li
        className={`bg-eo-card border rounded-md p-2.5 flex flex-col gap-2.5 ${SEVERITY_ACTIVE[item.severity]}`}
      >
        <div className="flex items-start gap-2.5">
          <span
            className={`mt-1 size-1.5 shrink-0 rounded-full ${SEVERITY_DOT[item.severity]}`}
          />
          <div className="min-w-0 flex-1">
            {isPriorityItem(item) ? (
              <div className="mb-1">
                <NeedsThisFirstTag />
              </div>
            ) : null}
            <div className="text-xs font-medium text-ink leading-snug">
              {item.label}
            </div>
            {item.reason ? (
              <p className="m-0 mt-0.5 text-xs leading-snug text-ink-4">
                {item.reason}
              </p>
            ) : null}
            {affectedCategories.length > 0 ? (
              <p className="m-0 mt-1 text-xs text-ink-5">
                Affects: {affectedCategories.map(formatCategory).join(" · ")}
              </p>
            ) : null}
          </div>
          {actions}
        </div>
        <FormProvider {...methods}>
          <form onSubmit={resolve} className="flex flex-col gap-2 pl-4.5">
            <ResolutionField field={field} disabled={saving} />
            <div className="flex gap-1.5 flex-wrap">
              <MainButton
                type="submit"
                variant="primary"
                size="sm"
                className="h-6 px-2.5 text-xs"
                ariaLabel={`resolve-${item.id}`}
                isDisabled={saving}
              >
                Confirm
              </MainButton>
              <MainButton
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs"
                isDisabled={saving}
                onClick={() => setMode("idle")}
              >
                Cancel
              </MainButton>
            </div>
          </form>
        </FormProvider>
      </li>
    );
  }

  if (mode === "assign") {
    return (
      <li
        className={`flex flex-col gap-2.5 rounded-md border bg-eo-card p-2.5 ${SEVERITY_ACTIVE[item.severity]}`}
      >
        <div className="flex items-start gap-2.5">
          <span
            className={`mt-1 size-1.5 shrink-0 rounded-full ${SEVERITY_DOT[item.severity]}`}
          />
          <div className="min-w-0 flex-1">
            {isPriorityItem(item) ? (
              <div className="mb-1">
                <NeedsThisFirstTag />
              </div>
            ) : null}
            <div className="text-xs font-medium leading-snug text-ink">
              {item.label}
            </div>
            {item.reason ? (
              <p className="m-0 mt-0.5 text-xs leading-snug text-ink-4">
                {item.reason}
              </p>
            ) : null}
          </div>
          {actions}
        </div>
        {assigneeControl}
      </li>
    );
  }

  if (mode === "due-date") {
    return (
      <li
        className={`flex flex-col gap-2.5 rounded-md border bg-eo-card p-2.5 ${SEVERITY_ACTIVE[item.severity]}`}
      >
        <div className="flex items-start gap-2.5">
          <span
            className={`mt-1 size-1.5 shrink-0 rounded-full ${SEVERITY_DOT[item.severity]}`}
          />
          <div className="min-w-0 flex-1">
            {isPriorityItem(item) ? (
              <div className="mb-1">
                <NeedsThisFirstTag />
              </div>
            ) : null}
            <div className="text-xs font-medium leading-snug text-ink">
              {item.label}
            </div>
          </div>
          {actions}
        </div>
        <div className="flex flex-col gap-2 pl-4.5">
          <div className="text-xs font-semibold uppercase tracking-widest text-ink-4">
            Due date
          </div>
          <DatePicker
            value={item.dueDate ?? undefined}
            placeholder="Select due date"
            onChange={(iso) => {
              void onSetDueDate?.({ issueId: item.id, dueDate: iso || null });
              setMode("idle");
            }}
          />
          <div className="flex gap-1.5">
            {item.dueDate ? (
              <MainButton
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs text-danger"
                onClick={() => {
                  void onSetDueDate?.({ issueId: item.id, dueDate: null });
                  setMode("idle");
                }}
              >
                Clear
              </MainButton>
            ) : null}
            <MainButton
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              onClick={() => setMode("idle")}
            >
              Cancel
            </MainButton>
          </div>
        </div>
      </li>
    );
  }

  return (
    <li
      className={`group flex items-start gap-2.5 bg-eo-card border border-rule rounded-md p-2.5 transition-colors ${SEVERITY_HOVER[item.severity]}`}
    >
      <span
        className={`mt-1 size-1.5 shrink-0 rounded-full ${SEVERITY_DOT[item.severity]}`}
      />
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          {isPriorityItem(item) ? <NeedsThisFirstTag /> : null}
          <StatusPill>{item.assignedTo ? "Assigned" : "Unassigned"}</StatusPill>
        </div>
        <div className="text-xs font-medium text-ink leading-snug">
          {item.label}
        </div>
        {gapLabel !== null || itemLabel !== null ? (
          <div className="mt-1 flex flex-wrap gap-1">
            {gapLabel !== null && gapClass !== null ? (
              <span
                className={`inline-flex items-center rounded px-1.5 py-px text-xs font-medium ${gapClass}`}
              >
                {gapLabel}
              </span>
            ) : null}
            {itemLabel !== null ? (
              <span className="inline-flex items-center rounded bg-paper-2 px-1.5 py-px text-xs font-medium text-ink-4">
                {itemLabel}
              </span>
            ) : null}
          </div>
        ) : null}
        {item.overdue ? (
          <span className="mt-0.5 inline-block rounded-full bg-danger-50 px-1.5 py-px text-xs font-semibold text-danger">
            Overdue
          </span>
        ) : item.dueDate ? (
          <span className="mt-0.5 block text-xs text-ink-4">
            Due {item.dueDate}
          </span>
        ) : null}
        {item.reason ? (
          <p className="m-0 mt-0.5 line-clamp-2 text-xs leading-snug text-ink-4">
            {item.reason}
          </p>
        ) : null}
        {affectedCategories.length > 0 ? (
          <p className="m-0 mt-1 text-xs text-ink-5">
            Affects: {affectedCategories.map(formatCategory).join(" · ")}
          </p>
        ) : null}
      </div>
      {actions}
    </li>
  );
}
