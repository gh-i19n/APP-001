import { Badge } from "@eventorch/ui/components/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eventorch/ui/components/table";
import type { BudgetLineDto } from "../../../types/budget";
import type { FinancialRecordDto } from "../../../types/financial-control";

interface FinancialRecordTableProperties {
  readonly currency: string;
  readonly lines: readonly BudgetLineDto[];
  readonly records: readonly FinancialRecordDto[];
}

function formatCurrency(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function FinancialRecordTable({
  currency,
  lines,
  records,
}: FinancialRecordTableProperties) {
  const lineNames = new Map(lines.map((line) => [line.id, line.label]));

  return (
    <div className="rounded-xl border border-rule bg-paper">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Type</TableHead>
            <TableHead>Allocation</TableHead>
            <TableHead>Reference</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {records.length === 0 ? (
            <TableRow>
              <TableCell className="text-center text-ink-4" colSpan={5}>
                No estimates, commitments, invoices, or payments recorded.
              </TableCell>
            </TableRow>
          ) : (
            records.map((record) => (
              <TableRow key={record.id}>
                <TableCell>{record.recordType.replaceAll("_", " ")}</TableCell>
                <TableCell>
                  {lineNames.get(record.budgetLineId) ?? "Unassigned"}
                </TableCell>
                <TableCell>{record.reference ?? "No reference"}</TableCell>
                <TableCell>
                  <Badge variant="outline">{record.status}</Badge>
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {formatCurrency(record.amount, currency)}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
