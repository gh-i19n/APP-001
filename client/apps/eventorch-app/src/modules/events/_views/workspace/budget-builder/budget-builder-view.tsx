"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  useBudget,
  useUpsertBudget,
  useAddBudgetLine,
  useUpdateBudgetLine,
  useRemoveBudgetLine,
} from "../../../hooks/use-budget";
import { DesignShell } from "../../dashboards/shared/design-shell";
import { BudgetSummaryBar } from "./budget-summary-bar";
import { BudgetLineRow } from "./budget-line-row";
import { AddLineForm } from "./add-line-form";

export function BudgetBuilderView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  const { data: budget, isLoading } = useBudget(eventId);
  const upsert = useUpsertBudget(eventId);
  const addLine = useAddBudgetLine(eventId);
  const updateLine = useUpdateBudgetLine(eventId);
  const removeLine = useRemoveBudgetLine(eventId);

  const isPending =
    upsert.isPending ||
    addLine.isPending ||
    updateLine.isPending ||
    removeLine.isPending;

  return (
    <DesignShell active="workspace" useRail={false}>
      <section className="w-full px-4 pb-10 pt-6 sm:px-6 lg:px-8 lg:pb-14">
        {/* Back to workspace */}
        {eventId ? (
          <Link
            className="mb-4 inline-flex items-center gap-1.5 text-xs text-ink-4 hover:text-ink"
            href={`/events/${eventId}/workspace`}
          >
            <Icon name="ChevronLeft" size={12} />
            Workspace
          </Link>
        ) : null}

        <div className="mb-6">
          <h1 className="font-serif text-xl font-semibold text-ink">
            Budget Builder
          </h1>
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
          </>
        )}
      </section>
    </DesignShell>
  );
}
