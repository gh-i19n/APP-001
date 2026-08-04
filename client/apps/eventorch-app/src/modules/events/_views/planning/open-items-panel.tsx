"use client";

import { cn } from "@eventorch/ui/lib/utils";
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
  eventId,
  appearance = "cards",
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
  addingClientContact,
  onAddClientContact,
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
  const [filter, setFilter] = useState<ResolutionQueueStatus>(
    appearance === "workspace" ? "OPEN" : "ALL",
  );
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
  const openCount = queue.filter((item) => !isResolvedItem(item)).length;
  const resolvedCount = queue.length - openCount;

  /** Shows a submitted answer as resolved immediately while the query refreshes. */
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
    <section
      className={cn("flex flex-col gap-3")}
      aria-label="Resolution queue"
    >
      {showHeader ? (
        <div
          className={cn(
            "flex gap-3 rounded-lg border border-border bg-surface p-3",
          )}
        >
          <div
            className={cn(
              "grid size-10 shrink-0 place-items-center self-start rounded-full bg-success-subtle",
            )}
          >
            <span className={cn("text-sm font-medium text-success")}>
              {readiness}%
            </span>
          </div>
          <div className={cn("min-w-0 flex-1")}>
            <div className={cn("text-sm font-semibold text-foreground")}>
              {readiness === 100
                ? "All items resolved"
                : "Resolution readiness"}
            </div>
            <div className={cn("mt-0.5 text-xs text-foreground-muted")}>
              {resolvedWeight} of {totalWeight} weighted points
            </div>
            {showFilters ? (
              <div className={cn("mt-2.5 flex gap-1")}>
                {(["ALL", "OPEN", "RESOLVED"] as const).map((status) => (
                  <MainButton
                    key={status}
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-pressed={filter === status}
                    onClick={() => setFilter(status)}
                    className={cn(
                      "h-auto rounded-full px-2 py-0.5 text-xs font-semibold capitalize shadow-none",
                      filter === status
                        ? "bg-primary text-surface hover:bg-primary hover:text-surface"
                        : "text-foreground-muted hover:text-foreground",
                    )}
                  >
                    {status}
                  </MainButton>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {!showHeader && showFilters && queue.length > 0 ? (
        <div
          className={cn(
            "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
          )}
        >
          <p className={cn("m-0 text-xs text-foreground-muted")}>
            Showing {visibleItems.length} of {queue.length} decisions
          </p>
          <div
            className={cn("flex items-center gap-5")}
            role="group"
            aria-label="Filter decisions"
          >
            {(
              [
                ["OPEN", "Needs action", openCount],
                ["ALL", "All", queue.length],
                ["RESOLVED", "Resolved", resolvedCount],
              ] as const
            ).map(([status, label, count]) => (
              <MainButton
                aria-pressed={filter === status}
                className={cn(
                  "h-8 rounded-none border-b-2 px-0 text-xs font-semibold shadow-none hover:bg-transparent",
                  filter === status
                    ? "border-primary text-primary"
                    : "border-transparent text-foreground-muted hover:text-foreground",
                )}
                key={status}
                onClick={() => setFilter(status)}
                size="sm"
                type="button"
                variant="ghost"
              >
                {label} {count}
              </MainButton>
            ))}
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
        <Empty
          className={cn(
            "border border-border-strong bg-surface",
            appearance === "workspace" && "shadow-xs",
          )}
        >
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
          className={cn(
            layout === "grid"
              ? "m-0 grid list-none gap-3 p-0 pb-6 md:grid-cols-2"
              : "m-0 flex list-none flex-col p-0",
            appearance === "cards" && layout === "list" && "gap-1.5 pb-6",
            appearance === "workspace" &&
              "overflow-hidden rounded-xl bg-surface shadow-xs [&>li]:rounded-none [&>li]:border-x-0 [&>li]:border-t-0 [&>li]:border-b [&>li]:border-border [&>li]:p-4 [&>li>span:first-child]:hidden [&>li:last-child]:border-b-0 sm:[&>li]:p-5",
          )}
        >
          {visibleItems.map((item) => (
            <ResolutionItemCard
              key={item.id}
              appearance={appearance}
              eventId={eventId}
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
              addingClientContact={addingClientContact}
              onAddClientContact={onAddClientContact}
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
