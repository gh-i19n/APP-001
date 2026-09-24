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

  const isLoading = myWork.isLoading || myIssues.isLoading
  const isError = myWork.isError || myIssues.isError

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className='text-base'>Your open work</CardTitle>
        </CardHeader>
        <CardContent className='space-y-3'>
          <Skeleton className='h-4 w-2/3' />
          <Skeleton className='h-4 w-full' />
          <Skeleton className='h-4 w-4/5' />
        </CardContent>
      </Card>
    )
  }

  if (isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className='text-base'>Your open work</CardTitle>
        </CardHeader>
        <CardContent>
          <InlineNotice icon={<Icon name='Warning2' size={16} />} title='Your open work could not be loaded' tone='risk'>
            <MainButton
              className='mt-2'
              onClick={() => void Promise.all([myWork.refetch(), myIssues.refetch()])}
              size='sm'
              variant='outline'
            >
              Try again
            </MainButton>
          </InlineNotice>
        </CardContent>
      </Card>
    )
  }

  const rows = [
    ...(myWork.data ?? []).map(taskToRow),
    ...(myIssues.data ?? []).map(issueToRow),
  ]

  if (rows.length === 0) {
    return (
      <EmptyState
        className='min-h-48 bg-surface p-6 border border-border'
        icon={<Icon size={16} className='text-success' name='TickCircle' />}
        title='Your queue is clear'
        description='No open work is assigned to you across the portfolio.'
      />
    )
  }

  return (
    <Card>
      <CardHeader className='pb-0'>
        <CardTitle className='text-base'>Your open work</CardTitle>
      </CardHeader>
      <CardContent className='px-0 pt-4'>
        <ul className='m-0 max-h-96 list-none space-y-2 overflow-y-auto p-0'>
          {sortForDisplay(rows).map((row) => (
            <OpenItemRowView key={row.key} row={row} />
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
