'use client'

import { Card, CardContent, CardHeader } from '@eventorch/ui/components/card'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { cn } from '@eventorch/ui/lib/utils'
import { UnderstandingFieldList, hasValue } from './understanding-field-list'

interface ObjectivesUnderstandingViewProperties {
  /**
   * Typed loosely as a bag on the frontend, though the extractor's shape is
   * fixed (primaryObjective, secondaryObjectives, kpis, successCriteria). The
   * known keys are read out explicitly and anything unexpected still renders
   * via the generic field list, so a schema change can't silently hide content.
   */
  readonly objectives: Record<string, unknown> | null
}

/** Keys this view lays out itself; everything else falls through to the list. */
const PRIMARY_KEY = 'primaryObjective'
const SECONDARY_KEY = 'secondaryObjectives'
const KPIS_KEY = 'kpis'
const SUCCESS_KEY = 'successCriteria'
const HANDLED_KEYS = new Set([
  PRIMARY_KEY,
  SECONDARY_KEY,
  KPIS_KEY,
  SUCCESS_KEY,
])

/** Reads a narrative field, treating blank strings as absent. */
function narrative(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
}

/** Reads a list field, dropping empty entries the extractor sometimes emits. */
function list(value: unknown): readonly string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item !== '')
}

/**
 * A labelled block inside the objectives card. Kept local because it only
 * makes sense in this section's rhythm — a small caps label over its content.
 */
function ObjectiveBlock({
  children,
  className,
  label,
}: {
  readonly children: React.ReactNode
  readonly className?: string
  readonly label: string
}) {
  return (
    <div className={cn(className)}>
      <p className='mb-2 text-xs font-medium text-foreground-muted'>
        {label}
      </p>
      {children}
    </div>
  )
}

/**
 * Presents the event's purpose as a card: the primary objective leads as the
 * headline statement, with supporting objectives, measurable KPIs and success
 * criteria grouped beneath it.
 *
 * This replaces the generic ruled field list for this section. That list gave
 * the KPIs no visual identity — six measurable targets rendered as six
 * undifferentiated lines of prose, indistinguishable from the narrative above
 * them. Numbering them makes it obvious they are a countable set of targets.
 */
export function ObjectivesUnderstandingView({
  objectives,
}: ObjectivesUnderstandingViewProperties) {
  if (!objectives || !hasValue(objectives)) {
    return <p className='text-sm text-foreground-muted'>Not captured in the brief.</p>
  }

  const primary = narrative(objectives[PRIMARY_KEY])
  const success = narrative(objectives[SUCCESS_KEY])
  const secondary = list(objectives[SECONDARY_KEY])
  const kpis = list(objectives[KPIS_KEY])

  // Anything the extractor emits outside the known shape still gets rendered.
  const extra = Object.fromEntries(
    Object.entries(objectives).filter(([key]) => !HANDLED_KEYS.has(key)),
  )
  const hasExtra = Object.values(extra).some(hasValue)

  return (
    <Card className='gap-0 py-0'>
      <CardHeader className='flex! flex-col gap-1 border-b border-border px-5 py-4'>
        <p className='m-0 text-xs font-medium text-foreground-muted'>
          Primary objective
        </p>
        <p className='m-0 text-sm leading-relaxed text-foreground'>
          {primary ?? 'Not captured in the brief.'}
        </p>
      </CardHeader>

      <CardContent className='space-y-6 px-5 py-5'>
        {secondary.length > 0 ? (
          <ObjectiveBlock label='Supporting objectives'>
            <ul className='m-0 space-y-2 p-0'>
              {secondary.map((objective) => (
                <li className='flex gap-2.5 text-sm text-foreground' key={objective}>
                  <Icon
                    className='mt-1 shrink-0 text-foreground-muted'
                    name='ChevronRight'
                    provider='lucide'
                    size={12}
                  />
                  <span className='leading-relaxed'>{objective}</span>
                </li>
              ))}
            </ul>
          </ObjectiveBlock>
        ) : null}

        {kpis.length > 0 ? (
          <ObjectiveBlock label={`KPIs (${kpis.length})`}>
            {/*
              KPIs are numbered rather than bulleted: they are the measurable
              targets the event is judged against, so a planner needs to see
              them as a countable set — "KPI 3 of 6" — not as more prose.
            */}
            {/*
              Each KPI is a real Card rather than a hand-rolled bordered div, so
              restyling the document's card surface happens in one place. The
              list semantics live on the wrapper's role attributes because Card
              renders a div and does not accept `asChild`.
            */}
            <div className='grid gap-2 sm:grid-cols-2' role='list'>
              {kpis.map((kpi, index) => (
                <Card
                  className='flex-row gap-3 px-3 py-2.5'
                  key={kpi}
                  role='listitem'
                >
                  <span className='shrink-0 text-xs font-medium tabular-nums text-primary'>
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className='text-sm leading-relaxed text-foreground'>
                    {kpi}
                  </span>
                </Card>
              ))}
            </div>
          </ObjectiveBlock>
        ) : null}

        {success ? (
          <ObjectiveBlock label='Success criteria'>
            <p className='m-0 text-sm leading-relaxed text-foreground'>{success}</p>
          </ObjectiveBlock>
        ) : null}

        {hasExtra ? <UnderstandingFieldList value={extra} /> : null}
      </CardContent>
    </Card>
  )
}
