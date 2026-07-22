"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Icon } from "@eventorch/ui/lib/icons/icon";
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

function eventDisplayName(name: string | null): string {
  return name && name !== "Drafting event…" ? name : "Untitled event";
}

function isWorkItemOverdue(item: OrgWorkItemDto): boolean {
  if (!item.dueDate || item.status === "DONE") return false;
  return new Date(item.dueDate) < new Date(new Date().toDateString());
}

function isIssueOverdue(issue: OrgPlanningIssueDto): boolean {
  if (!issue.dueDate || issue.status === "RESOLVED" || issue.status === "DISMISSED") {
    return false;
  }
  return new Date(issue.dueDate) < new Date(new Date().toDateString());
}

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

function OpenItemRowView({ row }: { readonly row: OpenItemRow }) {
  return (
    <li>
      <Link
        className="flex items-start gap-3 rounded-lg border border-rule bg-eo-card px-4 py-3 transition-colors hover:bg-paper-2"
        href={row.href}
      >
        <span
          aria-hidden
          className={`mt-1.5 size-2 shrink-0 rounded-full ${row.overdue ? "bg-risk" : "bg-rule"}`}
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <Badge className="px-2 py-0.5" variant="secondary">
              {row.eventName}
            </Badge>
            {row.overdue ? (
              <Badge variant="danger">Overdue</Badge>
            ) : row.dueDate ? (
              <span className="font-mono text-xs text-ink-5">
                Due {row.dueDate}
              </span>
            ) : null}
          </span>
          <span className="mt-1.5 block text-sm font-semibold text-ink">
            {row.title}
          </span>
        </span>
        <Icon
          className="mt-1 shrink-0 text-ink-5"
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

export function OpenItemsWidget() {
  const myWork = useMyWorkAcrossOrg();
  const myIssues = useMyIssuesAcrossOrg();

  const isLoading = myWork.isLoading || myIssues.isLoading;
  const isError = myWork.isError || myIssues.isError;

  if (isLoading) {
    return (
      <div className="rounded-xl border border-rule bg-eo-card p-6 text-sm text-ink-4">
        Loading your open items…
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-xl border border-rule bg-eo-card p-6 text-sm text-risk">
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
      <div className="rounded-xl border border-rule bg-eo-card p-8 text-center">
        <Icon className="mx-auto text-ok" name="Check" size={22} />
        <p className="m-0 mt-3 text-sm font-semibold text-ink">
          You are clear for now
        </p>
        <p className="m-0 mt-1 text-sm text-ink-4">
          No open items assigned to you across any event.
        </p>
      </div>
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
