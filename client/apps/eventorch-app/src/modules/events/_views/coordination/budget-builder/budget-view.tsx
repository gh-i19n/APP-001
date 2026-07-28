"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@eventorch/ui/components/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eventorch/ui/components/table";
import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useCoordinationCommercialWorkspace } from "../../../hooks/use-corporate-plan";
import { DesignShell } from "../../dashboards/shared/design-shell";
import {
  BUDGET_TREATMENT_LABELS,
  plannerLabel,
} from "../planner-language";
import {
  AddFinancialRecordDialog,
  type FinancialRecordKind,
} from "./add-financial-record-dialog";

const COST_RECORD_LABELS: Readonly<Record<string, string>> = {
  PACKAGE_ESTIMATE: "Working estimate",
  SUPPLIER_QUOTE: "Vendor quote",
  COMMITMENT: "Approved purchase",
  INVOICE: "Vendor invoice",
  PAYMENT: "Payment made",
  CREDIT: "Credit received",
  BUDGET_TRANSFER: "Budget moved",
  BUDGET_CHANGE: "Budget changed",
};

const COST_STATUS_LABELS: Readonly<Record<string, string>> = {
  DRAFT: "Still being prepared",
  APPROVED: "Approved",
  SUPERSEDED: "Replaced by a newer record",
  VOIDED: "Cancelled",
};

/** Formats every projection in the commercial budget's event currency. */
function formatMoney(
  amount: number | null | undefined,
  currency: string,
): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount ?? 0);
}

/** Renders the commercial control projection derived from allocations and ledger facts. */
export function BudgetView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const workspace = useCoordinationCommercialWorkspace(eventId);
  const [recordKind, setRecordKind] = useState<FinancialRecordKind | null>(null);
  const data = workspace.data;
  const currency = data?.budget?.currency ?? data?.guardrail?.currency ?? "GBP";
  const packageNames = new Map(
    (data?.packages ?? []).map((item) => [item.id, item.name] as const),
  );

  return (
    <DesignShell active="budget">
      <section className="mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pb-14">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          Event budget
        </p>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
              Budget overview
            </h1>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-4">
              See how much is available, what each package plans to spend, and
              the estimates, quotes, invoices, and payments recorded so far.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setRecordKind("invoice")}>
              <Icon name="FileText" size={14} />
              Add invoice
            </Button>
            <Button onClick={() => setRecordKind("payment")}>
              <Icon name="CheckCircle" size={14} />
              Record payment
            </Button>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Authorised", data?.position?.authorised],
            ["Available", data?.position?.availableToAllocate],
            ["Forecast", data?.position?.forecast],
            ["Variance", data?.position?.variance],
            ["Committed", data?.position?.committed],
            ["Invoiced", data?.position?.invoiced],
            ["Paid", data?.position?.paid],
            ["Outstanding", data?.position?.outstanding],
          ].map(([label, amount]) => (
            <Card className="border border-rule bg-eo-card py-4" key={label}>
              <CardHeader className="px-4">
                <CardTitle className="text-xs font-medium text-ink-4">
                  {label}
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4">
                <p className="font-serif text-2xl font-semibold text-ink">
                  {formatMoney(amount as number | undefined, currency)}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="mt-6 border border-rule bg-eo-card">
          <CardHeader>
            <CardTitle className="text-base text-ink">
              Planned budget by package
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Package</TableHead>
                  <TableHead>Paid by</TableHead>
                  <TableHead className="text-right">Planned budget</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.packages ?? []).map((deliveryPackage) => (
                  <TableRow key={deliveryPackage.id}>
                    <TableCell>
                      <p className="font-medium text-ink">
                        {deliveryPackage.name}
                      </p>
                      <p className="text-xs text-ink-4">
                        {deliveryPackage.packageCode}
                      </p>
                    </TableCell>
                    <TableCell>
                      {BUDGET_TREATMENT_LABELS[
                        deliveryPackage.budgetTreatment
                      ]}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatMoney(
                        deliveryPackage.allocations.reduce(
                          (sum, item) => sum + item.amount,
                          0,
                        ),
                        currency,
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="mt-6 border border-rule bg-eo-card">
          <CardHeader>
            <CardTitle className="text-base text-ink">
              Estimates and payments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Package</TableHead>
                  <TableHead>Record type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.ledgerEntries ?? []).map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell>
                      {packageNames.get(entry.deliveryPackageId) ?? "Package"}
                    </TableCell>
                    <TableCell>
                      {plannerLabel(COST_RECORD_LABELS, entry.entryType)}
                    </TableCell>
                    <TableCell>
                      {plannerLabel(COST_STATUS_LABELS, entry.status)}
                    </TableCell>
                    <TableCell>{entry.reference ?? "—"}</TableCell>
                    <TableCell className="text-right font-medium">
                      {formatMoney(entry.amount, entry.currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        {eventId ? (
          <AddFinancialRecordDialog
            eventId={eventId}
            kind={recordKind}
            packages={data?.packages ?? []}
            onOpenChange={(next) => {
              if (!next) setRecordKind(null);
            }}
          />
        ) : null}
      </section>
    </DesignShell>
  );
}
