"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@eventorch/ui/components/card";
import { Badge } from "@eventorch/ui/components/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eventorch/ui/components/table";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useCoordinationCommercialWorkspace } from "../../../hooks/use-corporate-plan";
import { useEventAuthorization } from "../../../hooks/use-planner-event";
import { ReadOnlyNotice } from "../../../components/event-permission-guard";
import { canEventAction } from "../../../lib/event-authorization";
import { DesignShell } from "../../dashboards/shared/design-shell";
import { BUDGET_TREATMENT_LABELS, plannerLabel } from "../planner-language";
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
  PENDING_APPROVAL: "Awaiting approval",
  APPROVED: "Approved",
  POSTED: "Posted",
  REVERSED: "Closed on cancellation",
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
  const authorization = useEventAuthorization(eventId);
  const [recordKind, setRecordKind] = useState<FinancialRecordKind | null>(
    null,
  );
  const data = workspace.data;
  const canManageCommercials = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
        }
      : null,
    "MANAGE_COMMERCIALS",
  );
  const currency = data?.budget?.currency ?? data?.guardrail?.currency ?? "GBP";
  const packageNames = new Map(
    (data?.packages ?? []).map((item) => [item.id, item.name] as const),
  );
  const activePackages =
    data?.packages.filter(
      (deliveryPackage) => deliveryPackage.lifecycleStatus !== "CANCELLED",
    ) ?? [];
  const cancelledPackages =
    data?.packages.filter(
      (deliveryPackage) => deliveryPackage.lifecycleStatus === "CANCELLED",
    ) ?? [];
  const cancelledPackageIds = new Set(
    cancelledPackages.map((deliveryPackage) => deliveryPackage.id),
  );
  const supersededEntryIds = new Set(
    (data?.ledgerEntries ?? [])
      .filter(
        (entry) =>
          entry.status === "APPROVED" ||
          entry.status === "POSTED" ||
          entry.status === "REVERSED",
      )
      .map((entry) => entry.supersedesEntryId)
      .filter((entryId): entryId is string => Boolean(entryId)),
  );

  return (
    <DesignShell active="budget">
      <section className="mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pb-14">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          Event budget
        </p>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-foreground">
              Budget overview
            </h1>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-foreground-muted">
              See how much is available, what each package plans to spend, and
              the estimates, quotes, invoices, and payments recorded so far.
            </p>
          </div>
          {canManageCommercials ? (
            <div className="flex flex-wrap gap-2">
              <MainButton
                icon={<Icon name="FileText" size={14} />}
                isLeftIconVisible
                variant="outline"
                onClick={() => setRecordKind("invoice")}
              >
                Add invoice
              </MainButton>
              <MainButton
                icon={<Icon name="CheckCircle" size={14} />}
                isLeftIconVisible
                onClick={() => setRecordKind("payment")}
              >
                Record payment
              </MainButton>
            </div>
          ) : null}
        </div>

        {!authorization.isLoading && !canManageCommercials ? (
          <div className="mt-5">
            <ReadOnlyNotice>
              You can review the event budget, but only the Lead Planner or
              organization commercial authority can change allocations or record
              financial transactions.
            </ReadOnlyNotice>
          </div>
        ) : null}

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
            <Card className="border border-border-strong bg-surface py-4" key={label}>
              <CardHeader className="px-4">
                <CardTitle className="text-xs font-medium text-foreground-muted">
                  {label}
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4">
                <p className="text-2xl font-semibold text-foreground">
                  {formatMoney(amount as number | undefined, currency)}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="mt-6 border border-border-strong bg-surface">
          <CardHeader>
            <CardTitle className="text-base text-foreground">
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
                {activePackages.map((deliveryPackage) => (
                  <TableRow key={deliveryPackage.id}>
                    <TableCell>
                      <p className="font-medium text-foreground">
                        {deliveryPackage.name}
                      </p>
                      <p className="text-xs text-foreground-muted">
                        {deliveryPackage.packageCode}
                      </p>
                    </TableCell>
                    <TableCell>
                      {BUDGET_TREATMENT_LABELS[deliveryPackage.budgetTreatment]}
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

        {cancelledPackages.length ? (
          <Card className="mt-6 border border-border-strong bg-surface">
            <CardHeader>
              <CardTitle className="text-base text-foreground">
                Cancelled package records
              </CardTitle>
              <p className="text-sm text-foreground-muted">
                Planned allocations have been released. Commitments, invoices,
                payments, and credits remain available for settlement and audit.
              </p>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Package</TableHead>
                    <TableHead>Budget status</TableHead>
                    <TableHead className="text-right">
                      Records retained
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cancelledPackages.map((deliveryPackage) => (
                    <TableRow key={deliveryPackage.id}>
                      <TableCell>
                        <p className="font-medium text-foreground">
                          {deliveryPackage.name}
                        </p>
                        <p className="text-xs text-foreground-muted">
                          {deliveryPackage.packageCode}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">Allocation released</Badge>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {
                          (data?.ledgerEntries ?? []).filter(
                            (entry) =>
                              entry.deliveryPackageId === deliveryPackage.id,
                          ).length
                        }
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ) : null}

        <Card className="mt-6 border border-border-strong bg-surface">
          <CardHeader>
            <CardTitle className="text-base text-foreground">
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
                      <div className="flex items-center gap-2">
                        <span>
                          {packageNames.get(entry.deliveryPackageId) ??
                            "Package"}
                        </span>
                        {cancelledPackageIds.has(entry.deliveryPackageId) ? (
                          <Badge variant="outline">Cancelled package</Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      {plannerLabel(COST_RECORD_LABELS, entry.entryType)}
                    </TableCell>
                    <TableCell>
                      {supersededEntryIds.has(entry.id)
                        ? "Replaced by a newer record"
                        : plannerLabel(COST_STATUS_LABELS, entry.status)}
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
        {eventId && canManageCommercials ? (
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
