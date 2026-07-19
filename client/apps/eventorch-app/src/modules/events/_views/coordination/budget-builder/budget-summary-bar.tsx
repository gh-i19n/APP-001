"use client";

import { useState } from "react";
import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn, formatCurrency as formatCurrencyBase } from "@eventorch/ui/lib/utils";
import type { BudgetResponse, BudgetStatus } from "../../../types/budget";

interface BudgetSummaryBarProperties {
  readonly budget: BudgetResponse;
  readonly onUpdateTotal: (totalAmount: number | null) => void;
  readonly onUpdateContingency: (contingencyAmount: number | null) => void;
  readonly isSaving?: boolean;
  /** Locked or out-for-approval budgets render amounts without edit affordances. */
  readonly readOnly?: boolean;
}

function formatCurrency(amount: number | null, currency: string): string {
  if (amount === null) return "—";
  return formatCurrencyBase(amount, currency);
}

const STATUS_VARIANT: Record<
  BudgetStatus,
  "outline" | "warning" | "success" | "danger"
> = {
  DRAFT: "outline",
  ACTIVE: "success",
  LOCKED: "warning",
};

function EditableAmountTile({
  label,
  amount,
  currency,
  placeholder,
  isSaving,
  readOnly,
  onCommit,
}: {
  readonly label: string;
  readonly amount: number | null;
  readonly currency: string;
  readonly placeholder: string;
  readonly isSaving: boolean;
  readonly readOnly: boolean;
  readonly onCommit: (amount: number | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  function startEdit() {
    if (readOnly) return;
    setDraft(amount != null ? String(amount) : "");
    setEditing(true);
  }

  if (readOnly) {
    return (
      <div className="flex-1 min-w-32">
        <span className="block text-xs font-medium uppercase tracking-widest text-ink-5">
          {label}
        </span>
        <span className="mt-0.5 block text-lg font-semibold text-ink">
          {formatCurrency(amount, currency)}
        </span>
      </div>
    );
  }

  function commitEdit() {
    const parsed = parseFloat(draft.replace(/,/g, ""));
    onCommit(Number.isFinite(parsed) ? parsed : null);
    setEditing(false);
  }

  return (
    <div className="flex-1 min-w-32">
      <span className="block text-xs font-medium uppercase tracking-widest text-ink-5">
        {label}
      </span>
      {editing ? (
        <div className="mt-1 flex items-center gap-2">
          <Input
            autoFocus
            className="h-8 w-36 text-sm"
            placeholder={placeholder}
            type="number"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitEdit();
              if (e.key === "Escape") setEditing(false);
            }}
          />
          <Button
            disabled={isSaving}
            size="sm"
            variant="primary"
            onClick={commitEdit}
          >
            Save
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        <button
          className="group mt-0.5 flex items-center gap-1.5 text-left"
          type="button"
          onClick={startEdit}
        >
          <span className="text-lg font-semibold text-ink">
            {formatCurrency(amount, currency)}
          </span>
          <Icon
            className="text-ink-5 opacity-0 transition-opacity group-hover:opacity-100"
            name="Pencil"
            size={12}
          />
        </button>
      )}
    </div>
  );
}

export function BudgetSummaryBar({
  budget,
  onUpdateTotal,
  onUpdateContingency,
  isSaving = false,
  readOnly = false,
}: BudgetSummaryBarProperties) {
  const {
    currency,
    totalAmount,
    contingencyAmount,
    subtotal,
    grandTotal,
    unallocated,
    status,
  } = budget;

  return (
    <div className="mb-6 rounded-xl border border-rule bg-eo-card p-4">
      <div className="flex flex-wrap items-center gap-4">
        <EditableAmountTile
          amount={totalAmount}
          currency={currency}
          isSaving={isSaving}
          label="Total budget"
          placeholder="e.g. 50000"
          readOnly={readOnly}
          onCommit={onUpdateTotal}
        />

        {/* Subtotal = sum of line allocations */}
        <div className="flex-1 min-w-32">
          <span className="block text-xs font-medium uppercase tracking-widest text-ink-5">
            Subtotal
          </span>
          <span className="mt-0.5 block text-lg font-semibold text-ink">
            {formatCurrency(subtotal, currency)}
          </span>
        </div>

        <EditableAmountTile
          amount={contingencyAmount}
          currency={currency}
          isSaving={isSaving}
          label="Contingency"
          placeholder="e.g. 5000"
          readOnly={readOnly}
          onCommit={onUpdateContingency}
        />

        {/* Grand total = subtotal + contingency */}
        <div className="flex-1 min-w-32">
          <span className="block text-xs font-medium uppercase tracking-widest text-ink-5">
            Grand total
          </span>
          <span
            className={cn(
              "mt-0.5 block text-lg font-semibold",
              totalAmount != null && grandTotal > totalAmount
                ? "text-danger"
                : "text-ink",
            )}
          >
            {formatCurrency(grandTotal, currency)}
          </span>
        </div>

        {/* Remaining vs the client-given envelope */}
        <div className="flex-1 min-w-32">
          <span className="block text-xs font-medium uppercase tracking-widest text-ink-5">
            Remaining
          </span>
          <span
            className={cn(
              "mt-0.5 block text-lg font-semibold",
              unallocated != null && unallocated < 0 ? "text-danger" : "text-ink",
            )}
          >
            {formatCurrency(unallocated, currency)}
          </span>
        </div>

        <Badge
          className="shrink-0 self-start text-xs capitalize"
          variant={STATUS_VARIANT[status]}
        >
          {status.toLowerCase()}
        </Badge>
      </div>
    </div>
  );
}
