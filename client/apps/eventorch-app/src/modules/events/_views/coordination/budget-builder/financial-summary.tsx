import { Card, CardContent } from "@eventorch/ui/components/card";
import type { FinancialControlResponse } from "../../../types/financial-control";

interface FinancialSummaryProperties {
  readonly financials: FinancialControlResponse;
}

function formatCurrency(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function FinancialSummary({ financials }: FinancialSummaryProperties) {
  const metrics = [
    ["Allocated", financials.allocatedTotal],
    ["Committed", financials.committedTotal],
    ["Invoiced", financials.invoicedTotal],
    ["Paid", financials.paidTotal],
    ["Outstanding", financials.outstandingTotal],
    ["Variance", financials.variance],
  ] as const;

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
      {metrics.map(([label, value]) => (
        <Card className="gap-0 border border-rule py-4" key={label}>
          <CardContent className="px-4">
            <p className="text-xs text-ink-4">{label}</p>
            <p className="mt-1 text-sm font-semibold tabular-nums text-ink">
              {formatCurrency(value, financials.currency)}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
