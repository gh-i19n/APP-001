"use client";

import { useState } from "react";
import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { BudgetLineDto } from "../../../types/budget";
import type { UpdateBudgetLinePayload } from "../../../types/budget";

interface BudgetLineRowProperties {
  readonly line: BudgetLineDto;
  readonly currency: string;
  readonly onUpdate: (lineId: string, payload: UpdateBudgetLinePayload) => void;
  readonly onRemove: (lineId: string) => void;
  readonly isPending?: boolean;
}

function formatCurrency(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function BudgetLineRow({
  line,
  currency,
  onUpdate,
  onRemove,
  isPending = false,
}: BudgetLineRowProperties) {
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(line.label);
  const [amount, setAmount] = useState(String(line.allocatedAmount));

  function startEdit() {
    setLabel(line.label);
    setAmount(String(line.allocatedAmount));
    setEditing(true);
  }

  function commitEdit() {
    const parsed = parseFloat(amount.replace(/,/g, ""));
    onUpdate(line.id, {
      label: label.trim() || line.label,
      allocatedAmount: Number.isFinite(parsed) ? parsed : line.allocatedAmount,
    });
    setEditing(false);
  }

  function cancelEdit() {
    setEditing(false);
  }

  if (editing) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-accent/30 bg-accent-tint px-3 py-2.5">
        <Input
          autoFocus
          className="h-8 flex-1 text-sm"
          placeholder="Line label"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitEdit();
            if (e.key === "Escape") cancelEdit();
          }}
        />
        <Input
          className="h-8 w-28 text-right text-sm"
          placeholder="Amount"
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitEdit();
            if (e.key === "Escape") cancelEdit();
          }}
        />
        <Button
          disabled={isPending}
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
    );
  }

  return (
    <div className="group flex items-center gap-3 rounded-lg border border-rule bg-paper px-3 py-2.5 hover:bg-eo-card">
      <span className="flex-1 truncate text-sm text-ink">{line.label}</span>
      {line.category ? (
        <span className="hidden shrink-0 text-xs text-ink-5 sm:block">
          {line.category}
        </span>
      ) : null}
      <span className="shrink-0 text-sm font-medium tabular-nums text-ink">
        {formatCurrency(line.allocatedAmount, currency)}
      </span>
      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        <Button
          aria-label={`Edit ${line.label}`}
          className="size-7 text-ink-4 hover:bg-eo-card hover:text-ink"
          disabled={isPending}
          size="icon"
          type="button"
          variant="ghost"
          onClick={startEdit}
        >
          <Icon name="Pencil" size={12} />
        </Button>
        <Button
          aria-label={`Remove ${line.label}`}
          className="size-7 text-ink-4 hover:bg-danger/10 hover:text-danger"
          disabled={isPending}
          size="icon"
          type="button"
          variant="ghost"
          onClick={() => onRemove(line.id)}
        >
          <Icon name="Trash2" size={12} />
        </Button>
      </div>
    </div>
  );
}
