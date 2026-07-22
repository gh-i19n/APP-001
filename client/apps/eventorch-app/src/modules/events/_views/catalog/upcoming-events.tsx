'use client'

import { Progress } from '@eventorch/ui/components/progress'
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

function daysUntil(startDate: string): number {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const start = new Date(`${startDate}T00:00:00`)
  return Math.round((start.getTime() - today.getTime()) / MS_PER_DAY)
}

export function UpcomingEvents({ items }: UpcomingEventsProps) {
  const upcoming = items
    .filter(
      (item) =>
        item.startDate &&
        item.status !== 'COMPLETED' &&
        item.status !== 'CANCELLED' &&
        daysUntil(item.startDate) >= 0,
    )
    .sort((a, b) => daysUntil(a.startDate!) - daysUntil(b.startDate!))
    .slice(0, 3)

  if (upcoming.length === 0) {
    return null
  }

  return (
    <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'>
      {upcoming.map((item) => {
        const days = daysUntil(item.startDate!)
        const progress =
          item.totalServices > 0
            ? Math.round((item.completedServices / item.totalServices) * 100)
            : 0
        const typeLabel =
          eventTypeOptions.find((option) => option.value === item.eventType)
            ?.label ?? 'Event'
        const name =
          item.name && item.name !== 'Drafting event…'
            ? item.name
            : 'Untitled event'

        return (
          <Link
            className='rounded-lg border border-rule bg-eo-card p-5 no-underline transition-colors hover:border-ink-6'
            href={getEventLifecyclePath(
              item.id,
              item.status ?? 'PLANNING',
              item.slug,
            )}
            key={item.id}
          >
            <div className='mb-2.5 flex items-center justify-between gap-3'>
              <span
                className={`inline-flex h-5 items-center rounded-full px-2 text-xs font-semibold ${
                  days <= 7
                    ? 'bg-risk-tint text-risk'
                    : 'bg-warn-tint text-warn'
                }`}
              >
                {days === 0
                  ? 'Today'
                  : `${days} day${days === 1 ? '' : 's'} left`}
              </span>
            </div>
            <div className='truncate text-sm font-medium text-ink'>{name}</div>
            <div className='mb-3 text-xs text-ink-4'>{typeLabel}</div>
            <Progress
              className='mb-1 h-1.5'
              indicatorClassName='bg-primary'
              value={progress}
            />
            <div className='text-xs text-ink-4'>
              {item.completedServices} of {item.totalServices} services
              confirmed
            </div>
          </Link>
        )
      })}
    </div>
  )
}
