'use client'

import { Badge } from '@eventorch/ui/components/badge'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import Link from 'next/link'
import { useControlCentre } from '../../hooks/use-planner-event'
import type { PlanningReadinessCheck } from '../dashboards/shared/design-types'

const PREVIEW_LIMIT = 3

/**
 * The event's single ranked "what needs attention" queue. Leads with the
 * Concept-stage readiness blocker (if the plan isn't cleared for
 * Coordination yet — that gates everything downstream) and falls through to
 * live Control exceptions once the plan is past that gate. Never renders
 * both at once: showing a readiness blocker and a separate Control Centre
 * card side by side is the same "two same-weight CTAs" problem this
 * replaces, just with two live sources instead of one live + one static.
 */
export function OverviewAttentionBlock({
  eventId,
  blockingReadinessCheck,
}: {
  readonly eventId: string | undefined
  readonly blockingReadinessCheck?: PlanningReadinessCheck | null
}) {
  const centre = useControlCentre(eventId)
  const exceptions = centre.data?.exceptions ?? []
  if (!eventId) return null

  if (blockingReadinessCheck) {
    return (
      <div className='mb-8 overflow-hidden rounded-xl border border-rule bg-eo-card'>
        <div className='flex items-center justify-between border-b border-rule px-5 py-3'>
          <div className='flex items-center gap-2.5'>
            <Icon className='text-risk' name='AlertCircle' size={15} />
            <p className='m-0 text-sm font-semibold text-ink'>Needs attention</p>
            <Badge className='px-2 py-0.5' variant='dangerOutline'>
              Blocks Coordination
            </Badge>
          </div>
        </div>
        <Link
          className='flex items-start gap-2.5 px-5 py-3 no-underline hover:bg-paper-2'
          href={blockingReadinessCheck.route ?? `/events/${eventId}/overview`}
        >
          <span aria-hidden className='mt-1.5 size-1.5 shrink-0 rounded-full bg-risk' />
          <span className='min-w-0 flex-1'>
            <span className='block text-sm text-ink-2'>
              {blockingReadinessCheck.label}
            </span>
            <span className='block text-xs text-ink-4'>
              {blockingReadinessCheck.detail}
            </span>
          </span>
          <Icon className='mt-0.5 shrink-0 text-ink-4' name='ChevronRight' size={14} />
        </Link>
      </div>
    )
  }

  if (exceptions.length === 0) return null

  const preview = exceptions.slice(0, PREVIEW_LIMIT)
  const remaining = exceptions.length - preview.length

  return (
    <div className='mb-8 overflow-hidden rounded-xl border border-rule bg-eo-card'>
      <div className='flex items-center justify-between border-b border-rule px-5 py-3'>
        <div className='flex items-center gap-2.5'>
          <Icon className='text-risk' name='AlertCircle' size={15} />
          <p className='m-0 text-sm font-semibold text-ink'>Needs attention</p>
          <Badge className='px-2 py-0.5' variant='dangerOutline'>
            {centre.data?.criticalCount ?? 0} critical
          </Badge>
          {centre.data?.warningCount ? (
            <Badge className='px-2 py-0.5' variant='warningOutline'>
              {centre.data.warningCount} warnings
            </Badge>
          ) : null}
        </div>
        <Link
          className='inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline'
          href={`/events/${eventId}/control/centre`}
        >
          Open Control Centre
          <Icon name='ChevronRight' size={12} />
        </Link>
      </div>
      <ul className='m-0 list-none divide-y divide-rule p-0'>
        {preview.map((exception, index) => (
          <li
            className='flex items-start gap-2.5 px-5 py-2.5'
            key={`${exception.type}-${exception.entityId ?? index}`}
          >
            <span
              aria-hidden
              className={`mt-1.5 size-1.5 shrink-0 rounded-full ${
                exception.severity === 'CRITICAL' ? 'bg-risk' : 'bg-warn'
              }`}
            />
            <span className='min-w-0 flex-1 truncate text-sm text-ink-2'>
              {exception.title}
            </span>
            {exception.dueDate ? (
              <span className='shrink-0 font-mono text-xs text-ink-5'>
                due {exception.dueDate}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {remaining > 0 ? (
        <p className='m-0 border-t border-rule px-5 py-2 text-xs text-ink-4'>
          +{remaining} more in the Control Centre
        </p>
      ) : null}
    </div>
  )
}
