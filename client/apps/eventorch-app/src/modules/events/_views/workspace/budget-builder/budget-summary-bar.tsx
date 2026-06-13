"use client";

import { useState } from "react";
import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { BudgetResponse, BudgetStatus } from "../../../types/budget";

interface BudgetSummaryBarProperties {
  readonly budget: BudgetResponse;
  readonly onUpdateTotal: (totalAmount: number | null) => void;
  readonly isSaving?: boolean;
}

function formatCurrency(amount: number | null, currency: string): string {
  if (amount === null) return "—";
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

const STATUS_VARIANT: Record<
  BudgetStatus,
  "outline" | "warning" | "success" | "danger"
> = {
  DRAFT: "outline",
  ACTIVE: "success",
  LOCKED: "warning",
};

export function BudgetSummaryBar({
  budget,
  onUpdateTotal,
  isSaving = false,
}: BudgetSummaryBarProperties) {
  const [editingTotal, setEditingTotal] = useState(false);
  const [draft, setDraft] = useState("");

  function startEdit() {
    setDraft(budget.totalAmount != null ? String(budget.totalAmount) : "");
    setEditingTotal(true);
  }

  function commitEdit() {
    const parsed = parseFloat(draft.replace(/,/g, ""));
    onUpdateTotal(Number.isFinite(parsed) ? parsed : null);
    setEditingTotal(false);
  }

  function cancelEdit() {
    setEditingTotal(false);
  }

  const { currency, totalAmount, allocatedTotal, unallocated, status } = budget;

  return (
    <div className="mb-6 rounded-xl border border-rule bg-eo-card p-4">
      <div className="flex flex-wrap items-center gap-4">
        {/* Total */}
        <div className="flex-1 min-w-32">
          <span className="block text-xs font-medium uppercase tracking-widest text-ink-5">
            Total budget
          </span>
          {editingTotal ? (
            <div className="mt-1 flex items-center gap-2">
              <Input
                autoFocus
                className="h-8 w-36 text-sm"
                placeholder="e.g. 50000"
                type="number"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitEdit();
                  if (e.key === "Escape") cancelEdit();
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
              <Button size="sm" variant="ghost" onClick={cancelEdit}>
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
                {formatCurrency(totalAmount, currency)}
              </span>
              <Icon
                className="text-ink-5 opacity-0 transition-opacity group-hover:opacity-100"
                name="Pencil"
                size={12}
              />
            </button>
          )}
        </div>

        {/* Allocated */}
        <div className="flex-1 min-w-32">
          <span className="block text-xs font-medium uppercase tracking-widest text-ink-5">
            Allocated
          </span>
          <span className="mt-0.5 block text-lg font-semibold text-ink">
            {formatCurrency(allocatedTotal, currency)}
          </span>
        </div>

        {/* Remaining */}
        <div className="flex-1 min-w-32">
          <span className="block text-xs font-medium uppercase tracking-widest text-ink-5">
            Remaining
          </span>
          <span
            className={`mt-0.5 block text-lg font-semibold ${
              unallocated != null && unallocated < 0
                ? "text-danger"
                : "text-ink"
            }`}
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
