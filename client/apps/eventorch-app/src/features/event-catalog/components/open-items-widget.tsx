"use client";

import {
  useMyIssuesAcrossOrg,
  useMyWorkAcrossOrg,
} from "@/features/collaboration/hooks/use-collaboration";
import type {
  OrgPlanningIssueDto,
  OrgTaskDto,
} from "@eventorch/api/contracts/collaboration";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { cn } from "@eventorch/ui/lib/utils";
import { formatViewerDate } from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import {
  ContentPanel,
  ContentPanelBody,
  ContentPanelHeader,
  ContentPanelTitle,
} from "@eventorch/ui/components/content-panel";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import Link from "next/link";

interface OpenItemRow {
  readonly key: string;
  readonly title: string;
  readonly eventName: string;
  readonly href: string;
  readonly dueDate: string | null;
  readonly overdue: boolean;
  readonly deadlineStatusAvailable: boolean;
}

/** Normalises draft placeholder names for planner-facing rows. */
function eventDisplayName(name: string | null): string {
  return name && name !== "Drafting event…" ? name : "Untitled event";
}

/** Adapts cross-event work into the shared compact row model. */
function taskToRow(item: OrgTaskDto): OpenItemRow {
  return {
    key: `work-${item.id}`,
    title: item.title,
    eventName: eventDisplayName(item.eventName),
    href: `/events/${item.eventSlug ?? item.eventId}/my-work`,
    dueDate: item.dueDate,
    overdue: item.overdue === true,
    deadlineStatusAvailable: item.deadlineStatusAvailable === true,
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
    overdue: issue.overdue === true,
    deadlineStatusAvailable: issue.deadlineStatusAvailable === true,
  };
}

/** Renders a single assigned item with event and due-date context. */
function OpenItemRowView({ row }: { readonly row: OpenItemRow }) {
  const viewerTime = useViewerDateTimeContext();
  const dueDate = row.dueDate
    ? formatViewerDate(row.dueDate, undefined, viewerTime)
    : null;
  return (
    <li>
      <Link
        className={cn(
          "group flex items-center gap-3 rounded-md border border-transparent bg-surface-subtle px-3 py-3 transition-colors hover:border-border",
          row.overdue && "bg-danger-subtle",
        )}
        href={row.href}
      >
        <span
          aria-hidden
          className={cn(
            "size-2 shrink-0 rounded-full",
            row.overdue ? "bg-danger" : "bg-border",
          )}
        />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-foreground">
            {row.title}
          </span>
          <span className="mt-1 block truncate text-xs text-foreground-muted">
            {row.eventName}
            {row.overdue
              ? " · Overdue"
              : row.dueDate
                ? ` · Due ${dueDate ?? "—"}${row.deadlineStatusAvailable ? "" : " · Event timezone unavailable"}`
                : ""}
          </span>
        </span>
        <Icon
          className="shrink-0 text-foreground-muted"
          name="ArrowRight2"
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

  if (myWork.isLoading && myIssues.isLoading) {
    return (
      <ContentPanel className="h-full min-h-0 overflow-hidden">
        <ContentPanelHeader>
          <ContentPanelTitle className="text-base">
            Your open work
          </ContentPanelTitle>
        </ContentPanelHeader>
        <ContentPanelBody className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
          <LoadingSkeleton className="h-4 w-2/3" />
          <LoadingSkeleton className="h-4 w-full" />
          <LoadingSkeleton className="h-4 w-4/5" />
        </ContentPanelBody>
      </ContentPanel>
    );
  }

  const rows = [
    ...(myWork.data ?? []).map(taskToRow),
    ...(myIssues.data ?? []).map(issueToRow),
  ];
  const hasMissingSource =
    myWork.isLoading ||
    myWork.isError ||
    myIssues.isLoading ||
    myIssues.isError;

  if (rows.length === 0 && !hasMissingSource) {
    return (
      <EmptyState
        className="h-full min-h-0 border-solid bg-surface p-6 md:p-6"
        icon={<Icon size={16} className="text-success" name="TickCircle" />}
        title="You're all caught up"
        description="Nothing is assigned to you right now."
      />
    );
  }

  return (
    <ContentPanel className="h-full min-h-0 overflow-hidden">
      <ContentPanelHeader className="pb-0">
        <ContentPanelTitle className="text-base">Your work</ContentPanelTitle>
      </ContentPanelHeader>
      <ContentPanelBody
        aria-label="Your open work list"
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pt-4"
        role="region"
        tabIndex={0}
      >
        {myWork.isError ? (
          <InlineNotice
            title={
              myWork.data
                ? "Your tasks could not be refreshed"
                : "Your tasks could not be loaded"
            }
            tone="danger"
          >
            <ActionButton
              type="button"
              className="mt-2"
              onClick={() => void myWork.refetch()}
              size="sm"
              variant="outline"
            >
              Try again
            </ActionButton>
          </InlineNotice>
        ) : myWork.isLoading ? (
          <p className="text-sm text-foreground-muted">Loading your tasks…</p>
        ) : null}
        {myIssues.isError ? (
          <InlineNotice
            title={
              myIssues.data
                ? "Your questions could not be refreshed"
                : "Your questions could not be loaded"
            }
            tone="danger"
          >
            <ActionButton
              type="button"
              className="mt-2"
              onClick={() => void myIssues.refetch()}
              size="sm"
              variant="outline"
            >
              Try again
            </ActionButton>
          </InlineNotice>
        ) : myIssues.isLoading ? (
          <p className="text-sm text-foreground-muted">
            Loading your questions…
          </p>
        ) : null}
        {rows.length > 0 ? (
          <ul className="m-0 flex min-h-0 list-none flex-col gap-2 p-0">
            {sortForDisplay(rows).map((row) => (
              <OpenItemRowView key={row.key} row={row} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-foreground-muted">Nothing to show yet.</p>
        )}
      </ContentPanelBody>
    </ContentPanel>
  );
}
