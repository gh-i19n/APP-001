'use client'

import type { ConceptApprovalSnapshot } from '../../types/approval'

const PRIORITY_TONE: Record<number, string> = {
  1: 'bg-accent-tint text-accent-ink',
  2: 'bg-accent-tint/70 text-accent-ink',
  3: 'bg-rule text-ink-4',
  4: 'bg-rule text-ink-5',
  5: 'bg-rule/50 text-ink-5',
}

function formatEventLine(snapshot: ConceptApprovalSnapshot): string | null {
  const parts: string[] = []
  if (snapshot.startDate) {
    const range =
      snapshot.endDate && snapshot.endDate !== snapshot.startDate
        ? `${snapshot.startDate} – ${snapshot.endDate}`
        : snapshot.startDate
    parts.push(range)
  }
  if (snapshot.venueName) parts.push(snapshot.venueName)
  if (snapshot.attendeeCount) parts.push(`${snapshot.attendeeCount} attendees`)
  return parts.length > 0 ? parts.join(' · ') : null
}

/**
 * Read-only render of a ConceptApprovalSnapshot — same content/layout the
 * client sees via ConceptApprovalSummary in @eventorch/public-portals, so
 * "preview" genuinely shows what gets sent. Kept as a small standalone
 * component (not a cross-package import) since public-portals depends on
 * this app's domain, not the other way around.
 */
export function ConceptSummaryPreview({
  snapshot,
}: {
  readonly snapshot: ConceptApprovalSnapshot
}) {
  const eventLine = formatEventLine(snapshot)
  const hasBigIdea = Boolean(
    snapshot.bigIdeaTheme ||
    snapshot.bigIdeaTagline ||
    snapshot.bigIdeaKeyMessage,
  )
  const hasObjectives = snapshot.objectives.length > 0
  const hasScope =
    snapshot.scopeInclusions.length > 0 ||
    snapshot.scopeExclusions.length > 0 ||
    snapshot.scopeDeliverables.length > 0
  const budgetEstimate = snapshot.budgetEstimate
  const audience = snapshot.audience
  const successMeasures = snapshot.successMeasures
  const constraints = snapshot.constraints ?? []
  const assumptions = snapshot.assumptions ?? []
  const questionDecisions = snapshot.openQuestionDecisions ?? []

  return (
    <div className='space-y-4'>
      {snapshot.eventName || eventLine ? (
        <div className='rounded-xl border border-rule bg-eo-card px-4 py-3'>
          {snapshot.eventName ? (
            <p className='m-0 font-serif text-lg font-medium text-ink'>
              {snapshot.eventName}
            </p>
          ) : null}
          {eventLine ? (
            <p className='m-0 mt-1 text-xs text-ink-4'>{eventLine}</p>
          ) : null}
        </div>
      ) : null}

      <div className='grid gap-4 sm:grid-cols-2'>
        {hasBigIdea ? (
          <div className='rounded-xl border border-rule bg-eo-card px-4 py-3.5'>
            <p className='m-0 text-xs font-semibold uppercase tracking-widest text-ink-5'>
              Big idea
            </p>
            {snapshot.bigIdeaTheme ? (
              <p className='m-0 mt-2 text-sm font-medium text-ink'>
                {snapshot.bigIdeaTheme}
              </p>
            ) : null}
            {snapshot.bigIdeaTagline ? (
              <p className='m-0 mt-1 text-sm italic text-ink-3'>
                {snapshot.bigIdeaTagline}
              </p>
            ) : null}
            {snapshot.bigIdeaKeyMessage ? (
              <p className='m-0 mt-2 text-xs leading-relaxed text-ink-4'>
                {snapshot.bigIdeaKeyMessage}
              </p>
            ) : null}
            {!snapshot.bigIdeaTheme && snapshot.businessObjective ? (
              <p className='m-0 mt-2 text-xs leading-relaxed text-ink-4'>
                {snapshot.businessObjective}
              </p>
            ) : null}
          </div>
        ) : null}

        {hasObjectives ? (
          <div className='rounded-xl border border-rule bg-eo-card px-4 py-3.5'>
            <p className='m-0 mb-2 text-xs font-semibold uppercase tracking-widest text-ink-5'>
              Planning objectives
            </p>
            <ul className='m-0 list-none space-y-1.5 p-0'>
              {snapshot.objectives.map((objective, index) => (
                <li className='flex items-center gap-2.5' key={index}>
                  <span
                    className={`inline-flex h-5 w-7 shrink-0 items-center justify-center rounded-sm font-mono text-xs font-medium ${PRIORITY_TONE[objective.priority] ?? 'bg-rule text-ink-5'}`}
                  >
                    P{objective.priority}
                  </span>
                  <span className='flex-1 text-xs text-ink-2'>
                    {objective.text}
                  </span>
                  {objective.target ? (
                    <span className='inline-flex h-5 shrink-0 items-center rounded-sm bg-accent-tint px-1.5 font-mono text-xs text-accent-ink'>
                      {objective.target}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {audience ? (
          <div className='rounded-xl border border-rule bg-eo-card px-4 py-3.5'>
            <p className='m-0 mb-2 text-xs font-semibold uppercase tracking-widest text-ink-5'>
              Audience
            </p>
            {audience.profile ? (
              <p className='m-0 text-sm font-medium text-ink'>{audience.profile}</p>
            ) : null}
            {audience.segments.length > 0 ? (
              <p className='m-0 mt-1 text-xs text-ink-4'>
                {audience.segments.join(' · ')}
              </p>
            ) : null}
            <p className='m-0 mt-2 text-xs text-ink-4'>
              {[
                audience.onsiteCount != null ? `${audience.onsiteCount} onsite` : null,
                audience.onlineCount != null ? `${audience.onlineCount} online` : null,
                audience.totalReach != null ? `${audience.totalReach} total reach` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        ) : null}

        {successMeasures &&
        (successMeasures.kpis.length > 0 || successMeasures.successCriteria) ? (
          <div className='rounded-xl border border-rule bg-eo-card px-4 py-3.5'>
            <p className='m-0 mb-2 text-xs font-semibold uppercase tracking-widest text-ink-5'>
              Success measures
            </p>
            {successMeasures.kpis.length > 0 ? (
              <ul className='m-0 list-disc space-y-1 pl-4 text-xs text-ink-2'>
                {successMeasures.kpis.map((item) => <li key={item}>{item}</li>)}
              </ul>
            ) : null}
            {successMeasures.successCriteria ? (
              <p className='m-0 mt-2 text-xs text-ink-4'>
                {successMeasures.successCriteria}
              </p>
            ) : null}
          </div>
        ) : null}

        {hasScope ? (
          <div className='rounded-xl border border-rule bg-eo-card px-4 py-3.5'>
            <p className='m-0 mb-2 text-xs font-semibold uppercase tracking-widest text-ink-5'>
              Scope
            </p>
            {snapshot.scopeInclusions.length > 0 ? (
              <div className='mb-2'>
                <p className='m-0 text-xs font-medium text-ink-4'>In scope</p>
                <ul className='m-0 mt-1 list-disc space-y-0.5 pl-4 text-xs text-ink-2'>
                  {snapshot.scopeInclusions.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {snapshot.scopeExclusions.length > 0 ? (
              <div className='mb-2'>
                <p className='m-0 text-xs font-medium text-ink-4'>
                  Out of scope
                </p>
                <ul className='m-0 mt-1 list-disc space-y-0.5 pl-4 text-xs text-ink-2'>
                  {snapshot.scopeExclusions.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {snapshot.scopeDeliverables.length > 0 ? (
              <div>
                <p className='m-0 text-xs font-medium text-ink-4'>
                  Deliverables
                </p>
                <ul className='m-0 mt-1 list-disc space-y-0.5 pl-4 text-xs text-ink-2'>
                  {snapshot.scopeDeliverables.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        {constraints.length > 0 ? (
          <div className='rounded-xl border border-rule bg-eo-card px-4 py-3.5'>
            <p className='m-0 mb-2 text-xs font-semibold uppercase tracking-widest text-ink-5'>
              Constraints and controls
            </p>
            <ul className='m-0 list-disc space-y-1 pl-4 text-xs text-ink-2'>
              {constraints.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
        ) : null}

        {assumptions.length > 0 ? (
          <div className='rounded-xl border border-rule bg-eo-card px-4 py-3.5'>
            <p className='m-0 mb-2 text-xs font-semibold uppercase tracking-widest text-ink-5'>
              Assumptions
            </p>
            <ul className='m-0 list-disc space-y-1 pl-4 text-xs text-ink-2'>
              {assumptions.map((item) => (
                <li key={`${item.assumption}-${item.basis ?? ''}`}>
                  {item.assumption}{item.basis ? ` — ${item.basis}` : ''}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {questionDecisions.length > 0 ? (
          <div className='rounded-xl border border-rule bg-eo-card px-4 py-3.5 sm:col-span-2'>
            <p className='m-0 mb-2 text-xs font-semibold uppercase tracking-widest text-ink-5'>
              Open-question decisions
            </p>
            <div className='space-y-2'>
              {questionDecisions.map((item) => (
                <div className='border-b border-rule pb-2 last:border-0 last:pb-0' key={item.id}>
                  <p className='m-0 text-xs font-medium text-ink-2'>{item.question}</p>
                  <p className='m-0 mt-1 text-xs text-ink-4'>
                    {formatDecision(item.answerJson, item.status)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {budgetEstimate ? (
          <div className='rounded-xl border border-rule bg-eo-card px-4 py-3.5'>
            <p className='m-0 mb-2 text-xs font-semibold uppercase tracking-widest text-ink-5'>
              Budget estimate
            </p>
            <div className='flex flex-col gap-1'>
              {budgetEstimate.givenBudget != null ? (
                <span className='text-xs text-ink-4'>
                  Given:{' '}
                  <span className='font-medium text-ink-2'>
                    {formatMoney(
                      budgetEstimate.givenBudget,
                      budgetEstimate.currency,
                    )}
                  </span>
                </span>
              ) : null}
              {budgetEstimate.estimatedTotal != null ? (
                <span className='text-xs text-ink-4'>
                  Estimated:{' '}
                  <span className='font-medium text-ink-2'>
                    {formatMoney(
                      budgetEstimate.estimatedTotal,
                      budgetEstimate.currency,
                    )}
                  </span>
                </span>
              ) : null}
              {budgetEstimate.variance != null &&
              budgetEstimate.variancePercent != null ? (
                <span className='text-xs text-ink-4'>
                  Variance:{' '}
                  <span className='font-medium text-ink-2'>
                    {formatMoney(
                      budgetEstimate.variance,
                      budgetEstimate.currency,
                    )}{' '}
                    ({budgetEstimate.variancePercent > 0 ? '+' : ''}
                    {budgetEstimate.variancePercent}%)
                  </span>
                </span>
              ) : null}
            </div>
            {budgetEstimate.factorsConsidered.length > 0 ? (
              <p className='m-0 mt-2 text-xs text-ink-5'>
                Based on: {budgetEstimate.factorsConsidered.join(' · ')}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function formatMoney(amount: number, currency: string | null): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currency ?? 'GBP',
      maximumFractionDigits: 0,
    }).format(amount)
  } catch {
    return `${amount}`
  }
}

function formatDecision(answerJson: string | null, status: string): string {
  if (!answerJson) return status.replaceAll('_', ' ').toLowerCase()
  try {
    const value: unknown = JSON.parse(answerJson)
    if (typeof value === 'string') return value
    if (value && typeof value === 'object') {
      return Object.values(value)
        .filter((item): item is string | number | boolean =>
          ['string', 'number', 'boolean'].includes(typeof item),
        )
        .join(' · ')
    }
  } catch {
    return answerJson
  }
  return status.replaceAll('_', ' ').toLowerCase()
}

/** Same rendering, fed a raw snapshotJson string (for approval-history rows). */
export function ConceptSummaryPreviewFromJson({
  json,
}: {
  readonly json: string
}) {
  let snapshot: ConceptApprovalSnapshot
  try {
    snapshot = JSON.parse(json) as ConceptApprovalSnapshot
  } catch {
    return null
  }
  return <ConceptSummaryPreview snapshot={snapshot} />
}
