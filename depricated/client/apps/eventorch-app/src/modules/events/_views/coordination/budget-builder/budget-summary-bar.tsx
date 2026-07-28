"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { cn, formatCurrency as formatCurrencyBase } from "@eventorch/ui/lib/utils";
import type { BudgetResponse, BudgetStatus } from "../../../types/budget";

interface BudgetSummaryBarProperties {
  readonly budget: BudgetResponse;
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

/** A single read-only figure in the summary rail — every value here is derived, never typed in by hand. */
function AmountTile({
  label,
  amount,
  currency,
  className,
}: {
  readonly label: string;
  readonly amount: number | null;
  readonly currency: string;
  readonly className?: string;
}) {
  return (
    <div className="flex-1 min-w-32">
      <span className="block text-xs font-medium uppercase tracking-widest text-ink-5">
        {label}
      </span>
      <span className={cn("mt-0.5 block text-lg font-semibold text-ink", className)}>
        {formatCurrency(amount, currency)}
      </span>
    </div>
  );
}

/**
 * The Budget page's headline rail. Every figure here is read-only by design:
 * Total budget mirrors the client-approved figure set in Concept (Event
 * details form / the UOB "Planning budget" section — both edit the same
 * canonical record), and Contingency is non-negotiable — it can only come
 * from the estimate's deterministic reserve floor via import, never from a
 * planner typing a number into this rail. A bare inline edit here previously
 * let either figure be silently overwritten with no review step, which is
 * exactly the gap that made contingency optional in practice instead of
 * guaranteed.
 */
export function BudgetSummaryBar({ budget }: BudgetSummaryBarProperties) {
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
        <AmountTile amount={totalAmount} currency={currency} label="Total budget" />

        {/* Subtotal = sum of line allocations */}
        <AmountTile amount={subtotal} currency={currency} label="Subtotal" />

        <AmountTile amount={contingencyAmount} currency={currency} label="Contingency" />

        {/* Grand total = subtotal + contingency */}
        <AmountTile
          amount={grandTotal}
          className={
            totalAmount != null && grandTotal > totalAmount ? "text-danger" : undefined
          }
          currency={currency}
          label="Grand total"
        />

        {/* Remaining vs the client-given envelope */}
        <AmountTile
          amount={unallocated}
          className={unallocated != null && unallocated < 0 ? "text-danger" : undefined}
          currency={currency}
          label="Remaining"
        />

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
