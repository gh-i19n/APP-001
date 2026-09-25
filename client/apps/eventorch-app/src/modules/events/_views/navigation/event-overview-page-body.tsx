'use client'

import { MainButton } from '@eventorch/ui/lib/button/index'
import { NumericText } from '@eventorch/ui/components/numeric-text'
import { PageHeader } from '@eventorch/ui/components/page-header'
import { FactPanel } from '@eventorch/ui/components/fact-panel'
import { BreadcrumbTrail } from '@eventorch/ui/components/breadcrumbs'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import type { AnyIconName } from '@eventorch/ui/lib/icons/types'
import { cn } from '@eventorch/ui/lib/utils'
import { EventActionGuard } from '../../components/event-permission-guard'
import { stageEntryHref, type EventStageSlug } from '../../lib/event-navigation'
import type {
  EventorchData,
  PlanningReadinessCheck,
} from '../dashboards/shared/design-types'
import { StakeholderOverview } from './stakeholder-overview'
import { overviewNextStepCopy } from './event-overview-copy'
import Link from 'next/link'

interface EventOverviewPageBodyProps {
  readonly eventId?: string
  readonly data: EventorchData
  readonly currentStage: EventStageSlug
  readonly conceptHandover: {
    readonly completedCount: number
    readonly blockerCount: number
    readonly checkCount: number
    readonly complete: boolean
  }
  readonly blockingReadinessCheck: PlanningReadinessCheck | undefined
  readonly readinessState: 'loading' | 'error' | 'ready'
  readonly conceptReadinessState: 'loading' | 'error' | 'ready'
  readonly teamState: 'loading' | 'error' | 'ready'
  readonly teamCount: number | null
  readonly onRetryReadiness: () => void
  readonly onRetryTeam: () => void
  readonly showInviteQueueItem: boolean
  readonly onEditEvent: () => void
  readonly onEditLeadPlanner: () => void
  readonly onInviteTeam: () => void
}

/**
 * Presents the event as a compact operational briefing: identity first, one
 * next decision, handover confidence, essential facts, and accountable people.
 * Each surfaced panel has a distinct event-planning purpose, so the page gains
 * modern depth without becoming a grid of interchangeable dashboard widgets.
 */
export function EventOverviewPageBody({
  eventId,
  data,
  currentStage,
  conceptHandover,
  blockingReadinessCheck,
  readinessState,
  conceptReadinessState,
  teamState,
  teamCount,
  onRetryReadiness,
  onRetryTeam,
  showInviteQueueItem,
  onEditEvent,
  onEditLeadPlanner,
  onInviteTeam,
}: EventOverviewPageBodyProps) {
  const event = data.event
  const currentStageLabel =
    currentStage.charAt(0).toUpperCase() + currentStage.slice(1)
  const currentWorkspaceHref = eventId
    ? (stageEntryHref(currentStage, eventId) ?? `/events/${eventId}/overview`)
    : '/events'
  const nextStepCopy = blockingReadinessCheck
    ? overviewNextStepCopy(blockingReadinessCheck)
    : null
  const conceptProgressAvailable =
    conceptReadinessState === 'ready' && conceptHandover.checkCount > 0
  const conceptApproved =
    conceptProgressAvailable &&
    conceptHandover.complete &&
    conceptHandover.blockerCount === 0
  const primaryAction =
    readinessState === 'error'
      ? {
          title: 'We couldn’t load your next step',
          description: 'Try again to see what needs attention.',
          label: 'Try again',
          href: undefined,
        }
      : readinessState === 'loading'
        ? {
            title: 'Finding your next step',
            description: 'We’re checking what’s left for this event.',
            label: 'Checking…',
            href: undefined,
          }
        : blockingReadinessCheck && nextStepCopy
          ? {
              title: nextStepCopy.title,
              description: nextStepCopy.description,
              label: nextStepCopy.action,
              href: blockingReadinessCheck.route ?? currentWorkspaceHref,
            }
          : {
              title: 'Continue with this event',
              description: 'Pick up where you left off in your event plan.',
              label: `Open ${currentStageLabel}`,
              href: currentWorkspaceHref,
            }

  const eventFacts: {
    label: string
    value: string
    missing: boolean
    icon: AnyIconName
    truncate?: boolean
  }[] = [
    {
      label: 'Event date',
      value: event.dates ?? 'Not added',
      missing: !event.dates,
      icon: 'Calendar',
    },
    {
      label: 'Venue',
      value: event.venue ?? 'Not added',
      missing: !event.venue,
      icon: 'Location',
      truncate: true,
    },
    {
      label: 'Expected attendees',
      value:
        event.attendees === null
          ? 'Not added'
          : event.attendees.toLocaleString(),
      missing: event.attendees === null,
      icon: 'People',
    },
    {
      label: 'Budget estimate',
      value: event.budgetLabel ?? 'Not added',
      missing: !event.budgetLabel,
      icon: 'Wallet',
    },
  ]

  return (
    <section
      className={cn(
        'mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10',
      )}
    >
      <BreadcrumbTrail
        ariaLabel='Event overview'
        className={cn('mb-6 min-w-0 overflow-hidden')}
        items={[{ label: 'Events', href: '/events' }, { label: event.name }]}
      />
      <PageHeader
        display
        className='items-start!'
        title={event.name}
        description={
          event.description ??
          'No description added yet.'
        }
        actions={
          <EventActionGuard
            action='EDIT_CONCEPT'
            eventId={eventId}
            fallback={null}
          >
            <MainButton
              icon={<Icon name='Edit' size={14} />}
              isLeftIconVisible
              onClick={onEditEvent}
              size='sm'
              type='button'
              variant='ghost'
            >
              Edit event
            </MainButton>
          </EventActionGuard>
        }
      />

      <section className={cn('mt-6 space-y-4')}>
        <FactPanel
          columns={4}
          title='Event details'
          eyebrow=''
          facts={eventFacts}
          titleId='overview-event-record'
          variant='tiles'
        />
        <section
          aria-labelledby='overview-next-action'
          className={cn('my-8 grid overflow-hidden lg:grid-cols-5 gap-4')}
        >
          <div
            className={cn(
              'p-6 sm:p-8 lg:col-span-3 rounded-xl bg-surface border border-border',
            )}
          >
            <p className={cn('text-xs font-medium text-primary')}>
              Next step
            </p>
            <h2
              className={cn(
                'mt-3 max-w-3xl text-2xl font-medium tracking-tight text-foreground',
              )}
              id='overview-next-action'
            >
              {primaryAction.title}
            </h2>
            <p
              className={cn(
                'mt-2 max-w-2xl text-sm leading-relaxed text-foreground-muted font-light',
              )}
            >
              {primaryAction.description}
            </p>
            <div className={cn('mt-6')}>
              {readinessState === 'error' ? (
                <MainButton onClick={onRetryReadiness} size='sm' type='button' variant='primary'>
                  {primaryAction.label}
                </MainButton>
              ) : primaryAction.href ? (
                <MainButton href={primaryAction.href} size='sm' variant='primary'>
                  {primaryAction.label}
                  <Icon name='ArrowRight' size={14} />
                </MainButton>
              ) : (
                <MainButton disabled size='sm' type='button' variant='primary'>
                  {primaryAction.label}
                </MainButton>
              )}
            </div>

            {showInviteQueueItem && teamCount === 0 ? (
              <EventActionGuard action='MANAGE_TEAM' eventId={eventId} fallback={null}>
                <div
                  className={cn(
                    'mt-6 flex flex-col gap-4 rounded-xl bg-surface-subtle p-4 sm:flex-row sm:items-center sm:justify-between',
                  )}
                >
                  <div>
                    <h3 className={cn('text-sm font-semibold text-foreground')}>
                      Invite someone to plan with you
                    </h3>
                    <p className={cn('mt-1 text-sm text-foreground-muted')}>
                      No teammates have joined this event yet. You can invite someone now or continue on your own.
                    </p>
                  </div>
                  <MainButton onClick={onInviteTeam} size='sm' type='button' variant='ghost'>
                    Invite a teammate
                  </MainButton>
                </div>
              </EventActionGuard>
            ) : null}
            {teamState === 'error' ? (
              <div className='mt-4 flex flex-wrap items-center gap-2 text-sm text-warning' role='status'>
                <Icon name='Warning2' size={14} />
                <span>We couldn’t check who’s working on this event.</span>
                <MainButton onClick={onRetryTeam} size='sm' type='button' variant='ghost'>Try again</MainButton>
              </div>
            ) : null}
          </div>
          <aside
            className={cn(
              'bg-primary-subtle lg:col-span-2 p-6 sm:p-8 rounded-xl border border-border',
            )}
          >
            <div className={cn('flex items-center gap-2 text-primary')}>
              <Icon name={conceptApproved ? 'TickCircle' : 'InfoCircle'} size={16} />
              <p className={cn('text-xs font-semibold')}>Planning progress</p>
            </div>

            <p
              className={cn(
                'mt-5 text-4xl font-semibold tracking-tight text-foreground',
              )}
            >
              <NumericText>{conceptProgressAvailable ? `${conceptHandover.completedCount} of ${conceptHandover.checkCount}` : '—'}</NumericText>
            </p>
            <p className={cn('mt-1 text-sm font-semibold text-foreground')}>
              {conceptReadinessState === 'loading'
                ? 'Checking progress'
                : conceptReadinessState === 'error'
                  ? 'We couldn’t load progress'
                  : conceptHandover.checkCount === 0
                    ? 'Planning progress is unavailable'
                    : conceptApproved
                      ? 'Plan approved'
                      : 'Planning items complete'}
            </p>
            <p className='mt-2 text-sm leading-relaxed text-foreground-muted'>
              {conceptReadinessState === 'loading'
                ? 'We’re checking the latest plan.'
                : conceptReadinessState === 'error'
                  ? 'Open the plan review to try again.'
                  : conceptHandover.checkCount === 0
                    ? 'Open the plan to check what comes next.'
                    : conceptApproved
                      ? 'The team can now organize the work for this event.'
                      : conceptHandover.blockerCount > 0
                        ? `${conceptHandover.blockerCount} ${conceptHandover.blockerCount === 1 ? 'item needs' : 'items need'} attention before the plan can be approved.`
                        : 'The remaining items are ready for review.'}
            </p>
            <Link
              href='concept/approval'
              className={cn(
                'mt-4 inline-block text-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:underline',
              )}
            >
              {conceptApproved ? 'View approved plan' : 'Review plan'}
            </Link>
          </aside>
        </section>
        <StakeholderOverview
          client={event.corporateClient}
          createdBy={event.createdByName}
          eventId={eventId}
          leadPlanner={event.leadPlannerName}
          onEditLeadPlanner={onEditLeadPlanner}
        />
      </section>
    </section>
  )
}
