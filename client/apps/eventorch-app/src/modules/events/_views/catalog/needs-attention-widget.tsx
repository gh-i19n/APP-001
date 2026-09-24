'use client'

import { Badge } from '@eventorch/ui/components/badge'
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
import { useUnassignedIssuesAcrossOrg } from '../../hooks/use-collaboration'
import type { OrgPlanningIssueDto } from '../../types/collaboration'
import type { EventApiListItem } from '../../types/orchestration'
import {
  EVENT_LIFECYCLE_NAVIGATION,
  deriveCurrentStage,
  resolveStageStates,
  stageEntryHref,
  stageStatusFor,
} from '../../lib/event-navigation'

interface EventSignal {
  readonly label: string
  readonly href: string
  /** Higher wins when picking the row's single click-through destination. */
  readonly priority: number
  readonly critical: boolean
}

interface EventAttention {
  readonly eventId: string
  readonly eventName: string
  readonly signals: readonly EventSignal[]
}

/** Raw per-event tallies, kept as numbers/refs rather than formatted strings so nothing has to be re-parsed later. */
interface EventAccumulator {
  readonly eventId: string
  readonly eventName: string
  readonly routeEventId: string
  readonly gateSignals: EventSignal[]
  blockedServices: number
  unresolvedConflicts: number
  conflictHasHighSeverity: boolean
  dateRiskSignal: EventSignal | null
}

/** Days out at which an approaching event with an unready plan starts surfacing here. */
const DATE_RISK_WINDOW_DAYS = 14

function daysUntil(dateString: string): number {
  const msPerDay = 1000 * 60 * 60 * 24
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(dateString)
  target.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / msPerDay)
}

function eventDisplayName(name: string | null): string {
  return name && name !== 'Drafting event…' ? name : 'Untitled event'
}

function getOrCreate(
  byEvent: Map<string, EventAccumulator>,
  eventId: string,
  eventName: string,
  routeEventId: string,
): EventAccumulator {
  const existing = byEvent.get(eventId)
  if (existing) return existing
  const created: EventAccumulator = {
    eventId,
    eventName,
    routeEventId,
    gateSignals: [],
    blockedServices: 0,
    unresolvedConflicts: 0,
    conflictHasHighSeverity: false,
    dateRiskSignal: null,
  }
  byEvent.set(eventId, created)
  return created
}

/**
 * One row per event, every signal folded together — a stalled gate, blocked
 * services, unresolved brief conflicts, and date risk on the same event no
 * longer produce four separate rows. The row links to whichever signal is
 * most directly actionable (highest priority); the rest are named inline so
 * nothing is lost, just compressed.
 */
function buildEventAttention(
  items: readonly EventApiListItem[],
  unassignedIssues: readonly OrgPlanningIssueDto[],
): EventAttention[] {
  const byEvent = new Map<string, EventAccumulator>()

  for (const item of items) {
    if (item.status === 'COMPLETED' || item.status === 'CANCELLED') continue

    const eventName = eventDisplayName(item.name)
    const routeEventId = item.slug ?? item.id
    const states = resolveStageStates(item.stageStates, item.status)
    const acc = getOrCreate(byEvent, item.id, eventName, routeEventId)

    for (const stage of EVENT_LIFECYCLE_NAVIGATION) {
      if (stageStatusFor(states, stage.id) !== 'READY_FOR_GATE') continue
      acc.gateSignals.push({
        label: `${stage.label} ready for its gate`,
        href:
          stageEntryHref(stage.id, routeEventId) ??
          `/events/${routeEventId}/overview`,
        priority: 3,
        critical: true,
      })
    }

    acc.blockedServices += item.blockedServices

    if (item.startDate) {
      const days = daysUntil(item.startDate)
      const currentStage = deriveCurrentStage(states)
      const planNotReady =
        currentStage !== 'culmination' && currentStage !== 'closeout'
      if (days >= 0 && days <= DATE_RISK_WINDOW_DAYS && planNotReady) {
        acc.dateRiskSignal = {
          label:
            days === 0
              ? "starts today, plan isn't finished"
              : `starts in ${days} day${days === 1 ? '' : 's'}, plan isn't finished`,
          href:
            stageEntryHref(currentStage, routeEventId) ??
            `/events/${routeEventId}/overview`,
          priority: 0,
          critical: false,
        }
      }
    }
  }

  for (const issue of unassignedIssues) {
    const eventName = eventDisplayName(issue.eventName)
    const routeEventId = issue.eventSlug ?? issue.eventId
    const acc = getOrCreate(byEvent, issue.eventId, eventName, routeEventId)
    acc.unresolvedConflicts += 1
    if (issue.severity === 'HIGH' || issue.severity === 'CRITICAL') {
      acc.conflictHasHighSeverity = true
    }
  }

  return [...byEvent.values()]
    .map((acc): EventAttention => {
      const signals: EventSignal[] = [...acc.gateSignals]

      if (acc.blockedServices > 0) {
        signals.push({
          label: `${acc.blockedServices} blocked service${acc.blockedServices === 1 ? '' : 's'}`,
          href: `/events/${acc.routeEventId}/coordination/services`,
          priority: 1,
          critical: true,
        })
      }

      if (acc.unresolvedConflicts > 0) {
        signals.push({
          label: `${acc.unresolvedConflicts} unresolved conflict${acc.unresolvedConflicts === 1 ? '' : 's'}`,
          href: `/events/${acc.routeEventId}/concept/open-questions`,
          priority: 2,
          critical: acc.conflictHasHighSeverity,
        })
      }

      if (acc.dateRiskSignal) signals.push(acc.dateRiskSignal)

      return { eventId: acc.eventId, eventName: acc.eventName, signals }
    })
    .filter((event) => event.signals.length > 0)
}

function EventAttentionRow({ event }: { readonly event: EventAttention }) {
  const primary = [...event.signals].sort((a, b) => b.priority - a.priority)[0]!
  const critical = event.signals.some((s) => s.critical)

  return (
    <li>
      <Link
        className={cn(
          'group flex items-center border border-transparent bg-surface-subtle gap-3 rounded-md px-3 py-3 hover:border-border',
          critical ? 'bg-danger-subtle' : 'bg-warning-subtle',
        )}
        href={primary.href}
      >
        <div className='min-w-0 flex-1'>
          <p
            className={cn(
              'flex flex-wrap items-center gap-2 text-sm',
              critical ? 'text-danger' : 'text-warning',
            )}
          >
            {critical ? (
              <span
                aria-hidden
                className='size-2 shrink-0 rounded-full bg-danger'
              />
            ) : null}
            {event.eventName}
          </p>
          <span className='block text-xs text-foreground-muted'>
            {event.signals.map((s) => s.label).join(' · ')}
          </span>
        </div>
        <Icon className='' name='ArrowRight2' size={14} />
      </Link>
    </li>
  )
}

/** Surfaces portfolio risks as actionable event-level signals, with a calm no-attention state. */
export function NeedsAttentionWidget({
  items,
}: {
  readonly items: readonly EventApiListItem[]
}) {
  const unassignedIssues = useUnassignedIssuesAcrossOrg()
  if (unassignedIssues.isLoading) {
    return (
      <Card>
        <CardHeader><CardTitle className='text-base'>Needs attention</CardTitle></CardHeader>
        <CardContent className='space-y-3'>
          <Skeleton className='h-4 w-2/3' />
          <Skeleton className='h-4 w-full' />
          <Skeleton className='h-4 w-4/5' />
        </CardContent>
      </Card>
    )
  }
  if (unassignedIssues.isError) {
    return (
      <Card>
        <CardHeader><CardTitle className='text-base'>Needs attention</CardTitle></CardHeader>
        <CardContent>
          <InlineNotice icon={<Icon name='Warning2' size={16} />} title='Portfolio signals could not be loaded' tone='risk'>
            <MainButton className='mt-2' onClick={() => void unassignedIssues.refetch()} size='sm' variant='outline'>Try again</MainButton>
          </InlineNotice>
        </CardContent>
      </Card>
    )
  }
  const events = buildEventAttention(items, unassignedIssues.data ?? [])
  const criticalCount = events.filter((event) =>
    event.signals.some((signal) => signal.critical),
  ).length

  if (events.length === 0) {
    return (
      <EmptyState
        className='min-h-48 bg-surface p-6 border border-border'
        icon={<Icon size={16} className='text-success' name='TickCircle' />}
        title='No attention needed'
        description='No stalled gates, blocked services, or unresolved conflicts were found in the events and collaboration data currently loaded.'
      />
    )
  }

  return (
    <Card className='border-border shadow-none'>
      <CardHeader className='px-1 pb-0 pt-0'>
        <div className='flex items-center justify-between gap-3'>
          <CardTitle className='text-base'>Needs attention</CardTitle>
          <Badge
            className='h-5 rounded-md px-1.5 text-[11px]'
            variant={criticalCount > 0 ? 'danger' : 'secondary'}
          >
            {criticalCount > 0
              ? `${criticalCount} critical`
              : `${events.length} to review`}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className='px-0'>
        <ul className='m-0 list-none space-y-1 p-0'>
          {events.map((event) => (
            <EventAttentionRow event={event} key={event.eventId} />
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
