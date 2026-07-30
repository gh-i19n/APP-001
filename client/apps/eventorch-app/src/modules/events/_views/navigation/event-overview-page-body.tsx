'use client'

import { Button } from '@eventorch/ui/components/button'
import Link from 'next/link'
import type { EventStatus } from '../../types/orchestration'
import type {
  EventorchData,
  PlanningReadinessCheck,
} from '../dashboards/shared/design-types'
import { EventActionGuard } from '../../components/event-permission-guard'

interface EventOverviewPageBodyProps {
  readonly eventId?: string
  readonly data: EventorchData
  readonly eventStatus: EventStatus | null
  readonly blockingReadinessCheck: PlanningReadinessCheck | undefined
  readonly showInviteQueueItem: boolean
  readonly onEditEvent: () => void
  readonly onInviteTeam: () => void
}

const statusLabel: Record<EventStatus, string> = {
  PLANNING: 'Planning',
  COORDINATION: 'Coordination',
  EXECUTION: 'Execution',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

/**
 * Content region for the single-event Overview page — mirrors the Eventorch
 * design project's templates/overview.html 1:1 (id-strip, fact-strip, single
 * ranked attention queue, two-col mini cards). The mockup's stepper-row is
 * intentionally not duplicated here — DesignShell's header already renders
 * the lifecycle stepper for every event page.
 */
export function EventOverviewPageBody({
  eventId,
  data,
  eventStatus,
  blockingReadinessCheck,
  showInviteQueueItem,
  onEditEvent,
  onInviteTeam,
}: EventOverviewPageBodyProps) {
  const event = data.event

  const facts: { label: string; value: string; unset: boolean }[] = [
    {
      label: 'Event date',
      value: event.dates ?? 'Not confirmed',
      unset: !event.dates,
    },
    {
      label: 'Venue',
      value: event.venue ?? 'Not confirmed',
      unset: !event.venue,
    },
    {
      label: 'Audience',
      value:
        event.attendees === null
          ? 'Not confirmed'
          : `${event.attendees.toLocaleString()} on-site`,
      unset: event.attendees === null,
    },
    {
      label: 'Budget',
      value: event.budgetLabel ?? 'Not confirmed',
      unset: !event.budgetLabel,
    },
    {
      label: 'Lead planner',
      value: event.leadPlannerName ?? 'Not assigned',
      unset: !event.leadPlannerName,
    },
  ]

  const queueItems: {
    key: string
    title: string
    description: string
    actionLabel: string
    actionHref?: string
    onAction?: () => void
    variant: 'primary' | 'secondary'
  }[] = []

  if (blockingReadinessCheck) {
    queueItems.push({
      key: 'readiness',
      title: blockingReadinessCheck.label,
      description: blockingReadinessCheck.detail,
      actionLabel: 'Review',
      actionHref: blockingReadinessCheck.route ?? undefined,
      variant: 'primary',
    })
  }

  if (showInviteQueueItem) {
    queueItems.push({
      key: 'invite',
      title: 'Invite your team',
      description: 'Nobody else has access to this event yet.',
      actionLabel: 'Invite',
      onAction: onInviteTeam,
      variant: queueItems.length === 0 ? 'primary' : 'secondary',
    })
  }

  return (
    <div className='mx-auto max-w-7xl px-8 py-10'>
      {/* id-strip */}
      <div className='mb-6 flex flex-wrap items-start justify-between gap-6'>
        <div>
          <div className='mb-1.5 flex items-center gap-2.5'>
            <span className='text-xs font-medium uppercase tracking-widest text-ink-4'>
              {event.classification}
            </span>
            <span className='inline-flex items-center gap-1.5 rounded-full bg-info-tint px-2.5 py-0.75 text-xs font-medium text-info'>
              ● {eventStatus ? statusLabel[eventStatus] : 'Planning'}
            </span>
          </div>
          <h1 className='font-serif text-4xl font-normal tracking-tight text-ink'>
            {event.name}
          </h1>
          <div className='mt-1 text-sm text-muted-foreground'>
            {[
              event.attendees !== null
                ? `${event.attendees.toLocaleString()} guests`
                : null,
              event.venue ?? 'Venue not yet confirmed',
              event.dates ?? 'Dates not yet confirmed',
            ]
              .filter(Boolean)
              .join(' · ')}
          </div>
        </div>
        <EventActionGuard eventId={eventId} action='EDIT_CONCEPT' fallback={null}>
          <Button onClick={onEditEvent} type='button' variant='outline'>
            Edit event details
          </Button>
        </EventActionGuard>
      </div>

      {/* fact-strip */}
      <div className='mb-7 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3 lg:grid-cols-5'>
        {facts.map((fact) => (
          <div className='bg-card p-4' key={fact.label}>
            <div className='mb-1 text-xs uppercase tracking-wide text-muted-foreground'>
              {fact.label}
            </div>
            <div
              className={
                fact.unset
                  ? 'text-sm font-normal text-warn'
                  : 'text-lg font-medium text-foreground'
              }
            >
              {fact.value}
            </div>
          </div>
        ))}
      </div>

      {/* queue */}
      {queueItems.length > 0 ? (
        <div className='mb-7 overflow-hidden rounded-lg border border-border'>
          <div className='border-b border-border bg-muted px-4.5 py-3.5 text-sm font-medium'>
            Next reasonable step to consider
          </div>
          {queueItems.map((item, index) => (
            <div
              className={`flex items-center justify-between gap-4 px-4.5 py-4 ${index > 0 ? 'border-t border-border' : ''}`}
              key={item.key}
            >
              <div>
                <div className='text-sm font-medium'>{item.title}</div>
                <div className='mt-0.5 text-xs text-muted-foreground'>
                  {item.description}
                </div>
              </div>
              <div className='flex shrink-0 items-center gap-3'>
                <span className='grid size-6 shrink-0 place-items-center rounded-full bg-warn-tint text-xs font-semibold text-warn'>
                  {index + 1}
                </span>
                {item.actionHref ? (
                  <Button
                    asChild
                    size='sm'
                    variant={item.variant === 'primary' ? 'primary' : 'outline'}
                  >
                    <Link href={item.actionHref}>{item.actionLabel}</Link>
                  </Button>
                ) : (
                  <Button
                    onClick={item.onAction}
                    size='sm'
                    type='button'
                    variant={item.variant === 'primary' ? 'primary' : 'outline'}
                  >
                    {item.actionLabel}
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* two-col */}
      <div className='grid grid-cols-1 gap-5 sm:grid-cols-2'>
        <div className='rounded-lg border border-border p-5'>
          <div className='mb-2 text-xs uppercase tracking-wide text-muted-foreground'>
            Client
          </div>
          {event.corporateClient ? (
            <div className='text-sm'>{event.corporateClient}</div>
          ) : (
            <div className='text-sm italic text-ink-5'>Not captured yet</div>
          )}
        </div>
        <div className='rounded-lg border border-border p-5'>
          <div className='mb-2 text-xs uppercase tracking-wide text-muted-foreground'>
            Created by
          </div>
          <div className='text-sm'>{event.createdByName ?? 'Not captured'}</div>
        </div>
      </div>
    </div>
  )
}
