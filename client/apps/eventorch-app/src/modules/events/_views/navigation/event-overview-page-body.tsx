'use client'

import { MainButton } from '@eventorch/ui/lib/button/index'
import { NumericText } from '@eventorch/ui/components/numeric-text'
import { PageHeader } from '@eventorch/ui/components/page-header'
import { PanelHeader } from '@eventorch/ui/components/panel-header'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import type { AnyIconName } from '@eventorch/ui/lib/icons/types'
import { cn } from '@eventorch/ui/lib/utils'
import { EventActionGuard } from '../../components/event-permission-guard'
import { stageEntryHref, type EventStageSlug } from '../../lib/event-navigation'
import type {
  EventorchData,
  PlanningReadinessCheck,
} from '../dashboards/shared/design-types'
import Link from 'next/dist/client/link';

interface EventOverviewPageBodyProps {
  readonly eventId?: string
  readonly data: EventorchData
  readonly currentStage: EventStageSlug
  readonly conceptHandover: {
    readonly coveragePercent: number
    readonly blockerCount: number
    readonly complete: boolean
  }
  readonly blockingReadinessCheck: PlanningReadinessCheck | undefined
  readonly showInviteQueueItem: boolean
  readonly onEditEvent: () => void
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
  showInviteQueueItem,
  onEditEvent,
  onInviteTeam,
}: EventOverviewPageBodyProps) {
  const event = data.event
  const currentStageLabel =
    currentStage.charAt(0).toUpperCase() + currentStage.slice(1)
  const currentWorkspaceHref = eventId
    ? (stageEntryHref(currentStage, eventId) ?? `/events/${eventId}/overview`)
    : '/events'
  const primaryAction = blockingReadinessCheck
    ? {
        title: blockingReadinessCheck.label,
        description: blockingReadinessCheck.detail,
        label: 'Resolve this next',
        href: blockingReadinessCheck.route ?? currentWorkspaceHref,
      }
    : {
        title: `Continue in ${currentStageLabel}`,
        description:
          'Return to the current workflow and pick up the next planning decision.',
        label: `Open ${currentStageLabel}`,
        href: currentWorkspaceHref,
      }

  const eventFacts: {
    label: string
    value: string
    missing: boolean
    icon: AnyIconName
  }[] = [
    {
      label: 'Event date',
      value: event.dates ?? 'Not confirmed',
      missing: !event.dates,
      icon: 'Calendar',
    },
    {
      label: 'Venue',
      value: event.venue ?? 'Not confirmed',
      missing: !event.venue,
      icon: 'MapPin',
    },
    {
      label: 'Audience',
      value:
        event.attendees === null
          ? 'Not confirmed'
          : `${event.attendees.toLocaleString()} on-site`,
      missing: event.attendees === null,
      icon: 'People',
    },
    {
      label: 'Planning budget',
      value: event.budgetLabel ?? 'Not confirmed',
      missing: !event.budgetLabel,
      icon: 'Wallet',
    },
  ]

  const ownershipFacts: {
    label: string
    value: string
    missing: boolean
    icon: AnyIconName
  }[] = [
    {
      label: 'Client',
      value: event.corporateClient ?? 'Not captured',
      missing: !event.corporateClient,
      icon: 'Building2',
    },
    {
      label: 'Lead planner',
      value: event.leadPlannerName ?? 'Not assigned',
      missing: !event.leadPlannerName,
      icon: 'Profile',
    },
    {
      label: 'Created by',
      value: event.createdByName ?? 'Not captured',
      missing: !event.createdByName,
      icon: 'User',
    },
  ]

  return (
    <div
      className={cn(
        'mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10',
      )}
    >
      {/*
        The overview is a working surface, not the marquee portfolio landing,
        so the shared PageHeader is used WITHOUT `display`: the event name is
        set in Inter Tight sans at the header's standard scale, and hierarchy
        comes from weight + colour rather than an oversized title. The eyebrow
        carries the event's classification and current lifecycle stage, and the
        permission-gated Edit control sits in the header's `actions` slot.
      */}
      <PageHeader
        display
        eyebrow={`${event.classification} · ${currentStageLabel}`}
        title={event.name}
        description={
          event.description ??
          'Add a concise event description so the planning team shares the same purpose and context.'
        }
        actions={
          <EventActionGuard
            action='EDIT_CONCEPT'
            eventId={eventId}
            fallback={null}
          >
            <MainButton
              icon={<Icon name='Pencil' size={14} />}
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

      <section
        aria-labelledby='overview-next-action'
        className={cn(
          'mt-8 grid overflow-hidden rounded-xl bg-surface shadow-xs lg:grid-cols-3',
        )}
      >
        <div className={cn('p-6 sm:p-8 lg:col-span-2')}>
          <p className={cn('text-xs font-medium text-primary')}>
            Next planning decision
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
            <MainButton href={primaryAction.href} size='sm' variant='primary'>
              {primaryAction.label}
              <Icon name='ArrowRight' size={14} />
            </MainButton>
          </div>

          {showInviteQueueItem ? (
            <div
              className={cn(
                'mt-6 flex flex-col gap-4 rounded-xl bg-surface-subtle p-4 sm:flex-row sm:items-center sm:justify-between',
              )}
            >
              <div>
                <h3 className={cn('text-sm font-semibold text-foreground')}>
                  Bring the planning team into the event
                </h3>
                <p className={cn('mt-1 text-sm text-foreground-muted')}>
                  Nobody else has access yet, so ownership cannot be shared.
                </p>
              </div>
              <MainButton
                onClick={onInviteTeam}
                size='sm'
                type='button'
                variant='ghost'
              >
                Invite team
              </MainButton>
            </div>
          ) : null}
        </div>

        <aside className={cn('bg-primary-subtle p-6 sm:p-8')}>
          <div className={cn('flex items-center gap-2 text-primary')}>
            <Icon name='CheckCircle' size={16} />
            <p className={cn('text-xs font-semibold')}>Concept handover</p>
          </div>
          {/*
            The handover confidence is this panel's single focal KPI, so it
            keeps its hero size and semibold weight. NumericText sets only the
            digits in the mono family with tabular figures (stable widths); the
            "%" sign is a unit, not a number, so it stays on the sans stack.
          */}
          <p
            className={cn(
              'mt-5 text-4xl font-semibold tracking-tight text-foreground',
            )}
          >
            <NumericText>{`${conceptHandover.coveragePercent}%`}</NumericText>
          </p>
          <p className={cn('mt-1 text-sm font-semibold text-foreground')}>
            {conceptHandover.complete
              ? 'Approved and handed over'
              : 'Not ready for Coordination'}
          </p>
          <Link
          href={`concept/approval`}
            className={cn('mt-4 text-sm leading-relaxed text-foreground-muted')}
          >
            <NumericText>
              {conceptHandover.complete
                ? 'The approved Concept is now the authority for Coordination.'
                : conceptHandover.blockerCount === 0
                  ? 'No blocking readiness checks remain.'
                  : `${conceptHandover.blockerCount} readiness ${
                      conceptHandover.blockerCount === 1
                        ? 'blocker remains'
                        : 'blockers remain'
                    } before Coordination.`}
            </NumericText>
          </Link>
        </aside>
      </section>

      <section
        aria-labelledby='overview-event-record'
        className={cn('mt-5 grid gap-5 lg:grid-cols-3')}
      >
        <div
          className={cn(
            'rounded-xl bg-surface p-6 shadow-xs sm:p-8 lg:col-span-2',
          )}
        >
          <PanelHeader
            eyebrow='Planning record'
            icon={<Icon name='FileCheck' size={17} />}
            title='Event essentials'
            titleId='overview-event-record'
          />

          <dl className={cn('mt-7 grid gap-6 sm:grid-cols-2')}>
            {eventFacts.map((fact) => (
              <div
                className={cn('flex min-w-0 items-start gap-3')}
                key={fact.label}
              >
                <span
                  className={cn(
                    'mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-surface-subtle text-foreground-muted',
                  )}
                >
                  <Icon name={fact.icon} size={15} />
                </span>
                <div className={cn('min-w-0')}>
                  <dt
                    className={cn('text-xs font-normal text-foreground-muted')}
                  >
                    {fact.label}
                  </dt>
                  <dd
                    className={cn(
                      'mt-1 truncate text-sm font-medium text-foreground',
                      fact.missing && 'text-warning',
                    )}
                  >
                    <NumericText>{fact.value}</NumericText>
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        </div>

        <aside className={cn('rounded-xl bg-surface p-6 shadow-xs sm:p-8')}>
          <PanelHeader
            eyebrow='Accountability'
            icon={<Icon name='People' size={17} />}
            title='People responsible'
          />

          <dl className={cn('mt-7 space-y-5')}>
            {ownershipFacts.map((fact) => (
              <div className={cn('flex items-start gap-3')} key={fact.label}>
                <Icon
                  className={cn('mt-0.5 shrink-0 text-foreground-muted')}
                  name={fact.icon}
                  size={15}
                />
                <div className={cn('min-w-0')}>
                  <dt
                    className={cn('text-xs font-normal text-foreground-muted')}
                  >
                    {fact.label}
                  </dt>
                  <dd
                    className={cn(
                      'mt-1 truncate text-sm font-medium text-foreground',
                      fact.missing && 'text-warning',
                    )}
                  >
                    <NumericText>{fact.value}</NumericText>
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        </aside>
      </section>
    </div>
  )
}
