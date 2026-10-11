'use client'

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@eventorch/ui/components/card'
import { EmptyState } from '@eventorch/ui/components/empty-state'
import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import { Skeleton } from '@eventorch/ui/components/skeleton'
import { MainButton } from '@eventorch/ui/lib/button'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { cn } from '@eventorch/ui/lib/utils'
import Link from 'next/link'
import {
  useMyIssuesAcrossOrg,
  useMyWorkAcrossOrg,
} from '../../hooks/use-collaboration'
import type {
  OrgPlanningIssueDto,
  OrgTaskDto,
} from '../../types/collaboration'

interface OpenItemRow {
  readonly key: string
  readonly title: string
  readonly eventName: string
  readonly href: string
  readonly dueDate: string | null
  readonly overdue: boolean
}

/** Normalises draft placeholder names for planner-facing rows. */
function eventDisplayName(name: string | null): string {
  return name && name !== 'Drafting event…' ? name : 'Untitled event'
}

/** Returns whether an unfinished task has passed its due date. */
function isTaskOverdue(item: OrgTaskDto): boolean {
  if (!item.dueDate || item.status === 'DONE') return false
  return new Date(item.dueDate) < new Date(new Date().toDateString())
}

/** Returns whether an unresolved planning issue has passed its due date. */
function isIssueOverdue(issue: OrgPlanningIssueDto): boolean {
  if (
    !issue.dueDate ||
    issue.status === 'RESOLVED' ||
    issue.status === 'DISMISSED'
  ) {
    return false
  }
  return new Date(issue.dueDate) < new Date(new Date().toDateString())
}

/** Adapts cross-event work into the shared compact row model. */
function taskToRow(item: OrgTaskDto): OpenItemRow {
  return {
    key: `work-${item.id}`,
    title: item.title,
    eventName: eventDisplayName(item.eventName),
    href: `/events/${item.eventSlug ?? item.eventId}/my-work`,
    dueDate: item.dueDate,
    overdue: isTaskOverdue(item),
  }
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
  }
}

/** Renders a single assigned item with event and due-date context. */
function OpenItemRowView({ row }: { readonly row: OpenItemRow }) {
  return (
    <li>
      <Link
        className={cn(
          'group flex items-center gap-3 rounded-md border border-transparent bg-surface-subtle px-3 py-3 transition-colors hover:border-border',
          row.overdue && 'bg-danger-subtle',
        )}
        href={row.href}
      >
        <span
          aria-hidden
          className={cn(
            'size-2 shrink-0 rounded-full',
            row.overdue ? 'bg-danger' : 'bg-border',
          )}
        />
        <span className='min-w-0 flex-1'>
          <span className='block text-sm font-medium text-foreground'>
            {row.title}
          </span>
          <span className='mt-1 block truncate text-xs text-foreground-muted'>
            {row.eventName}
            {row.overdue
              ? ' · Overdue'
              : row.dueDate
                ? ` · Due ${row.dueDate}`
                : ''}
          </span>
        </span>
        <Icon
          className='shrink-0 text-foreground-muted'
          name='ArrowRight2'
          size={14}
        />
      </Link>
    </li>
  )
}

/** Overdue rows lead regardless of source; each source's own arrival order is otherwise preserved. */
function sortForDisplay(rows: readonly OpenItemRow[]): readonly OpenItemRow[] {
  const overdue = rows.filter((row) => row.overdue)
  const rest = rows.filter((row) => !row.overdue)
  return [...overdue, ...rest]
}

/** Combines the planner's tasks and questions into one cross-event work queue. */
export function OpenItemsWidget() {
  const myWork = useMyWorkAcrossOrg()
  const myIssues = useMyIssuesAcrossOrg()

  if (myWork.isLoading && myIssues.isLoading) {
    return (
      <Card className='h-full min-h-0 overflow-hidden'>
        <CardHeader>
          <CardTitle className='text-base'>Your open work</CardTitle>
        </CardHeader>
        <CardContent className='flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto'>
          <Skeleton className='h-4 w-2/3' />
          <Skeleton className='h-4 w-full' />
          <Skeleton className='h-4 w-4/5' />
        </CardContent>
      </Card>
    )
  }

  const rows = [
    ...(myWork.data ?? []).map(taskToRow),
    ...(myIssues.data ?? []).map(issueToRow),
  ]
  const hasMissingSource = myWork.isLoading || myWork.isError ||
    myIssues.isLoading || myIssues.isError

  if (rows.length === 0 && !hasMissingSource) {
    return (
      <EmptyState
        className='h-full min-h-0 border-solid bg-surface p-6 md:p-6'
        icon={<Icon size={16} className='text-success' name='TickCircle' />}
        title="You're all caught up"
        description='Nothing is assigned to you right now.'
      />
    )
  }

  return (
    <Card className='h-full min-h-0 overflow-hidden'>
      <CardHeader className='pb-0'>
        <CardTitle className='text-base'>Your work</CardTitle>
      </CardHeader>
      <CardContent
        aria-label='Your open work list'
        className='flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pt-4'
        role='region'
        tabIndex={0}
      >
        {myWork.isError ? (
          <InlineNotice icon={<Icon name='Warning2' size={16} />} title={myWork.data ? 'Your tasks could not be refreshed' : 'Your tasks could not be loaded'} tone='danger'>
            <MainButton className='mt-2' onClick={() => void myWork.refetch()} size='sm' variant='outline'>Try again</MainButton>
          </InlineNotice>
        ) : myWork.isLoading ? (
          <p className='text-sm text-foreground-muted'>Loading your tasks…</p>
        ) : null}
        {myIssues.isError ? (
          <InlineNotice icon={<Icon name='Warning2' size={16} />} title={myIssues.data ? 'Your questions could not be refreshed' : 'Your questions could not be loaded'} tone='danger'>
            <MainButton className='mt-2' onClick={() => void myIssues.refetch()} size='sm' variant='outline'>Try again</MainButton>
          </InlineNotice>
        ) : myIssues.isLoading ? (
          <p className='text-sm text-foreground-muted'>Loading your questions…</p>
        ) : null}
        {rows.length > 0 ? (
          <ul className='m-0 flex min-h-0 list-none flex-col gap-2 p-0'>
            {sortForDisplay(rows).map((row) => (
              <OpenItemRowView key={row.key} row={row} />
            ))}
          </ul>
        ) : (
          <p className='text-sm text-foreground-muted'>Nothing to show yet.</p>
        )}
      </CardContent>
    </Card>
  )
}
