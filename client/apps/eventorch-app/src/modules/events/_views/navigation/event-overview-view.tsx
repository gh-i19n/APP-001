'use client'

import { Icon } from '@eventorch/ui/lib/icons/icon'
import Link from 'next/link'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { InviteTeamNudge } from '@/modules/invitations/components/invite-team-nudge'
import { DesignShell } from '../dashboards/shared/design-shell'
import { EditEventForm } from '../catalog/edit-event-form'
import { EventPlanningHero } from '../dashboards/event-planning-hero'
import {
  usePlanningDashboardSnapshotByEvent,
  useBriefUnderstanding,
} from '../../hooks/use-corporate-plan'
import { EventNavigationCard } from './event-navigation-card'
import { summarizeServiceHealth } from './event-overview-health'
import { OverviewAttentionBlock } from './overview-attention-block'

export function EventOverviewView() {
  const params = useParams<{ readonly eventId?: string }>()
  const eventId =
    typeof params.eventId === 'string' ? params.eventId : undefined
  const router = useRouter()
  const searchParams = useSearchParams()
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId)
  const understandingQuery = useBriefUnderstanding(
    snapshotQuery.data?.overview.planId,
  )
  const hasUnderstanding = understandingQuery.data != null
  const [editOpen, setEditOpen] = useState(false)
  const [showInviteNudge, setShowInviteNudge] = useState(
    () => searchParams.get('onboarding') === '1',
  )

  const dismissInviteNudge = () => {
    setShowInviteNudge(false)
    if (eventId) router.replace(`/events/${eventId}/overview`)
  }

  return (
    <DesignShell active='overview'>
      {(data) => {
        const overview = snapshotQuery.data?.overview
        const totalServices = data.services.length
        const { atRisk: atRiskServices } = summarizeServiceHealth(data.services)
        const nextCheck = data.coordinationHandover.groups
          .flatMap((group) => group.checks)
          .find((check) => check.severity === 'BLOCKER' && !check.complete)
        const nextHref = !eventId
          ? '/events'
          : nextCheck
            ? (nextCheck.route ?? '#')
            : atRiskServices > 0
              ? `/events/${eventId}/control/risks`
              : `/events/${eventId}/my-work`
        const nextLabel = nextCheck
          ? nextCheck.label
          : atRiskServices > 0
            ? 'Review event risks'
            : 'Review assigned work'
        const nextDescription = nextCheck
          ? nextCheck.detail
          : atRiskServices > 0
            ? `${atRiskServices} of ${totalServices} services need attention. Review and resolve risks.`
            : 'Check clarifications and service tasks assigned to you.'

        return (
          <>
            {overview && eventId ? (
              <EditEventForm
                open={editOpen}
                onOpenChange={setEditOpen}
                eventId={overview.eventId ?? eventId}
                planActive={data.workstreams.length > 0}
                hasUnderstanding={hasUnderstanding}
                defaults={{
                  name: overview.eventName ?? '',
                  eventType: overview.category ?? null,
                  venueName: overview.venueName,
                  venueAddress: overview.venueAddress,
                  timezone: overview.timezone ?? null,
                  startDate: overview.startDate,
                  endDate: overview.endDate,
                  description: overview.description ?? null,
                  attendeeCount: overview.attendeeCount,
                  planningBudget:
                    overview.planningBudget != null
                      ? Number(overview.planningBudget)
                      : null,
                  corporateClient: overview.corporateClient,
                  leadPlannerName: overview.leadPlannerName,
                  leadPlannerId: overview.leadPlannerId,
                  planningDeadline: overview.planningDeadline,
                  planningCurrency: overview.planningCurrency,
                }}
              />
            ) : null}
            <section className='w-full px-4 pb-14 pt-8 sm:px-6 lg:px-10'>
              <EventPlanningHero data={data} onEdit={() => setEditOpen(true)} />

              {showInviteNudge && eventId ? (
                <div className='mt-6'>
                  <InviteTeamNudge
                    eventId={eventId}
                    onDismiss={dismissInviteNudge}
                  />
                </div>
              ) : null}

              <div className='mt-8'>
                <Link
                  className='group mb-8 flex items-center justify-between rounded-lg border border-accent/15 bg-accent-tint/30 px-5 py-3 transition-colors hover:border-accent/30 hover:bg-accent-tint/50'
                  href={nextHref}
                >
                  <div className='flex items-center gap-3'>
                    <span className='grid size-7 shrink-0 place-items-center rounded-md bg-accent/10 text-xs font-semibold text-accent'>
                      1
                    </span>
                    <div>
                      <span className='text-sm font-medium text-ink'>
                        {nextLabel}
                      </span>
                      <br />
                      <span className='text-xs text-ink-4'>
                        {nextDescription}
                      </span>
                    </div>
                  </div>
                  <Icon
                    className='shrink-0 text-ink-4 transition-colors group-hover:text-accent'
                    name='ChevronRight'
                    size={16}
                  />
                </Link>
                <OverviewAttentionBlock eventId={eventId} />
              </div>

              <div className='mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3'>
                <EventNavigationCard
                  actionLabel='Open Concept'
                  description='Review the brief understanding, Big Idea, open questions, and concept approval.'
                  href={
                    eventId ? `/events/${eventId}/concept/brief` : '/events'
                  }
                  icon='LucideSparkles'
                  title='Concept'
                />
                <EventNavigationCard
                  actionLabel='Open Coordination'
                  description='Coordinate the master plan, services, vendors, budget, and readiness.'
                  href={
                    eventId
                      ? `/events/${eventId}/coordination/services`
                      : '/events'
                  }
                  icon='LayoutDashboard'
                  title='Coordination'
                />
                <EventNavigationCard
                  actionLabel='Open My Work'
                  description='See clarifications and service tasks assigned to you with their discussion context.'
                  href={eventId ? `/events/${eventId}/my-work` : '/events'}
                  icon='ClipboardList'
                  title='My Work'
                />
                <EventNavigationCard
                  actionLabel='Review risks'
                  description='Resolve risks and blockers before they delay services or client decisions.'
                  href={
                    eventId ? `/events/${eventId}/control/risks` : '/events'
                  }
                  icon='AlertTriangle'
                  title='Needs attention'
                />
                <EventNavigationCard
                  actionLabel='Open Budget'
                  description='Track allocations, quotes, commitments, invoices, payments, and variance.'
                  href={eventId ? `/events/${eventId}/budget` : '/events'}
                  icon='Wallet'
                  title='Budget'
                />
                <EventNavigationCard
                  actionLabel='Open People'
                  description='Manage the planning team, client contacts, access, roles, and assignments.'
                  href={eventId ? `/events/${eventId}/people` : '/events'}
                  icon='People'
                  title='People'
                />
              </div>
            </section>
          </>
        )
      }}
    </DesignShell>
  )
}
