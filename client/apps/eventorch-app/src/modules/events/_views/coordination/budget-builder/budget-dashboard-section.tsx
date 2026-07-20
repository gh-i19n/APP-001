"use client";

import { Progress } from "@eventorch/ui/components/progress";
import { cn, formatCurrency } from "@eventorch/ui/lib/utils";
import type { FinancialControlResponse } from "../../../types/financial-control";

interface BudgetDashboardSectionProperties {
  readonly financials: FinancialControlResponse;
}

function utilisationPercent(utilisation: number | null): number | null {
  if (utilisation === null) return null;
  return Math.round(utilisation * 100);
}

export function BudgetDashboardSection({
  financials,
}: BudgetDashboardSectionProperties) {
  const overall = utilisationPercent(
    financials.allocatedTotal > 0
      ? financials.committedTotal / financials.allocatedTotal
      : null,
  );
  const remaining = financials.allocatedTotal - financials.committedTotal;

  if (financials.categoryRollups.length === 0) {
    return null;
  }

  return (
    <div className="mt-6 rounded-xl border border-rule bg-eo-card p-4">
      <h3 className="text-sm font-semibold text-ink">Budget health</h3>

      <div className="mt-3 flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between">
          <span className="text-xs text-ink-4">
            Utilization{overall !== null ? ` · ${overall}%` : ""}
          </span>
          <span
            className={cn(
              "text-xs font-medium tabular-nums",
              remaining < 0 ? "text-danger" : "text-ink-3",
            )}
          >
            {remaining < 0 ? "Over by " : "Remaining "}
            {formatCurrency(Math.abs(remaining), financials.currency)}
          </span>
        </div>
        <Progress value={overall === null ? 0 : Math.min(overall, 100)} />
        {financials.contingencyAmount > 0 ? (
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-xs text-ink-4">Contingency</span>
            <span
              className={cn(
                "text-xs font-medium tabular-nums",
                financials.contingencyRemaining <= 0
                  ? "text-danger"
                  : "text-ink-3",
              )}
            >
              {formatCurrency(
                financials.contingencyRemaining,
                financials.currency,
              )}{" "}
              of{" "}
              {formatCurrency(financials.contingencyAmount, financials.currency)}{" "}
              remaining
            </span>
          </div>
        ) : null}
      </div>

      <div className="mt-4 grid gap-2">
        {financials.categoryRollups.map((category) => {
          const percent = utilisationPercent(category.utilisation);
          const over = category.variance > 0;
          return (
            <div
              key={category.category}
              className="flex items-center gap-3 rounded-lg border border-rule bg-paper px-3 py-2"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm text-ink">
                    {category.category}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-ink-4">
                    {formatCurrency(category.committed, financials.currency)}
                    {" / "}
                    {formatCurrency(category.allocated, financials.currency)}
                  </span>
                </div>
                <Progress
                  className="mt-1.5 h-1.5"
                  value={percent === null ? 0 : Math.min(percent, 100)}
                />
              </div>
              <span
                className={cn(
                  "shrink-0 rounded px-1.5 py-0.5 text-xs font-medium tabular-nums",
                  over ? "bg-danger/10 text-danger" : "bg-paper-2 text-ink-4",
                )}
              >
                {over ? "+" : ""}
                {formatCurrency(category.variance, financials.currency)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
