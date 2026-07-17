"use client";

import { useParams } from "next/navigation";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import {
  useBudget,
  useUpsertBudget,
  useAddBudgetLine,
  useUpdateBudgetLine,
  useRemoveBudgetLine,
} from "../../../hooks/use-budget";
import {
  useCreateFinancialRecord,
  useFinancialControl,
} from "../../../hooks/use-financial-control";
import {
  useApproveBudgetEstimate,
  useBudgetEstimate,
  useGenerateBudgetEstimate,
  useUpdateBudgetEstimate,
} from "../../../hooks/use-budget-estimate";
import { DesignShell } from "../../dashboards/shared/design-shell";
import { BudgetSummaryBar } from "./budget-summary-bar";
import { BudgetLineRow } from "./budget-line-row";
import { AddLineForm } from "./add-line-form";
import { BudgetEstimatePanel } from "./budget-estimate-panel";
import { FinancialRecordForm } from "./financial-record-form";
import { FinancialRecordTable } from "./financial-record-table";
import { FinancialSummary } from "./financial-summary";

export function BudgetView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  const { data: budget, isLoading } = useBudget(eventId);
  const upsert = useUpsertBudget(eventId);
  const addLine = useAddBudgetLine(eventId);
  const updateLine = useUpdateBudgetLine(eventId);
  const removeLine = useRemoveBudgetLine(eventId);
  const { data: financials } = useFinancialControl(eventId);
  const createFinancialRecord = useCreateFinancialRecord(eventId);
  const { data: estimate, isLoading: isEstimateLoading } =
    useBudgetEstimate(eventId);
  const generateEstimate = useGenerateBudgetEstimate(eventId);
  const updateEstimate = useUpdateBudgetEstimate(eventId);
  const approveEstimate = useApproveBudgetEstimate(eventId);

  const isPending =
    upsert.isPending ||
    addLine.isPending ||
    updateLine.isPending ||
    removeLine.isPending;

  return (
    <DesignShell active="budget">
      <section className="w-full px-4 pb-10 pt-6 sm:px-6 lg:px-8 lg:pb-14">
        <div className="mb-6">
          <h1 className="font-serif text-xl font-semibold text-ink">Budget</h1>
          <p className="mt-1 text-sm text-ink-4">
            Define the total budget and break it down into line items by
            capability.
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        ) : !budget ? (
          <div className="rounded-lg border border-rule bg-eo-card p-6 text-center">
            <p className="text-sm text-ink-4">Unable to load budget.</p>
          </div>
        ) : (
          <>
            <BudgetSummaryBar
              budget={budget}
              isSaving={upsert.isPending}
              onUpdateTotal={(totalAmount) =>
                upsert.mutate({
                  totalAmount,
                  currency: budget.currency,
                  status: budget.status,
                })
              }
            />

            <div className="space-y-1.5">
              {budget.lines.length === 0 ? (
                <p className="py-4 text-center text-sm text-ink-5">
                  No budget lines yet. Add one below.
                </p>
              ) : (
                budget.lines.map((line) => (
                  <BudgetLineRow
                    key={line.id}
                    currency={budget.currency}
                    isPending={isPending}
                    line={line}
                    onRemove={(lineId) => removeLine.mutate(lineId)}
                    onUpdate={(lineId, payload) =>
                      updateLine.mutate({ lineId, payload })
                    }
                  />
                ))
              )}

              <div className="pt-1">
                <AddLineForm
                  isPending={addLine.isPending}
                  onAdd={(payload) => addLine.mutate(payload)}
                />
              </div>
            </div>

            <BudgetEstimatePanel
              estimate={estimate ?? null}
              currency={budget.currency}
              isLoading={isEstimateLoading}
              isGenerating={generateEstimate.isPending}
              isSaving={updateEstimate.isPending}
              isApproving={approveEstimate.isPending}
              onGenerate={() => generateEstimate.mutate(undefined)}
              onSaveLines={(lines) =>
                updateEstimate.mutate({
                  lines,
                  assumptions: estimate?.draft.assumptions ?? [],
                  factorsConsidered: estimate?.draft.factorsConsidered ?? [],
                  overallConfidence: estimate?.draft.overallConfidence ?? null,
                  currency: estimate?.draft.currency ?? budget.currency,
                })
              }
              onApprove={() => approveEstimate.mutate(undefined)}
            />

            {financials ? (
              <div className="mt-8 space-y-4">
                <div>
                  <h2 className="font-serif text-lg font-semibold text-ink">
                    Financial control
                  </h2>
                  <p className="mt-1 text-sm text-ink-4">
                    Track estimates, commitments, invoices, payments, and budget
                    variance.
                  </p>
                </div>
                <FinancialSummary financials={financials} />
                <FinancialRecordForm
                  invoices={financials.records.filter(
                    (record) => record.recordType === "INVOICE",
                  )}
                  isPending={createFinancialRecord.isPending}
                  lines={budget.lines}
                  onSubmit={(payload) => createFinancialRecord.mutate(payload)}
                />
                <FinancialRecordTable
                  currency={financials.currency}
                  lines={budget.lines}
                  records={financials.records}
                />
              </div>
            ) : null}
          </>
        )}
      </section>
    </DesignShell>
  );
}
