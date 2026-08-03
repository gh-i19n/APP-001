"use client";

import { MainButton } from "@eventorch/ui/lib/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@eventorch/ui/components/empty";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useMemo, useState } from "react";
import {
  isResolvedItem,
  type OpenItem,
  type ResolutionEngineProps,
  type ResolutionQueueStatus,
} from "./resolution-engine-types";
import { ResolutionItemCard } from "./resolution-item-card";

export type { OpenItem } from "./resolution-engine-types";

/**
 * Renders the queue of open planning items (clarification questions,
 * missing-workstream gaps, etc.) that still need a decision before the plan
 * can be considered ready. Tracks a client-only "resolved" override per item
 * so the UI can show an item as answered immediately, without waiting for
 * the list to re-fetch from the server.
 */
export function ResolutionEngine({
  items,
  saving,
  currency,
  layout = "list",
  showHeader = true,
  showFilters = true,
  emptyMessage,
  clientContacts,
  briefConfirmed = false,
  briefEdited = false,
  currentUserId,
  canManageQuestions = true,
  canResolveAssignedQuestions = true,
  onResolveIssue,
  onAddService,
  onEscalateIssue,
  internalAssignees,
  onAssignIssue,
  onConvertToService,
  onConvertToConstraint,
  onConvertToRisk,
  onCheckBlastRadius,
  onSetDueDate,
  onApproveAnswer,
  onRejectAnswer,
}: ResolutionEngineProps) {
  const [filter, setFilter] = useState<ResolutionQueueStatus>("ALL");
  const [resolvedOverrides, setResolvedOverrides] = useState<
    Readonly<Record<string, { answerJson: string; resolvedAt: string }>>
  >({});

  const queue = useMemo(
    () =>
      items.map((item) => {
        const override = resolvedOverrides[item.id];
        return override
          ? {
              ...item,
              status: "RESOLVED",
              answerJson: override.answerJson,
              resolvedAt: override.resolvedAt,
            }
          : item;
      }),
    [items, resolvedOverrides],
  );
  const visibleItems = queue.filter((item) => {
    if (filter === "ALL") return true;
    return filter === "RESOLVED" ? isResolvedItem(item) : !isResolvedItem(item);
  });
  const totalWeight = queue.reduce(
    (sum, item) => sum + (item.readinessWeight ?? 1),
    0,
  );
  const resolvedWeight = queue.reduce(
    (sum, item) =>
      sum + (isResolvedItem(item) ? (item.readinessWeight ?? 1) : 0),
    0,
  );
  const readiness =
    totalWeight === 0 ? 100 : Math.round((resolvedWeight / totalWeight) * 100);

  const markResolved = (
    item: OpenItem,
    answer: Readonly<Record<string, unknown>>,
    resolvedAt: string,
  ) => {
    setResolvedOverrides((current) => ({
      ...current,
      [item.id]: { answerJson: JSON.stringify(answer), resolvedAt },
    }));
  };

  return (
    <section className="flex flex-col gap-3" aria-label="Resolution queue">
      {showHeader ? (
        <div className="flex gap-3 rounded-lg border border-rule bg-eo-card p-3">
          <div className="grid size-10 shrink-0 place-items-center self-start rounded-full bg-ok-tint">
            <span className="text-sm font-medium text-ok">{readiness}%</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-ink">
              {readiness === 100
                ? "All items resolved"
                : "Resolution readiness"}
            </div>
            <div className="mt-0.5 text-xs text-ink-4">
              {resolvedWeight} of {totalWeight} weighted points
            </div>
            {showFilters ? (
              <div className="flex gap-1 mt-2.5">
                {(["ALL", "OPEN", "RESOLVED"] as const).map((status) => (
                  <MainButton
                    key={status}
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-pressed={filter === status}
                    onClick={() => setFilter(status)}
                    className={`h-auto rounded-full px-2 py-0.5 text-xs font-semibold uppercase tracking-wider shadow-none ${
                      filter === status
                        ? "bg-accent text-paper hover:bg-accent hover:text-paper"
                        : "text-ink-4 hover:text-ink"
                    }`}
                  >
                    {status}
                  </MainButton>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {visibleItems.length === 0 ? (
        /*
         * An empty queue is an absence of work, so it uses the shared Empty
         * primitive rather than a bare centred paragraph. The message stays
         * caller-supplied (`emptyMessage`) because what "nothing here" means
         * depends on the queue being rendered — resolved-only views read very
         * differently from the active queue — falling back to a filter-aware
         * default.
         */
        <Empty className="border border-rule-2 bg-eo-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon name="ClipboardList" size={20} />
            </EmptyMedia>
            <EmptyDescription>
              {emptyMessage ??
                `No ${filter === "ALL" ? "" : `${filter.toLowerCase()} `}items.`}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul
          className={
            layout === "grid"
              ? "m-0 grid list-none gap-3 p-0 pb-6 md:grid-cols-2"
              : "m-0 flex list-none flex-col gap-1.5 p-0 pb-6"
          }
        >
          {visibleItems.map((item) => (
            <ResolutionItemCard
              key={item.id}
              item={item}
              saving={saving}
              currency={currency}
              clientContacts={clientContacts}
              briefConfirmed={briefConfirmed}
              briefEdited={briefEdited}
              currentUserId={currentUserId}
              canManageQuestions={canManageQuestions}
              canResolveAssignedQuestions={canResolveAssignedQuestions}
              onResolveIssue={onResolveIssue}
              onAddService={onAddService}
              onEscalateIssue={onEscalateIssue}
              internalAssignees={internalAssignees}
              onAssignIssue={onAssignIssue}
              onConvertToService={onConvertToService}
              onConvertToConstraint={onConvertToConstraint}
              onConvertToRisk={onConvertToRisk}
              onCheckBlastRadius={onCheckBlastRadius}
              onSetDueDate={onSetDueDate}
              onApproveAnswer={onApproveAnswer}
              onRejectAnswer={onRejectAnswer}
              onResolved={markResolved}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
