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
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  ContentPanel,
  ContentPanelBody,
  ContentPanelDescription,
  ContentPanelHeader,
  ContentPanelTitle,
  } from "@eventorch/ui/components/content-panel";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import {
  RecordTable,
  RecordTableCell,
  RecordTableHeading,
  RecordTableHeader,
} from "@eventorch/ui/components/record-table";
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
    <ContentPanel className="mt-6">
      <ContentPanelHeader>
        <ContentPanelTitle className="text-base font-medium text-foreground">
          {title}
        </ContentPanelTitle>
        {description ? (
          <ContentPanelDescription>{description}</ContentPanelDescription>
        ) : null}
      </ContentPanelHeader>
      <ContentPanelBody>{children}</ContentPanelBody>
    </ContentPanel>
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
            <LoadingSkeleton className="h-28 w-full rounded-xl" />
            <LoadingSkeleton className="h-72 w-full rounded-xl" />
          </div>
        ) : null}

        {!workspace.isLoading && !workspace.isError && !data ? (
          <InlineNotice
            className="mt-6"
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
                <ContentPanel className="min-h-30 px-0" key={metric.label}>
                  <ContentPanelBody className="flex flex-1 flex-col justify-between">
                    <div className="flex items-center justify-between gap-4">
                      <ContentPanelTitle className="text-sm font-normal text-foreground-muted">
                        {metric.label}
                      </ContentPanelTitle>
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
                  </ContentPanelBody>
                </ContentPanel>
              ))}
            </div>

            <BudgetTableCard title="Planned budget by package">
              <RecordTable>
                <RecordTableHeader>
                  <tr>
                    <RecordTableHeading>Package</RecordTableHeading>
                    <RecordTableHeading>Paid by</RecordTableHeading>
                    <RecordTableHeading className="text-right">
                      Planned budget
                    </RecordTableHeading>
                    <RecordTableHeading className="text-right">
                      Current forecast
                    </RecordTableHeading>
                  </tr>
                </RecordTableHeader>
                <tbody>
                  {activePackages.length ? (
                    activePackages.map((deliveryPackage) => (
                      <tr key={deliveryPackage.id}>
                        <RecordTableCell>
                          <p className="font-medium text-foreground">
                            {deliveryPackage.name}
                          </p>
                          <p className="text-xs text-foreground-muted">
                            {deliveryPackage.packageCode}
                          </p>
                        </RecordTableCell>
                        <RecordTableCell>
                          {
                            BUDGET_TREATMENT_LABELS[
                              deliveryPackage.budgetTreatment
                            ]
                          }
                        </RecordTableCell>
                        <RecordTableCell className="text-right font-medium">
                          {formatMoney(
                            deliveryPackage.allocations.reduce(
                              (sum, item) => sum + item.amount,
                              0,
                            ),
                            currency,
                          )}
                        </RecordTableCell>
                        <RecordTableCell className="text-right font-medium">
                          {deliveryPackage.commercialPosition
                            ? formatMoney(
                                deliveryPackage.commercialPosition.forecast,
                                currency,
                              )
                            : "Not available"}
                        </RecordTableCell>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <RecordTableCell
                        className="py-8 text-center text-foreground-muted"
                        colSpan={4}
                      >
                        No active packages to show yet.
                      </RecordTableCell>
                    </tr>
                  )}
                </tbody>
              </RecordTable>
            </BudgetTableCard>

            {cancelledPackages.length ? (
              <BudgetTableCard
                description="Planned allocations have been released. Commitments, invoices, payments, and credits remain available for settlement and audit."
                title="Cancelled package records"
              >
                <RecordTable>
                  <RecordTableHeader>
                    <tr>
                      <RecordTableHeading>Package</RecordTableHeading>
                      <RecordTableHeading>Budget status</RecordTableHeading>
                      <RecordTableHeading className="text-right">
                        Records retained
                      </RecordTableHeading>
                    </tr>
                  </RecordTableHeader>
                  <tbody>
                    {cancelledPackages.map((deliveryPackage) => (
                      <tr key={deliveryPackage.id}>
                        <RecordTableCell>
                          <p className="font-medium text-foreground">
                            {deliveryPackage.name}
                          </p>
                          <p className="text-xs text-foreground-muted">
                            {deliveryPackage.packageCode}
                          </p>
                        </RecordTableCell>
                        <RecordTableCell>
                          <StatusPill variant="outline">
                            Allocation released
                          </StatusPill>
                        </RecordTableCell>
                        <RecordTableCell className="text-right font-medium">
                          {
                            (data?.ledgerEntries ?? []).filter(
                              (entry) =>
                                entry.deliveryPackageId === deliveryPackage.id,
                            ).length
                          }
                        </RecordTableCell>
                      </tr>
                    ))}
                  </tbody>
                </RecordTable>
              </BudgetTableCard>
            ) : null}

            <BudgetTableCard title="Estimates and payments">
              <RecordTable>
                <RecordTableHeader>
                  <tr>
                    <RecordTableHeading>Package</RecordTableHeading>
                    <RecordTableHeading>Record type</RecordTableHeading>
                    <RecordTableHeading>Status</RecordTableHeading>
                    <RecordTableHeading>Reference</RecordTableHeading>
                    <RecordTableHeading className="text-right">
                      Amount
                    </RecordTableHeading>
                  </tr>
                </RecordTableHeader>
                <tbody>
                  {data.ledgerEntries.length ? (
                    data.ledgerEntries.map((entry) => (
                      <tr key={entry.id}>
                        <RecordTableCell>
                          <div className="flex items-center gap-2">
                            <span>
                              {packageNames.get(entry.deliveryPackageId) ??
                                "Package"}
                            </span>
                            {cancelledPackageIds.has(
                              entry.deliveryPackageId,
                            ) ? (
                              <StatusPill variant="outline">
                                Cancelled package
                              </StatusPill>
                            ) : null}
                          </div>
                        </RecordTableCell>
                        <RecordTableCell>
                          {plannerLabel(COST_RECORD_LABELS, entry.entryType)}
                        </RecordTableCell>
                        <RecordTableCell>
                          {supersededEntryIds.has(entry.id)
                            ? "Replaced by a newer record"
                            : plannerLabel(COST_STATUS_LABELS, entry.status)}
                        </RecordTableCell>
                        <RecordTableCell>
                          {entry.reference ?? "—"}
                        </RecordTableCell>
                        <RecordTableCell className="text-right font-medium">
                          {formatMoney(entry.amount, entry.currency)}
                        </RecordTableCell>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <RecordTableCell
                        className="py-8 text-center text-foreground-muted"
                        colSpan={5}
                      >
                        No estimates or transactions recorded yet.
                      </RecordTableCell>
                    </tr>
                  )}
                </tbody>
              </RecordTable>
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
