"use client";

import {
  AddFinancialRecordDialog,
  type FinancialRecordKind,
} from "@/features/budgeting/components/budget-builder/add-financial-record-dialog";
import { useCoordinationCommercialWorkspace } from "@/features/delivery-packages/hooks/use-planning";
import {
  BUDGET_TREATMENT_LABELS,
  plannerLabel,
} from "@/features/delivery-packages/utilities/planner-language";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import { ReadOnlyNotice } from "@/features/event-workspace/components/event-permission-guard";
import { useEventAuthorization } from "@/features/event-workspace/hooks/use-planner-event";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { Badge } from "@eventorch/ui/primitives/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eventorch/ui/primitives/card";
import { Skeleton } from "@eventorch/ui/primitives/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eventorch/ui/primitives/table";
import { useParams } from "next/navigation";
import { type ReactNode, useState } from "react";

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

function BudgetTableCard({
  children,
  description,
  title,
}: {
  readonly children: ReactNode;
  readonly description?: string;
  readonly title: string;
}) {
  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle className="text-base font-medium text-foreground">
          {title}
        </CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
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
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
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
  const metrics = [
    {
      icon: "WalletMoney",
      label: "Authorised",
      value: data?.position?.authorised,
    },
    {
      icon: "Wallet",
      label: "Available",
      value: data?.position?.availableToAllocate,
    },
    { icon: "TrendUp", label: "Forecast", value: data?.position?.forecast },
    {
      icon: "ArrowSwapVertical",
      label: "Variance",
      value: data?.position?.variance,
    },
    {
      icon: "CardReceive",
      label: "Committed",
      value: data?.position?.committed,
    },
    {
      icon: "DocumentText",
      label: "Invoiced",
      value: data?.position?.invoiced,
    },
    { icon: "TickCircle", label: "Paid", value: data?.position?.paid },
    {
      icon: "MoneyTime",
      label: "Outstanding",
      value: data?.position?.outstanding,
    },
  ] as const;

  return (
    <DesignShell active="budget">
      <PageContainer as="section" className="pb-10 pt-6 lg:pb-14">
        <PageHeader
          actions={
            canManageCommercials &&
            data &&
            !workspace.isLoading &&
            !workspace.isError ? (
              <>
                <ActionButton
                  type="button"
                  icon={<Icon name="DocumentText" size={14} />}
                  isLeftIconVisible
                  variant="outline"
                  onClick={() => setRecordKind("invoice")}
                >
                  Add invoice
                </ActionButton>
                <ActionButton
                  type="button"
                  icon={<Icon name="TickCircle" size={14} />}
                  isLeftIconVisible
                  onClick={() => setRecordKind("payment")}
                >
                  Record payment
                </ActionButton>
              </>
            ) : null
          }
          description="See how much is available, what each package plans to spend, and the estimates, quotes, invoices, and payments recorded so far."
          title="Budget overview"
        />

        {!authorization.isLoading && !canManageCommercials ? (
          <div className="mt-5">
            <ReadOnlyNotice>
              You can review the event budget, but only the Lead Planner or
              organization commercial authority can change allocations or record
              financial transactions.
            </ReadOnlyNotice>
          </div>
        ) : null}

        {workspace.isError ? (
          <InlineNotice
            className="mt-6"
            icon={<Icon name="Warning2" size={16} />}
            title="Budget could not be loaded"
            tone="danger"
          >
            <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted">
              <span>We could not retrieve the latest budget position.</span>
              <ActionButton
                type="button"
                onClick={() => void workspace.refetch()}
                size="sm"
                variant="outline"
              >
                Try again
              </ActionButton>
            </div>
          </InlineNotice>
        ) : null}

        {workspace.isLoading ? (
          <div className="mt-6 space-y-4">
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-72 w-full rounded-xl" />
          </div>
        ) : null}

        {!workspace.isLoading && !workspace.isError && !data ? (
          <InlineNotice
            className="mt-6"
            icon={<Icon name="Warning2" size={16} />}
            title="Budget is not available"
            tone="warning"
          >
            Open a valid event to view its budget position.
          </InlineNotice>
        ) : null}

        {!workspace.isLoading && !workspace.isError && data ? (
          <>
            <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {metrics.map((metric) => (
                <Card className="min-h-30 px-0" key={metric.label}>
                  <CardContent className="flex flex-1 flex-col justify-between">
                    <div className="flex items-center justify-between gap-4">
                      <CardTitle className="text-sm font-normal text-foreground-muted">
                        {metric.label}
                      </CardTitle>
                      <div className="rounded-lg bg-muted p-2">
                        <Icon
                          aria-hidden="true"
                          className="size-4 text-foreground-muted"
                          name={metric.icon}
                        />
                      </div>
                    </div>
                    <p className="text-xl font-semibold tracking-tight text-foreground tabular-nums">
                      {metric.value == null
                        ? "Not available"
                        : formatMoney(metric.value, currency)}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <BudgetTableCard title="Planned budget by package">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Package</TableHead>
                    <TableHead>Paid by</TableHead>
                    <TableHead className="text-right">Planned budget</TableHead>
                    <TableHead className="text-right">
                      Current forecast
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activePackages.length ? (
                    activePackages.map((deliveryPackage) => (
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
                          {
                            BUDGET_TREATMENT_LABELS[
                              deliveryPackage.budgetTreatment
                            ]
                          }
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
                        <TableCell className="text-right font-medium">
                          {deliveryPackage.commercialPosition
                            ? formatMoney(
                                deliveryPackage.commercialPosition.forecast,
                                currency,
                              )
                            : "Not available"}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell
                        className="py-8 text-center text-foreground-muted"
                        colSpan={4}
                      >
                        No active packages to show yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </BudgetTableCard>

            {cancelledPackages.length ? (
              <BudgetTableCard
                description="Planned allocations have been released. Commitments, invoices, payments, and credits remain available for settlement and audit."
                title="Cancelled package records"
              >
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
              </BudgetTableCard>
            ) : null}

            <BudgetTableCard title="Estimates and payments">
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
                  {data.ledgerEntries.length ? (
                    data.ledgerEntries.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span>
                              {packageNames.get(entry.deliveryPackageId) ??
                                "Package"}
                            </span>
                            {cancelledPackageIds.has(
                              entry.deliveryPackageId,
                            ) ? (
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
                    ))
                  ) : (
                    <TableRow>
                      <TableCell
                        className="py-8 text-center text-foreground-muted"
                        colSpan={5}
                      >
                        No estimates or transactions recorded yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </BudgetTableCard>
            {eventId && canManageCommercials ? (
              <AddFinancialRecordDialog
                eventId={eventId}
                kind={recordKind}
                ledgerEntries={data?.ledgerEntries ?? []}
                packages={data?.packages ?? []}
                onOpenChange={(next) => {
                  if (!next) setRecordKind(null);
                }}
              />
            ) : null}
          </>
        ) : null}
      </PageContainer>
    </DesignShell>
  );
}
