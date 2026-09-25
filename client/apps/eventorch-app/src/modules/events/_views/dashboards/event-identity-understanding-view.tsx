'use client'

import { Badge } from '@eventorch/ui/components/badge'
import { Card, CardContent, CardHeader } from '@eventorch/ui/components/card'
import { formatDateRange } from '@eventorch/ui/lib/utils'
import type { EventIdentity } from '../../types/corporate-planning'

interface EventIdentityUnderstandingViewProperties {
  readonly identity: EventIdentity | null
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/**
 * Renders the extracted date list as a single human phrase. The extractor emits
 * an array (a multi-day event yields several entries), so consecutive ISO dates
 * collapse into a range and anything free-text passes through untouched.
 */
function formatDates(dates: readonly string[] | null): string | null {
  const captured = (dates ?? []).filter((date) => date.trim() !== '')
  if (captured.length === 0) return null

  const isoDates = captured.filter((date) => ISO_DATE_PATTERN.test(date))
  if (isoDates.length === 0) return captured.join(', ')

  const sorted = [...isoDates].sort()
  const first = sorted[0]
  const last = sorted.at(-1)
  return first === last
    ? formatDateRange(first, first)
    : formatDateRange(first, last)
}

/**
 * One glanceable fact in the identity grid. `value` is null when the brief
 * never captured it, which the grid surfaces as a warning rather than hiding —
 * a planner needs to see what's missing, not just what's known.
 */
interface IdentityFact {
  readonly label: string
  readonly value: string | null
}

/**
 * Presents the event's identity as a compact summary card: the event name and
 * host organisation lead as the card's headline, and the remaining short facts
 * (dates, duration, sub type, timezone) sit in a dense grid beneath.
 *
 * This replaces the generic ruled field list for this section, which gave six
 * one-line facts a full label row, value row and rule each — a lot of vertical
 * space and reading effort for what is really a glanceable summary.
 */
export function EventIdentityUnderstandingView({
  identity,
}: EventIdentityUnderstandingViewProperties) {
  if (!identity) {
    return (
      <p className='text-sm text-foreground-muted'>
        Not captured in the brief.
      </p>
    )
  }

  /*
   * The event sub type is deliberately absent here — it's already shown as the
   * header badge, and repeating it in the grid would pad the card with a fact
   * the reader just read. It falls back into the grid only when the badge
   * can't render it (see `facts` assembly below).
   */
  const facts: readonly IdentityFact[] = [
    { label: 'Dates', value: formatDates(identity.dates) },
    { label: 'Duration', value: identity.duration },
    { label: 'Timezone', value: identity.timezone },
    ...(identity.eventType ? [] : [{ label: 'Event sub type', value: null }]),
  ]

  return (
    <Card className='gap-0 py-0'>
      <CardHeader className='flex! flex-row flex-wrap items-start justify-between gap-x-4 gap-y-2 px-5 pb-2 pt-4'>
        <div className='min-w-0'>
          <p className='m-0 text-lg font-medium leading-snug text-foreground'>
            {identity.eventName ?? 'Event name not captured'}
          </p>
          {identity.hostOrganisation ? (
            <p className='m-0 mt-0.5 text-xs text-foreground-muted'>
              Hosted by {identity.hostOrganisation}
            </p>
          ) : null}
        </div>
        {identity.eventType ? (
          <Badge className='px-3 opacity-70' variant='primary'>
            {identity.eventType}
          </Badge>
        ) : null}
      </CardHeader>
      <CardContent className='px-5 pb-5 pt-2'>
        <dl className='grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4'>
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt className='mb-1 text-xs font-medium text-foreground-muted'>
                {fact.label}
              </dt>
              <dd
                className={
                  fact.value
                    ? 'm-0 text-sm font-medium text-foreground'
                    : 'm-0 text-sm text-warning'
                }
              >
                {fact.value ?? 'Not captured'}
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}
