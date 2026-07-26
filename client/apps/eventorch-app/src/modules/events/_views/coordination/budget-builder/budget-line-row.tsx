"use client";

import { useState } from "react";
import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn, formatCurrency } from "@eventorch/ui/lib/utils";
import type { BudgetLineDto } from "../../../types/budget";
import type { UpdateBudgetLinePayload } from "../../../types/budget";
import type { EventCapability } from "../../../types/corporate-planning";
import type { LineRollup } from "../../../types/financial-control";
import {
  CAPABILITY_LABELS,
  EVENT_CAPABILITIES,
  categoryForCapability,
  capabilityLabel,
} from "./budget-categories";

const NO_CAPABILITY = "NONE";

interface BudgetLineRowProperties {
  readonly line: BudgetLineDto;
  readonly currency: string;
  readonly rollup?: LineRollup | null;
  readonly onUpdate: (
    lineId: string,
    payload: UpdateBudgetLinePayload,
  ) => Promise<unknown>;
  readonly onRemove: (lineId: string) => void;
  readonly isPending?: boolean;
}

function FinancialFigure({
  label,
  amount,
  currency,
}: {
  readonly label: string;
  readonly amount: number;
  readonly currency: string;
}) {
  return (
    <span className="flex items-baseline gap-1 whitespace-nowrap">
      <span className="text-xs text-ink-5">{label}</span>
      <span className="text-xs font-medium tabular-nums text-ink-3">
        {formatCurrency(amount, currency)}
      </span>
    </span>
  );
}

export function BudgetLineRow({
  line,
  currency,
  rollup = null,
  onUpdate,
  onRemove,
  isPending = false,
}: BudgetLineRowProperties) {
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(line.label);
  const [amount, setAmount] = useState(String(line.allocatedAmount));
  const [capability, setCapability] = useState<string>(
    line.capabilityType ?? NO_CAPABILITY,
  );
  const [error, setError] = useState<string | null>(null);

  function startEdit() {
    setLabel(line.label);
    setAmount(String(line.allocatedAmount));
    setCapability(line.capabilityType ?? NO_CAPABILITY);
    setError(null);
    setEditing(true);
  }

  // Close only once the server accepts the change — a failed save keeps the
  // editor open with the error instead of silently discarding the edit.
  async function commitEdit() {
    const parsed = parseFloat(amount.replace(/,/g, ""));
    setError(null);
    try {
      await onUpdate(line.id, {
        label: label.trim() || line.label,
        // Derived from the capability, never typed. A free-text Category input
        // used to sit beside the Capability select showing the same nine
        // headings in different casing, so one typo forked a heading in two.
        category: categoryForCapability(
          capability === NO_CAPABILITY ? null : (capability as EventCapability),
        ),
        capabilityType:
          capability === NO_CAPABILITY ? null : (capability as EventCapability),
        allocatedAmount: Number.isFinite(parsed)
          ? parsed
          : line.allocatedAmount,
      });
      setEditing(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save the budget line.",
      );
    }
  }

  function cancelEdit() {
    setEditing(false);
  }

  const hasActivity =
    rollup !== null &&
    (rollup.committed !== 0 || rollup.invoiced !== 0 || rollup.paid !== 0);
  const overCommitted = rollup !== null && rollup.variance > 0;
  const linkedServices = line.linkedServices ?? [];
  // Null from the add/update endpoints, which do not compute it — distinct from
  // zero, which means the line is fully decomposed with nothing left over.
  const planningPackage = line.planningPackage ?? null;
  const isLinked = linkedServices.length > 0;

  if (editing) {
    return (
      <div className="rounded-lg border border-accent/30 bg-accent-tint px-3 py-2.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            autoFocus
            className="h-8 flex-1 text-sm"
            placeholder="Line label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void commitEdit();
              if (e.key === "Escape") cancelEdit();
            }}
          />
          <Select value={capability} onValueChange={setCapability}>
            <SelectTrigger className="h-8 text-sm sm:w-52">
              <SelectValue placeholder="Capability" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_CAPABILITY}>No capability</SelectItem>
              {EVENT_CAPABILITIES.map((value) => (
                <SelectItem key={value} value={value}>
                  {CAPABILITY_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            className="h-8 text-right text-sm sm:w-28"
            placeholder="Amount"
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void commitEdit();
              if (e.key === "Escape") cancelEdit();
            }}
          />
          <div className="flex shrink-0 items-center gap-2">
            <Button
              disabled={isPending}
              size="sm"
              variant="primary"
              onClick={() => void commitEdit()}
            >
              Save
            </Button>
            <Button size="sm" variant="ghost" onClick={cancelEdit}>
              Cancel
            </Button>
          </div>
        </div>
        {error ? <p className="mt-1.5 text-xs text-danger">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="group rounded-lg border border-rule bg-paper px-3 py-2.5 hover:bg-eo-card">
      <div className="flex items-center gap-3">
        <span className="flex-1 truncate text-sm text-ink">{line.label}</span>
        {line.capabilityType ? (
          <span className="hidden shrink-0 rounded border border-rule bg-paper-2 px-1.5 py-0.5 text-xs text-ink-5 md:block">
            {capabilityLabel(line.capabilityType)}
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
      {/* Funding state. Deliberately quiet: money that is allocated but not yet
          assigned to a service is a normal mid-planning state, so this reads as
          information rather than a warning. */}
      <div className="mt-1 text-xs text-ink-5">
        {isLinked ? (
          <span className="block truncate">
            Funds {linkedServices.map((service) => service.name).join(", ")}
          </span>
        ) : (
          <span>Not yet decomposed into services</span>
        )}
        {planningPackage === null ? null : (
          <span
            className={cn(
              "block",
              line.overAllocated ? "text-danger" : "text-ink-5",
            )}
          >
            {line.overAllocated
              ? `Over-allocated by ${formatCurrency(Math.abs(planningPackage), currency)}`
              : `${formatCurrency(planningPackage, currency)} not yet decomposed`}
          </span>
        )}
      </div>
      {hasActivity ? (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-rule/60 pt-1.5">
          <FinancialFigure
            amount={rollup.committed}
            currency={currency}
            label="Committed"
          />
          <FinancialFigure
            amount={rollup.invoiced}
            currency={currency}
            label="Invoiced"
          />
          <FinancialFigure
            amount={rollup.paid}
            currency={currency}
            label="Paid"
          />
          <span
            className={cn(
              "ml-auto rounded px-1.5 py-0.5 text-xs font-medium tabular-nums",
              overCommitted
                ? "bg-danger/10 text-danger"
                : "bg-paper-2 text-ink-4",
            )}
          >
            {overCommitted ? "+" : ""}
            {formatCurrency(rollup.variance, currency)} vs allocated
          </span>
        </div>
      ) : null}
    </div>
  );
}
