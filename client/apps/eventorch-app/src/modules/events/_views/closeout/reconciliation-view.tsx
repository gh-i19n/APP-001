"use client";


import { cn } from "@eventorch/ui/lib/utils";
import { Badge } from "@eventorch/ui/components/badge";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eventorch/ui/components/table";
import { useParams } from "next/navigation";
import { useFinancialControl } from "../../hooks/use-financial-control";
import type { FinancialRecordDto } from "../../types/financial-control";
import { DesignShell } from "../dashboards/shared/design-shell";

const RECONCILIATION_TYPES = ["COMMITMENT", "INVOICE", "PAYMENT"] as const;

function money(currency: string, amount: number): string {
  return `${currency} ${Number(amount).toLocaleString()}`;
}

function StatTile({
  label,
  value,
  tone,
}: {
  readonly label: string;
  readonly value: string;
  readonly tone?: "risk" | "ok";
}) {
  return (
    <div className="rounded-lg border border-border bg-surface px-4 py-3">
      <p className="m-0 text-xs text-foreground-muted">
        {label}
      </p>
      <p
        className={cn("m-0 mt-1 font-mono text-lg", tone === "risk" ? "text-danger" : tone === "ok" ? "text-success" : "text-foreground")}
      >
        {value}
      </p>
    </div>
  );
}

/**
 * Closeout reconciliation: the canonical financial snapshot read as a
 * closing statement — allocation vs commitment vs invoiced vs paid, with
 * the outstanding ledger lines that still block settlement.
 */
export function ReconciliationView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const financial = useFinancialControl(eventId);
  const snapshot = financial.data;
  const currency = snapshot?.currency ?? "";
  const records = (snapshot?.records ?? []).filter(
    (record: FinancialRecordDto) =>
      (RECONCILIATION_TYPES as readonly string[]).includes(record.recordType),
  );

  return (
    <DesignShell active="closeout">
      <div className="animate-[eo-fade-in_180ms_ease-out]">
        <div className="border-b border-border px-4 pb-5 pt-6 sm:px-6 lg:px-10 lg:pb-6 lg:pt-8">
          <h1 className="m-0 mb-1.5 font-serif text-3xl font-normal tracking-tight text-foreground">
            Reconciliation
          </h1>
          <p className="max-w-2xl text-sm text-foreground-muted">
            The event&apos;s closing financial statement — what was allocated,
            committed, invoiced, and paid.
          </p>
        </div>
        <div className="px-4 pb-10 pt-5 sm:px-6 lg:px-10 lg:pb-14 lg:pt-6">
          {financial.isLoading ? (
            <div className="rounded-xl border border-border bg-surface p-6 text-sm text-foreground-muted">
              Loading the financial snapshot…
            </div>
          ) : !snapshot ? (
            <Empty className="border border-border bg-surface">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Icon name="Wallet" size={20} />
                </EmptyMedia>
                <EmptyTitle>No budget to reconcile yet</EmptyTitle>
                <EmptyDescription>
                  Set a planning budget for this event to reconcile allocated,
                  committed and actual spend here.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                <StatTile
                  label="Allocated"
                  value={money(currency, snapshot.allocatedTotal)}
                />
                <StatTile
                  label="Committed"
                  value={money(currency, snapshot.committedTotal)}
                />
                <StatTile
                  label="Invoiced"
                  value={money(currency, snapshot.invoicedTotal)}
                />
                <StatTile
                  label="Paid"
                  value={money(currency, snapshot.paidTotal)}
                />
                <StatTile
                  label="Outstanding"
                  tone={snapshot.outstandingTotal > 0 ? "risk" : "ok"}
                  value={money(currency, snapshot.outstandingTotal)}
                />
                <StatTile
                  label="Variance"
                  tone={snapshot.variance > 0 ? "risk" : "ok"}
                  value={money(currency, snapshot.variance)}
                />
              </div>
              {records.length === 0 ? (
                <div className="rounded-xl border border-border bg-surface p-8 text-center">
                  <p className="m-0 text-sm font-semibold text-foreground">
                    No commitments, invoices, or payments recorded
                  </p>
                  <p className="m-0 mt-1 text-sm text-foreground-muted">
                    Financial records appear here as they are entered in the
                    Budget workspace.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border bg-surface">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Type</TableHead>
                        <TableHead>Reference</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {records.map((record: FinancialRecordDto) => (
                        <TableRow key={record.id}>
                          <TableCell className="text-xs font-medium capitalize text-foreground-muted">
                            {record.recordType.toLowerCase()}
                          </TableCell>
                          <TableCell className="text-xs text-foreground-muted">
                            {record.reference ?? "—"}
                          </TableCell>
                          <TableCell>
                            <Badge
                              className="px-2 py-0.5 capitalize"
                              variant={
                                record.status === "PAID" ||
                                record.status === "APPROVED"
                                  ? "successOutline"
                                  : record.status === "REJECTED" ||
                                      record.status === "VOID"
                                    ? "dangerOutline"
                                    : "warningOutline"
                              }
                            >
                              {record.status.replaceAll("_", " ").toLowerCase()}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs text-foreground">
                            {money(currency, record.amount)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </DesignShell>
  );
}
