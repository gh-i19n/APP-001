"use client";

import { cn } from "@eventorch/ui/lib/utils";
import { Badge } from "@eventorch/ui/components/badge";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import Link from "next/link";
import {
  useMyIssuesAcrossOrg,
  useMyWorkAcrossOrg,
} from "../../hooks/use-collaboration";
import type {
  OrgPlanningIssueDto,
  OrgWorkItemDto,
} from "../../types/collaboration";

interface OpenItemRow {
  readonly key: string;
  readonly title: string;
  readonly eventName: string;
  readonly href: string;
  readonly dueDate: string | null;
  readonly overdue: boolean;
}

/** Normalises draft placeholder names for planner-facing rows. */
function eventDisplayName(name: string | null): string {
  return name && name !== "Drafting event…" ? name : "Untitled event";
}

/** Returns whether an unfinished work item has passed its due date. */
function isWorkItemOverdue(item: OrgWorkItemDto): boolean {
  if (!item.dueDate || item.status === "DONE") return false;
  return new Date(item.dueDate) < new Date(new Date().toDateString());
}

/** Returns whether an unresolved planning issue has passed its due date. */
function isIssueOverdue(issue: OrgPlanningIssueDto): boolean {
  if (
    !issue.dueDate ||
    issue.status === "RESOLVED" ||
    issue.status === "DISMISSED"
  ) {
    return false;
  }
  return new Date(issue.dueDate) < new Date(new Date().toDateString());
}

/** Adapts cross-event work into the shared compact row model. */
function workItemToRow(item: OrgWorkItemDto): OpenItemRow {
  return {
    key: `work-${item.id}`,
    title: item.title,
    eventName: eventDisplayName(item.eventName),
    href: `/events/${item.eventSlug ?? item.eventId}/my-work`,
    dueDate: item.dueDate,
    overdue: isWorkItemOverdue(item),
  };
}

/** Adapts a planning question into the shared compact row model. */
function issueToRow(issue: OrgPlanningIssueDto): OpenItemRow {
  return {
    key: `issue-${issue.id}`,
    title: issue.question,
    eventName: eventDisplayName(issue.eventName),
    href: `/events/${issue.eventSlug ?? issue.eventId}/concept/open-questions`,
    dueDate: issue.dueDate,
    overdue: isIssueOverdue(issue),
  };
}

/** Renders a single assigned item with event and due-date context. */
function OpenItemRowView({ row }: { readonly row: OpenItemRow }) {
  return (
    <li>
      <Link
        className="flex items-start gap-3 rounded-lg bg-surface px-4 py-3 shadow-xs transition-colors hover:bg-surface-subtle"
        href={row.href}
      >
        <span
          aria-hidden
          className={cn(
            "mt-1.5 size-2 shrink-0 rounded-full",
            row.overdue ? "bg-danger" : "bg-border",
          )}
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <Badge className="px-2 py-0.5" variant="secondary">
              {row.eventName}
            </Badge>
            {row.overdue ? (
              <Badge variant="danger">Overdue</Badge>
            ) : row.dueDate ? (
              <span className="font-mono text-xs text-foreground-muted">
                Due {row.dueDate}
              </span>
            ) : null}
          </span>
          <span className="mt-1.5 block text-sm font-semibold text-foreground">
            {row.title}
          </span>
        </span>
        <Icon
          className="mt-1 shrink-0 text-foreground-muted"
          name="ChevronRight"
          size={14}
        />
      </Link>
    </li>
  );
}

/** Overdue rows lead regardless of source; each source's own arrival order is otherwise preserved. */
function sortForDisplay(rows: readonly OpenItemRow[]): readonly OpenItemRow[] {
  const overdue = rows.filter((row) => row.overdue);
  const rest = rows.filter((row) => !row.overdue);
  return [...overdue, ...rest];
}

/** Combines the planner's tasks and questions into one cross-event work queue. */
export function OpenItemsWidget() {
  const myWork = useMyWorkAcrossOrg();
  const myIssues = useMyIssuesAcrossOrg();

  const isLoading = myWork.isLoading || myIssues.isLoading;
  const isError = myWork.isError || myIssues.isError;

  if (isLoading) {
    return (
      <div className="min-h-48 space-y-3 rounded-xl bg-surface p-6 shadow-xs">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-48 rounded-xl bg-surface p-6 text-sm text-danger shadow-xs">
        Unable to load your open items. Refresh to retry.
      </div>
    );
  }

  const rows = [
    ...(myWork.data ?? []).map(workItemToRow),
    ...(myIssues.data ?? []).map(issueToRow),
  ];

  if (rows.length === 0) {
    return (
      <Empty className="min-h-48 bg-surface p-6 shadow-xs">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon className="text-success" name="Check" />
          </EmptyMedia>
          <EmptyTitle>Your queue is clear</EmptyTitle>
          <EmptyDescription>
            No open work is assigned to you across the portfolio.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <ul className="m-0 grid max-h-96 list-none gap-2.5 overflow-y-auto p-0">
      {sortForDisplay(rows).map((row) => (
        <OpenItemRowView key={row.key} row={row} />
      ))}
    </ul>
  );
}
