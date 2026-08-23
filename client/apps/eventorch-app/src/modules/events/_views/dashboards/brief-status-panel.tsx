import { NumericText } from '@eventorch/ui/components/numeric-text'
import { Progress } from '@eventorch/ui/components/progress'
import { cn, formatCurrency, formatDateRange } from '@eventorch/ui/lib/utils'
import type { PlanningSnapshotOverview } from '../../types/corporate-planning'

/**
 * Renders the event category enum constant (e.g. `CORPORATE_EVENT`) as plain
 * language ("Corporate event") — a raw SCREAMING_CASE constant is meaningless
 * to a planner reading the brief.
 */
function formatCategory(category: string): string {
  return category
    .toLowerCase()
    .replaceAll('_', ' ')
    .replace(/^./, (character) => character.toUpperCase())
}

/**
 * Turns the raw planning overview into the five glanceable brief facts, each
 * flagged `unset` when the value has not been captured yet so the caller can
 * tint missing facts. Kept here so both this panel and any standalone fact
 * strip build the same list from the same source of truth.
 */
function buildBriefFacts(
  overview: PlanningSnapshotOverview,
): { label: string; value: string; unset: boolean }[] {
  return [
    {
      label: 'Event type',
      value: overview.category
        ? formatCategory(overview.category)
        : 'Not captured',
      unset: !overview.category,
    },
    {
      label: 'Audience',
      value:
        overview.attendeeCount === null
          ? 'Not captured'
          : `${overview.attendeeCount.toLocaleString()} on-site`,
      unset: overview.attendeeCount === null,
    },
    {
      label: 'Budget',
      value:
        overview.planningBudget !== null
          ? formatCurrency(
              overview.planningBudget,
              overview.planningCurrency ?? 'USD',
            )
          : 'Not captured',
      unset: overview.planningBudget === null,
    },
    {
      label: 'Venue',
      value: overview.venueName ?? 'Not captured',
      unset: !overview.venueName,
    },
    {
      label: 'Event date',
      value: overview.startDate
        ? formatDateRange(overview.startDate, overview.endDate)
        : 'Not captured',
      unset: !overview.startDate,
    },
  ]
}

interface BriefStatusPanelProps {
  /** Document lifecycle label, e.g. "Draft" or "Client confirmed". */
  readonly status: string
  /** Human version label, e.g. "Version 0" or "Not generated". */
  readonly versionLabel: string
  /** Confirmed chapters out of the total, for the progress readout. */
  readonly confirmedChapterCount: number
  readonly totalChapterCount: number
  /**
   * The event overview whose facts fill the lower tier. When absent (snapshot
   * still loading) only the status tier renders.
   */
  readonly overview?: PlanningSnapshotOverview
}

/**
 * The single reference band at the top of the Brief workspace.
 *
 * This replaces two competing filled cards — a blue status band and a separate
 * grey event-facts strip — that between them pulled the eye away from the
 * chapter list, which is the actual work on this page. Here both live in one
 * quiet surface with a clear hierarchy: the document's live status (status,
 * version, chapter-confirmation progress) reads as the primary tier, and the
 * static event facts sit as a lighter reference tier beneath a hairline. One
 * surface, one glance, then attention moves on to the chapters.
 */
export function BriefStatusPanel({
  status,
  versionLabel,
  confirmedChapterCount,
  totalChapterCount,
  overview,
}: BriefStatusPanelProps) {
  const chapterProgress = Math.min(
    Math.round((confirmedChapterCount / totalChapterCount) * 100),
    100,
  )
  const facts = overview ? buildBriefFacts(overview) : []

  return (
    <section
      aria-label='Brief status'
      className={cn(
        'mt-9 overflow-hidden rounded-xl bg-surface-subtle border border-border p-4',
      )}
    >
      {/* Primary tier — the document's live state. */}
      <div
        className={cn('grid gap-5 px-5 py-4 sm:grid-cols-5 sm:items-center')}
      >
        <BriefStatusFact label='Document status' value={status} />
        <BriefStatusFact label='Current version' value={versionLabel} />
        <div>
          <div className={cn('mb-2 flex items-baseline justify-between gap-3')}>
            <span className={cn('text-xs font-medium text-foreground-muted')}>
              Chapter confirmation
            </span>
            <span
              className={cn('text-sm font-medium tabular-nums text-foreground')}
            >
              {confirmedChapterCount}/{totalChapterCount}
            </span>
          </div>
          <Progress
            aria-label={`${chapterProgress}% of Brief Understanding chapters confirmed`}
            className={cn('h-1.5 bg-surface')}
            indicatorClassName={cn('bg-primary')}
            value={chapterProgress}
          />
        </div>
      </div>
      {/* Reference tier — the static event facts, quieter and under a rule. */}
      {facts.length > 0 && (
        <dl
          className={cn(
            'grid gap-x-5 gap-y-3 border-t border-border/60 px-5 py-3.5 sm:grid-cols-2 lg:grid-cols-5',
          )}
        >
          {facts.map((fact) => (
            <div className={cn('min-w-0')} key={fact.label}>
              <dt className={cn('text-xs font-medium text-foreground-muted')}>
                {fact.label}
              </dt>
              {/* NumericText sets only the digits in mono, so "1,400 on-site"
                  keeps "on-site" on the sans stack while the number lines up. */}
              <dd
                className={cn(
                  'm-0 mt-0.5 truncate text-sm',
                  fact.unset ? 'text-warning' : 'font-semibold text-foreground',
                )}
              >
                <NumericText>{fact.value}</NumericText>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}

/** One compact label/value pair in the panel's primary status tier. */
function BriefStatusFact({
  label,
  value,
}: {
  readonly label: string
  readonly value: string
}) {
  return (
    <div>
      <p className={cn('text-xs font-medium text-foreground-muted')}>{label}</p>
      <p className={cn('mt-1 text-sm font-medium text-foreground')}>{value}</p>
    </div>
  )
}
