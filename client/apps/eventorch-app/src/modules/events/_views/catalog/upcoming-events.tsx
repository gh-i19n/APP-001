'use client'

import { EmptyState } from '@eventorch/ui/components/empty-state'
import { Icon } from '@eventorch/ui/lib/icons/icon'
// import { formatDateRange } from '@eventorch/ui/lib/utils'
import Link from 'next/link'
import { getEventLifecyclePath } from '../../lib/event-routing'
import {
  eventTypeOptions,
  type EventApiListItem,
} from '../../types/orchestration'
import { Card } from '@eventorch/ui/components/card'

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
        className='bg-surface p-6 shadow-sm'
        icon={<Icon name='Calendar' />}
        title='No upcoming dates'
        description='Dated active events will appear here.'
      />
    )
  }

  return (
    <Card className='py-4'>
      <div className='flex items-center gap-2'>
        {/* <div className='eo-i2-tile'> */}
        <Icon strokeWidth={1} name='Calendar' size={18} />
        {/* </div> */}
        <h3 className=' text-base font-semibold'>
          Upcoming Events
        </h3>
      </div>
      <div className='divide-y divide-border-subtle'>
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
            <Link
              className='eo-f2-link no-underline'
              href={getEventLifecyclePath(
                item.id,
                item.status ?? 'PLANNING',
                item.slug,
              )}
              key={item.id}
            >
              <div className='w-14 shrink-0 text-center'>
                <span className='block text-xl font-semibold'>
                  {start.getDate()}
                </span>
                <span className='block text-xs font-medium uppercase'>
                  {start.toLocaleDateString(undefined, { month: 'short' })}
                </span>
              </div>
              <div className='min-w-0 flex-1'>
                <div className='truncate text-sm font-medium text-primary'>
                  {name}
                </div>
                <div className='eo-f2-meta text-xs text-muted/65'>
                  {typeLabel} ·{' '}
                  <span>
                    {days === 0
                      ? 'Today'
                      : `${days} day${days === 1 ? '' : 's'} away`}
                  </span>
                </div>
              </div>
              <Icon
                className='shrink-0 text-primary stroke-3'
                name='ArrowRight2'
                size={14}
              />
            </Link>
          )
        })}
      </div>
    </Card>
  )
}
