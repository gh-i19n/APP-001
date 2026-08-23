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
import Link from 'next/dist/client/link'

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
      icon: 'Location',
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
      icon: 'Building3',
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
        className='items-start!'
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
          title=''
          eyebrow=''
          facts={eventFacts}
          footer={
            <PanelFootnote
              missingCount={eventFacts.filter((fact) => fact.missing).length}
              completeText='All event essentials are confirmed.'
              incompleteText={(count) =>
                `${count} event essential${count === 1 ? '' : 's'} still ${count === 1 ? 'needs' : 'need'} confirmation.`
              }
            />
          }
          titleId='overview-event-record'
          variant='tiles'
        />
        <section
          aria-labelledby='overview-next-action'
          className={cn('mt-8 grid overflow-hidden lg:grid-cols-5 gap-4')}
        >
          <div
            className={cn(
              'p-6 sm:p-8 lg:col-span-3 rounded-xl bg-surface border border-border',
            )}
          >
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
          <aside
            className={cn(
              'bg-primary-subtle lg:col-span-2 p-6 sm:p-8 rounded-xl border-border',
            )}
          >
            <div className={cn('flex items-center gap-2 text-primary')}>
              <Icon name='TickCircle' size={16} />
              <p className={cn('text-xs font-semibold')}>Concept handover</p>
            </div>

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
              className={cn(
                'mt-4 text-sm leading-relaxed text-foreground-muted',
              )}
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
        <FactPanel
          columns={3}
          eyebrow=''
          facts={ownershipFacts}
          footer={
            <PanelFootnote
              missingCount={
                ownershipFacts.filter((fact) => fact.missing).length
              }
              completeText='All stakeholder roles are assigned.'
              incompleteText={(count) =>
                `${count} ${count === 1 ? 'role is' : 'roles are'} unassigned — assign an owner so responsibility is clear.`
              }
            />
          }
          icon={<Icon name='People' size={16} />}
          title='Stakeholders'
          variant='overview'
        />
      </section>
    </section>
  )
}

/**
 * A concise status line for the record footer. The icon and plain-language
 * message reinforce the semantic colour, so completion and missing ownership
 * never depend on colour alone.
 */
function PanelFootnote({
  missingCount,
  completeText,
  incompleteText,
}: {
  readonly missingCount: number
  readonly completeText: string
  readonly incompleteText: (count: number) => string
}) {
  const complete = missingCount === 0
  return (
    <p
      className={cn(
        'm-0 flex items-start gap-2 text-xs leading-relaxed',
        complete ? 'text-success' : 'text-warning',
      )}
    >
      <Icon
        className={cn('mt-0.5 shrink-0')}
        name={complete ? 'TickCircle' : 'Warning2'}
        size={14}
      />
      <span>{complete ? completeText : incompleteText(missingCount)}</span>
    </p>
  )
}
