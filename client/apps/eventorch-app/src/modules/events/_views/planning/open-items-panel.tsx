"use client";

import { cn } from "@eventorch/ui/lib/utils";
import { MainButton } from "@eventorch/ui/lib/button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useState } from "react";
import {
  isResolvedItem,
  type ResolutionEngineProps,
  type ResolutionQueueStatus,
} from "./resolution-engine-types";
import { ResolutionItemCard } from "./resolution-item-card";

export type { OpenItem } from "./resolution-engine-types";

/**
 * Renders planning decisions from the server's authoritative issue states.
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
  canApproveQuestions = true,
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
  onDismissIssue,
  onReopenIssue,
}: ResolutionEngineProps) {
  const [filter, setFilter] = useState<ResolutionQueueStatus>(
    appearance === "workspace" ? "OPEN" : "ALL",
  );
  const queue = items;
  const visibleItems = queue.filter((item) => {
    if (filter === "ALL") return true;
    return filter === "RESOLVED" ? isResolvedItem(item) : !isResolvedItem(item);
  });

  const openCount = queue.filter((item) => !isResolvedItem(item)).length;
  const resolvedCount = queue.length - openCount;

  return (
    <section
      className={cn("flex flex-col gap-3")}
      aria-label="Resolution queue"
    >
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
            className={cn(
              "flex h-9 items-center gap-0 rounded-xl bg-surface-subtle p-1",
            )}
            role="group"
            aria-label="Filter decisions"
          >
            {(
              [
                ["OPEN", "Open", openCount],
                ["ALL", "All", queue.length],
                ["RESOLVED", "Finished", resolvedCount],
              ] as const
            ).map(([status, label, count]) => (
              <MainButton
                aria-pressed={filter === status}
                className={cn(
                  "h-full rounded-lg border border-transparent px-3 py-1 text-xs font-semibold shadow-none",
                  filter === status
                    ? "border-border bg-surface text-foreground"
                    : "text-foreground-muted hover:bg-transparent hover:text-foreground",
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
        <EmptyState
          className={cn(
            "border border-border bg-surface",
            appearance === "workspace" && "border border-border",
          )}
          icon={<Icon name="ClipboardText" size={20} />}
          description={
            emptyMessage ??
            `No ${filter === "ALL" ? "" : `${filter.toLowerCase()} `}items.`
          }
        />
      ) : (
        <ul
          className={cn(
            layout === "grid"
              ? "m-0 grid list-none gap-3 p-0 pb-6"
              : "m-0 flex list-none flex-col p-0",
            appearance === "cards" && layout === "list" && "gap-1.5 pb-6",
            appearance === "workspace" &&
              "gap-4 [&>li]:p-5 [&>li>span:first-child]:hidden",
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
              canApproveQuestions={canApproveQuestions}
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
              onDismissIssue={onDismissIssue}
              onReopenIssue={onReopenIssue}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
