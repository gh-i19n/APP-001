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
import { useParams } from "next/navigation";
import { useCoordinationCommercialWorkspace } from "../../../hooks/use-corporate-plan";
import { DesignShell } from "../../dashboards/shared/design-shell";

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
  const data = workspace.data;
  const currency = data?.budget?.currency ?? data?.guardrail?.currency ?? "GBP";
  const packageNames = new Map(
    (data?.packages ?? []).map((item) => [item.id, item.name] as const),
  );

  return (
    <DesignShell active="budget">
      <section className="mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pb-14">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          Coordination commercial control
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
          Commercial position
        </h1>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-4">
          Authority starts with the confirmed Concept guardrail. Package
          allocations reserve capacity; append-only facts record estimates,
          quotes, commitments, invoices, payments, and credits.
        </p>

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
              Package allocations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Package</TableHead>
                  <TableHead>Treatment</TableHead>
                  <TableHead className="text-right">Allocated</TableHead>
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
                      {deliveryPackage.budgetTreatment.replaceAll("_", " ")}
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
              Append-only commercial ledger
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Package</TableHead>
                  <TableHead>Fact</TableHead>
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
                      {entry.entryType.replaceAll("_", " ")}
                    </TableCell>
                    <TableCell>{entry.status.replaceAll("_", " ")}</TableCell>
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
      </section>
    </DesignShell>
  );
}
