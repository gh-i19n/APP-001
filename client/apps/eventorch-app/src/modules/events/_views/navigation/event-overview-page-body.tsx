'use client'

import { MainButton } from '@eventorch/ui/lib/button/index'
import { Separator } from '@eventorch/ui/components/separator'
import type { EventStatus } from '../../types/orchestration'
import { EventActionGuard } from '../../components/event-permission-guard'
import type {
  EventorchData,
  PlanningReadinessCheck,
} from '../dashboards/shared/design-types'

interface EventOverviewPageBodyProps {
  readonly eventId?: string
  readonly data: EventorchData
  readonly eventStatus: EventStatus | null
  readonly blockingReadinessCheck: PlanningReadinessCheck | undefined
  readonly showInviteQueueItem: boolean
  readonly onEditEvent: () => void
  readonly onInviteTeam: () => void
}

const lifecycleStage: Record<EventStatus, string> = {
  PLANNING: 'Concept',
  COORDINATION: 'Coordination',
  EXECUTION: 'Culmination',
  COMPLETED: 'Closeout',
  CANCELLED: 'Stopped',
}

const handoverLabel: Record<
  EventorchData['coordinationHandover']['outcome'],
  string
> = {
  NOT_READY: 'Not ready for Coordination',
  READY_WITH_GAPS: 'Ready with known gaps',
  READY_FOR_COORDINATION: 'Ready for Coordination',
}

/**
 * Presents an event as a working commercial record: identity first, one clear
 * planning action, then the facts and ownership a team needs to orient itself.
 * Typography, spacing, and rules carry the hierarchy so the page does not
 * depend on decorative pills, numbered dots, or a grid of generic cards.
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
  const currentStage = eventStatus ? lifecycleStage[eventStatus] : 'Concept'
  const currentWorkspaceHref = eventId
    ? eventStatus === 'COORDINATION'
      ? `/events/${eventId}/coordination/master-plan`
      : `/events/${eventId}/concept`
    : '/events'
  const primaryAction = blockingReadinessCheck
    ? {
        title: blockingReadinessCheck.label,
        description: blockingReadinessCheck.detail,
        label: 'Resolve this next',
        href: blockingReadinessCheck.route ?? currentWorkspaceHref,
      }
    : {
        title: `Continue in ${currentStage}`,
        description:
          'Return to the current workflow and pick up the next planning decision.',
        label: `Open ${currentStage}`,
        href: currentWorkspaceHref,
      }

  const eventFacts: {
    label: string
    value: string
    missing: boolean
  }[] = [
    {
      label: 'Event date',
      value: event.dates ?? 'Not confirmed',
      missing: !event.dates,
    },
    {
      label: 'Venue',
      value: event.venue ?? 'Not confirmed',
      missing: !event.venue,
    },
    {
      label: 'Audience',
      value:
        event.attendees === null
          ? 'Not confirmed'
          : `${event.attendees.toLocaleString()} on-site`,
      missing: event.attendees === null,
    },
    {
      label: 'Planning budget',
      value: event.budgetLabel ?? 'Not confirmed',
      missing: !event.budgetLabel,
    },
  ]

  const ownershipFacts: { label: string; value: string; missing: boolean }[] = [
    {
      label: 'Client',
      value: event.corporateClient ?? 'Not captured',
      missing: !event.corporateClient,
    },
    {
      label: 'Lead planner',
      value: event.leadPlannerName ?? 'Not assigned',
      missing: !event.leadPlannerName,
    },
    {
      label: 'Created by',
      value: event.createdByName ?? 'Not captured',
      missing: !event.createdByName,
    },
  ]

  return (
    <div className='mx-auto max-w-7xl px-6 py-10 lg:px-10 lg:py-12'>
      <header className='grid gap-8 pb-10 lg:grid-cols-3 lg:items-end'>
        <div className='lg:col-span-2'>
          <p className='flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold uppercase tracking-widest text-ink-4'>
            <span>{event.classification}</span>
            <span
              aria-hidden='true'
              className='h-3 border-l border-border'
            />
            <span>{currentStage}</span>
          </p>
          <h1 className='mt-4 max-w-4xl font-serif text-4xl font-normal tracking-tight text-ink lg:text-5xl'>
            {event.name}
          </h1>
          <p
            className={
              event.description
                ? 'mt-5 max-w-3xl text-base leading-relaxed text-ink-3'
                : 'mt-5 max-w-3xl text-base leading-relaxed text-ink-5'
            }
          >
            {event.description ??
              'Add a concise event description so the planning team shares the same purpose and context.'}
          </p>
        </div>

        <div className='flex lg:justify-end'>
          <EventActionGuard
            action='EDIT_CONCEPT'
            eventId={eventId}
            fallback={null}
          >
            <MainButton
              onClick={onEditEvent}
              type='button'
              variant='outline'
            >
              Edit event details
            </MainButton>
          </EventActionGuard>
        </div>
      </header>

      <Separator />

      <section
        aria-labelledby='overview-next-action'
        className='grid gap-10 py-10 lg:grid-cols-3'
      >
        <div className='lg:col-span-2'>
          <p className='text-xs font-semibold uppercase tracking-widest text-accent'>
            Next planning decision
          </p>
          <h2
            className='mt-3 max-w-3xl font-serif text-3xl font-normal text-ink'
            id='overview-next-action'
          >
            {primaryAction.title}
          </h2>
          <p className='mt-3 max-w-2xl text-sm leading-relaxed text-ink-4'>
            {primaryAction.description}
          </p>
          <div className='mt-6'>
            <MainButton href={primaryAction.href} size='sm' variant='primary'>
              {primaryAction.label}
            </MainButton>
          </div>

          {showInviteQueueItem ? (
            <div className='mt-8 flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between'>
              <div>
                <h3 className='text-sm font-semibold text-ink'>
                  Bring the planning team into the event
                </h3>
                <p className='mt-1 text-sm text-ink-4'>
                  Nobody else has access yet, so ownership cannot be shared.
                </p>
              </div>
              <MainButton
                onClick={onInviteTeam}
                size='sm'
                type='button'
                variant='outline'
              >
                Invite team
              </MainButton>
            </div>
          ) : null}
        </div>

        <aside className='border-t border-border pt-8 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0'>
          <p className='text-xs font-semibold uppercase tracking-widest text-ink-4'>
            Concept handover
          </p>
          <p className='mt-4 font-serif text-4xl font-normal text-ink'>
            {data.coordinationHandover.coveragePercent}%
          </p>
          <p className='mt-1 text-sm font-medium text-ink'>
            {handoverLabel[data.coordinationHandover.outcome]}
          </p>
          <p className='mt-4 text-sm leading-relaxed text-ink-4'>
            {data.coordinationHandover.blockerCount === 0
              ? 'No blocking readiness checks remain.'
              : `${data.coordinationHandover.blockerCount} readiness ${
                  data.coordinationHandover.blockerCount === 1
                    ? 'blocker remains'
                    : 'blockers remain'
                } before Coordination.`}
          </p>
          {data.coordinationHandover.warningCount > 0 ? (
            <p className='mt-2 text-sm leading-relaxed text-ink-4'>
              {data.coordinationHandover.warningCount}{' '}
              {data.coordinationHandover.warningCount === 1
                ? 'known gap'
                : 'known gaps'}{' '}
              should be reviewed at handover.
            </p>
          ) : null}
        </aside>
      </section>

      <Separator />

      <section
        aria-labelledby='overview-event-record'
        className='grid gap-10 py-10 lg:grid-cols-3'
      >
        <div className='lg:col-span-2'>
          <p className='text-xs font-semibold uppercase tracking-widest text-ink-4'>
            Planning record
          </p>
          <h2
            className='mt-3 font-serif text-2xl font-normal text-ink'
            id='overview-event-record'
          >
            The facts the plan is built on
          </h2>

          <dl className='mt-7 grid sm:grid-cols-2'>
            {eventFacts.map((fact) => (
              <div
                className='border-t border-border py-5 sm:even:pl-8 sm:odd:pr-8'
                key={fact.label}
              >
                <dt className='text-xs font-semibold uppercase tracking-wide text-ink-4'>
                  {fact.label}
                </dt>
                <dd
                  className={
                    fact.missing
                      ? 'mt-2 text-base text-warning'
                      : 'mt-2 text-base font-medium text-ink'
                  }
                >
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <aside className='border-t border-border pt-8 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0'>
          <p className='text-xs font-semibold uppercase tracking-widest text-ink-4'>
            Accountability
          </p>
          <dl className='mt-7'>
            {ownershipFacts.map((fact) => (
              <div className='border-t border-border py-4' key={fact.label}>
                <dt className='text-xs font-semibold uppercase tracking-wide text-ink-4'>
                  {fact.label}
                </dt>
                <dd
                  className={
                    fact.missing
                      ? 'mt-1.5 text-sm text-warning'
                      : 'mt-1.5 text-sm font-medium text-ink'
                  }
                >
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        </aside>
      </section>
    </div>
  )
}
