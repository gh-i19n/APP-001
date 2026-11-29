"use client";

import {
  DesignShell } from "@/features/event-workspace/components/design-shell";
import { useFinancialControl } from "@/features/financial-control/hooks/use-financial-control";
import type { FinancialRecordDto } from "@eventorch/api/contracts/financial-control";
import { Icon } from "@eventorch/icons";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { cn } from "@eventorch/ui/lib/utils";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  RecordTable,
  RecordTableCell,
  RecordTableHeading,
  RecordTableHeader,
} from "@eventorch/ui/components/record-table";
import { useParams } from "next/navigation";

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
      <p className="m-0 text-xs text-foreground-muted">{label}</p>
      <p
        className={cn(
          "m-0 mt-1 font-mono text-lg",
          tone === "risk"
            ? "text-danger"
            : tone === "ok"
              ? "text-success"
              : "text-foreground",
        )}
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
      <PageContainer
        as="section"
        className="animate-[eo-fade-in_180ms_ease-out] pb-10 pt-6 lg:pb-14 lg:pt-8"
      >
        <div className="border-b border-border pb-5 pt-2 lg:pb-6 lg:pt-0">
          <h1 className="m-0 mb-1.5 font-sans text-3xl font-normal tracking-tight text-foreground">
            Reconciliation
          </h1>
          <p className="max-w-2xl text-sm text-foreground-muted">
            The event&apos;s closing financial statement — what was allocated,
            committed, invoiced, and paid.
          </p>
        </div>
        <div className="pt-5 lg:pt-6">
          {financial.isLoading ? (
            <div className="rounded-xl border border-border bg-surface p-6 text-sm text-foreground-muted">
              Loading the financial snapshot…
            </div>
          ) : !snapshot ? (
            <EmptyState
              className="border border-border bg-surface"
              icon={<Icon name="Wallet" size={20} />}
              title="No budget to reconcile yet"
              description="Set a planning budget for this event to reconcile allocated, committed and actual spend here."
            />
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
                  <RecordTable>
                    <RecordTableHeader>
                      <tr>
                        <RecordTableHeading>Type</RecordTableHeading>
                        <RecordTableHeading>Reference</RecordTableHeading>
                        <RecordTableHeading>Status</RecordTableHeading>
                        <RecordTableHeading className="text-right">
                          Amount
                        </RecordTableHeading>
                      </tr>
                    </RecordTableHeader>
                    <tbody>
                      {records.map((record: FinancialRecordDto) => (
                        <tr key={record.id}>
                          <RecordTableCell className="text-xs font-medium capitalize text-foreground-muted">
                            {record.recordType.toLowerCase()}
                          </RecordTableCell>
                          <RecordTableCell className="text-xs text-foreground-muted">
                            {record.reference ?? "—"}
                          </RecordTableCell>
                          <RecordTableCell>
                            <StatusPill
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
                            </StatusPill>
                          </RecordTableCell>
                          <RecordTableCell className="text-right font-mono text-xs text-foreground">
                            {money(currency, record.amount)}
                          </RecordTableCell>
                        </tr>
                      ))}
                    </tbody>
                  </RecordTable>
                </div>
              )}
            </>
          )}
        </div>
      </PageContainer>
    </DesignShell>
  );
}
