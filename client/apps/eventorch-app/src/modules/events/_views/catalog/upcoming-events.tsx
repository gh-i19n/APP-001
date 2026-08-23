'use client'

import { EmptyState } from '@eventorch/ui/components/empty-state'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@eventorch/ui/components/card'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import Link from 'next/link'
import { getEventLifecyclePath } from '../../lib/event-routing'
import {
  eventTypeOptions,
  type EventApiListItem,
} from '../../types/orchestration'

interface UpcomingEventsProps {
  readonly items: readonly EventApiListItem[]
}

const MS_PER_DAY = 1000 * 60 * 60 * 24

/** Calculates whole calendar days so the countdown does not drift with the current time of day. */
function daysUntil(startDate: string): number {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const start = new Date(`${startDate}T00:00:00`)
  return Math.round((start.getTime() - today.getTime()) / MS_PER_DAY)
}

/** Shows the nearest dated events as a quiet timeline instead of duplicating full event cards. */
export function UpcomingEvents({ items }: UpcomingEventsProps) {
  const upcoming = items
    .filter(
      (item) =>
        item.startDate &&
        item.status !== 'COMPLETED' &&
        item.status !== 'CANCELLED' &&
        daysUntil(item.startDate) >= 0,
    )
    .sort(
      (left, right) => daysUntil(left.startDate!) - daysUntil(right.startDate!),
    )
    .slice(0, 3)

  if (upcoming.length === 0) {
    return (
      <EmptyState
        className='bg-surface p-6 border border-border'
        icon={<Icon name='Calendar' />}
        title='No upcoming dates'
        description='Dated active events will appear here.'
      />
    )
  }

  return (
    <Card className='h-full'>
      <CardHeader className='gap-2 px-5 pb-0'>
        <div className='flex items-center gap-2'>
          <div className='grid size-8 place-items-center rounded-md bg-primary/10 text-primary'>
            <Icon strokeWidth={1} name='Calendar' size={16} />
          </div>
          <CardTitle className='text-base'>Upcoming Events</CardTitle>
        </div>
      </CardHeader>
      <CardContent className='px-0 pt-4'>
        <ul className='m-0 list-none divide-y divide-border-subtle'>
          {upcoming.map((item) => {
            const days = daysUntil(item.startDate!)
            const typeLabel =
              eventTypeOptions.find((option) => option.value === item.eventType)
                ?.label ?? 'Event'
            const name =
              item.name && item.name !== 'Drafting event…'
                ? item.name
                : 'Untitled event'
            const start = new Date(`${item.startDate}T00:00:00`)

            return (
              <li key={item.id}>
                <Link
                  className='flex items-center gap-3 px-5 py-3 text-left no-underline transition-colors hover:bg-surface-subtle'
                  href={getEventLifecyclePath(
                    item.id,
                    item.status ?? 'PLANNING',
                    item.slug,
                  )}
                >
                  <div className='w-14 shrink-0 text-center'>
                    <span className='block text-xl font-semibold text-foreground'>
                      {start.getDate()}
                    </span>
                    <span className='block text-[10px] font-medium uppercase tracking-[0.08em] text-foreground-muted'>
                      {start.toLocaleDateString(undefined, { month: 'short' })}
                    </span>
                  </div>
                  <div className='min-w-0 flex-1'>
                    <div className='truncate text-sm font-medium text-primary'>
                      {name}
                    </div>
                    <div className='mt-1 text-xs text-foreground-muted'>
                      {typeLabel} ·{' '}
                      <span>
                        {days === 0
                          ? 'Today'
                          : `${days} day${days === 1 ? '' : 's'} away`}
                      </span>
                    </div>
                  </div>
                  <Icon
                    className='shrink-0 text-foreground-muted'
                    name='ArrowRight2'
                    size={14}
                  />
                </Link>
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}
