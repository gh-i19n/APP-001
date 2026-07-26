'use client'

import { useMemo } from 'react'
import { useParams } from 'next/navigation'
import { Skeleton } from '@eventorch/ui/components/skeleton'
import { formatCurrency } from '@eventorch/ui/lib/utils'
import type { BudgetLineDto } from '../../../types/budget'
import type { LineRollup } from '../../../types/financial-control'
import {
  useBudget,
  useUpsertBudget,
  useAddBudgetLine,
  useUpdateBudgetLine,
  useRemoveBudgetLine,
} from '../../../hooks/use-budget'
import {
  useCreateFinancialRecord,
  useFinancialControl,
} from '../../../hooks/use-financial-control'
import { useApprovals } from '../../../hooks/use-approvals'
import { DesignShell } from '../../dashboards/shared/design-shell'
import { BudgetApprovalPanel } from './budget-approval-panel'
import { BudgetSummaryBar } from './budget-summary-bar'
import { BudgetLineRow } from './budget-line-row'
import { AddLineForm } from './add-line-form'
import { BudgetDashboardSection } from './budget-dashboard-section'
import { BudgetEstimateReference } from './budget-estimate-reference'
import { FinancialRecordForm } from './financial-record-form'
import { FinancialRecordTable } from './financial-record-table'
import { FinancialSummary } from './financial-summary'
import { UNCATEGORISED, categoryForCapability } from './budget-categories'

interface CategoryGroup {
  readonly category: string
  readonly lines: readonly BudgetLineDto[]
  readonly subtotal: number
  /** Money in this heading not yet decomposed into services. */
  readonly planningPackage: number
}

/**
 * Groups lines under the chart-of-accounts heading their capability reports
 * under, falling back to the stored category only for rows predating the
 * control-account model.
 *
 * Grouping on the raw stored string was how one heading could silently become
 * two: the category was free text with an exact-match contract, so a single
 * character of drift split a line's money away from its own group. Deriving the
 * heading from the capability makes that impossible.
 */
function groupByCategory(lines: readonly BudgetLineDto[]): CategoryGroup[] {
  const groups = new Map<string, BudgetLineDto[]>()
  for (const line of lines) {
    const category =
      categoryForCapability(line.capabilityType) ??
      line.category?.trim() ??
      UNCATEGORISED
    const bucket = groups.get(category)
    if (bucket) {
      bucket.push(line)
    } else {
      groups.set(category, [line])
    }
  }
  return [...groups.entries()].map(([category, groupLines]) => ({
    category,
    lines: groupLines,
    subtotal: groupLines.reduce((sum, line) => sum + line.allocatedAmount, 0),
    // Undecomposed money in this heading. Null contributions are lines whose
    // decomposition the endpoint did not compute, not lines with nothing left.
    planningPackage: groupLines.reduce(
      (sum, line) => sum + (line.planningPackage ?? 0),
      0,
    ),
  }))
}

export function BudgetView() {
  const params = useParams<{ readonly eventId?: string }>()
  const eventId =
    typeof params.eventId === 'string' ? params.eventId : undefined

  const { data: budget, isLoading } = useBudget(eventId)
  const upsert = useUpsertBudget(eventId)
  const addLine = useAddBudgetLine(eventId)
  const updateLine = useUpdateBudgetLine(eventId)
  const removeLine = useRemoveBudgetLine(eventId)
  const { data: financials } = useFinancialControl(eventId)
  const createFinancialRecord = useCreateFinancialRecord(eventId)
  const { data: approvals = [] } = useApprovals(eventId)

  const pendingBudgetApproval =
    approvals.find(
      (approval) =>
        approval.subjectType === 'BUDGET' && approval.status === 'SENT',
    ) ?? null
  const locked = budget?.status === 'LOCKED'
  // Mirrors the server-side guard: a locked or out-for-approval budget
  // rejects structural edits, so don't offer them.
  const readOnly = locked || pendingBudgetApproval !== null

  const isPending =
    upsert.isPending ||
    addLine.isPending ||
    updateLine.isPending ||
    removeLine.isPending

  const rollupsByLine = useMemo(() => {
    const map = new Map<string, LineRollup>()
    for (const rollup of financials?.lineRollups ?? []) {
      map.set(rollup.budgetLineId, rollup)
    }
    return map
  }, [financials?.lineRollups])

  const categoryGroups = useMemo(
    () => groupByCategory(budget?.lines ?? []),
    [budget?.lines],
  )

  return (
    <DesignShell active='budget'>
      <section className='max-w-7xl mx-auto px-4 pb-10 pt-6 sm:px-6 lg:px-8 lg:pb-14'>
        <div className='mb-6'>
          <h1 className='font-serif text-xl font-semibold text-ink'>Budget</h1>
          <p className='mt-1 text-sm text-ink-4'>
            Define the total budget and break it down into line items by
            capability.
          </p>
        </div>

        {isLoading ? (
          <div className='space-y-3'>
            <Skeleton className='h-24 rounded-xl' />
            <Skeleton className='h-10' />
            <Skeleton className='h-10' />
            <Skeleton className='h-10' />
          </div>
        ) : !budget ? (
          <div className='rounded-lg border border-rule bg-eo-card p-6 text-center'>
            <p className='text-sm text-ink-4'>Unable to load budget.</p>
          </div>
        ) : (
          <>
            <BudgetSummaryBar
              budget={budget}
              isSaving={upsert.isPending}
              readOnly={readOnly}
              onUpdateTotal={(totalAmount) =>
                upsert.mutate({
                  totalAmount,
                  currency: budget.currency,
                  status: budget.status,
                })
              }
              onUpdateContingency={(contingencyAmount) =>
                upsert.mutate({
                  currency: budget.currency,
                  status: budget.status,
                  contingencyAmount,
                })
              }
            />

            {eventId ? (
              <BudgetEstimateReference
                currency={budget.currency}
                eventId={eventId}
                readOnly={readOnly}
              />
            ) : null}

            <div className='space-y-8'>
              {budget.lines.length === 0 ? (
                <p className='py-4 text-center text-sm text-ink-5'>
                  No budget lines yet. Add one below.
                </p>
              ) : (
                categoryGroups.map((group) => (
                  <div key={group.category}>
                    <div className='mb-1.5 flex items-baseline justify-between px-1'>
                      <span className='text-xs font-semibold uppercase tracking-widest text-ink-4'>
                        {group.category}
                      </span>
                      <span className='text-xs font-medium tabular-nums text-ink-4'>
                        {group.planningPackage > 0 ? (
                          <span className='mr-3 font-normal text-ink-5'>
                            {formatCurrency(
                              group.planningPackage,
                              budget.currency,
                            )}{' '}
                            undecomposed
                          </span>
                        ) : null}
                        {formatCurrency(group.subtotal, budget.currency)}
                      </span>
                    </div>
                    <div className='space-y-1.5'>
                      {group.lines.map((line) => (
                        <BudgetLineRow
                          key={line.id}
                          currency={budget.currency}
                          isPending={isPending || readOnly}
                          line={line}
                          rollup={rollupsByLine.get(line.id) ?? null}
                          onRemove={(lineId) => removeLine.mutate(lineId)}
                          onUpdate={(lineId, payload) =>
                            updateLine.mutateAsync({ lineId, payload })
                          }
                        />
                      ))}
                    </div>
                  </div>
                ))
              )}

              {!readOnly ? (
                <div className='pt-1'>
                  <AddLineForm
                    isPending={addLine.isPending}
                    onAdd={(payload) => addLine.mutateAsync(payload)}
                  />
                </div>
              ) : null}
            </div>

            {eventId ? (
              <BudgetApprovalPanel
                budget={budget}
                // URL identifier (not budget.eventId): keeps the panel's query
                // keys aligned with the page's own approvals/budget queries,
                // which are keyed by the same slug-or-UUID.
                eventId={eventId}
                pendingApproval={pendingBudgetApproval}
              />
            ) : null}

            {financials ? (
              <BudgetDashboardSection financials={financials} />
            ) : null}

            {financials ? (
              <div className='mt-8 space-y-4'>
                <div>
                  <h2 className='font-serif text-lg font-semibold text-ink'>
                    Financial control
                  </h2>
                  <p className='mt-1 text-sm text-ink-4'>
                    Track estimates, commitments, invoices, payments, and budget
                    variance.
                  </p>
                </div>
                <FinancialSummary financials={financials} />
                <FinancialRecordForm
                  invoices={financials.records.filter(
                    (record) => record.recordType === 'INVOICE',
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
  )
}
