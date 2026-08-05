'use client'

import { Card } from '@eventorch/ui/components/card'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { cn, formatDateRange, formatNumber } from '@eventorch/ui/lib/utils'
import { UnderstandingFieldList, hasValue } from './understanding-field-list'

interface SectionUnderstandingCardProperties {
  /**
   * One extracted section, typed loosely on the frontend even though the
   * extractor's shape per section is fixed. Fields are sorted into three
   * presentations by their runtime type rather than by a hardcoded key list,
   * so a new field added upstream still renders sensibly without a code change
   * here.
   */
  readonly value: Record<string, unknown>
}

/**
 * Turns an extracted field key into a human-readable label, matching the
 * generic field list's derivation so labels stay consistent across the
 * document (`requiresStage` → "Requires stage").
 */
function fieldLabel(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replaceAll('_', ' ')
    .replace(/^./, (character) => character.toUpperCase())
}

/**
 * Strips the requirement verb from a checklist label so the items read as a
 * list of things ("Stage", "Sound system") under a single "Requirements"
 * heading, rather than repeating "Requires…" on every row.
 */
function requirementLabel(key: string): string {
  const label = fieldLabel(key)
  const stripped = label.replace(/^(Requires|Has|Is|Prefers)\s+/i, '')
  return stripped === label
    ? label
    : stripped.replace(/^./, (character) => character.toUpperCase())
}

/*
 * Dates and numeric strings are excluded from the narrative bucket so they fall
 * through to the shared field list, which owns the application's date and
 * number formatting — otherwise a captured date would render as the raw
 * `2027-01-15` instead of "Jan 15, 2027".
 */
const ISO_DATE_LIKE_PATTERN = /^\d{4}-\d{2}-\d{2}/
const NUMERIC_PATTERN = /^-?\d+(\.\d+)?$/

/**
 * Character count below which a narrative value is treated as a glanceable
 * fact (grid-paired) rather than prose (full width).
 *
 * Set to a full line rather than a few words. Real extracted values divide
 * cleanly either side of this: single-line facts top out around 70 characters
 * (a format description, a street address), while genuine prose — technical
 * notes, success criteria — starts past 100. At the previous 40 a value like
 * "One-day in-person conference with selected sessions livestreamed" fell out
 * of the grid and rendered full-width, visibly breaking the row it belonged in.
 */
const SHORT_VALUE_LENGTH = 80

/**
 * The only list fields whose order carries meaning — a programme runs in
 * sequence, so "session 4" is a real position a planner can refer to.
 * Everything else (speakers, spaces, inclusions, assets) is an unordered set
 * where a number would imply a ranking that does not exist.
 */
const ORDERED_LIST_KEYS = new Set(['sessions', 'agenda', 'meals'])

/**
 * Names the checklist after the verb its keys actually share, so the heading
 * says something. A section whose booleans are all `requiresX` reads
 * "Required", all `hasX` reads "Provided" — and a mixed set falls back to the
 * neutral "Included". A flat "Requirements" heading under a section already
 * titled "…requirements" tells the reader nothing.
 */
function requirementsLabel(keys: readonly string[]): string {
  const prefixes = new Set(
    keys.map((key) => /^(requires|has|is|prefers)/i.exec(key)?.[1]?.toLowerCase()),
  )
  if (prefixes.size !== 1) return 'Included'
  const [prefix] = [...prefixes]
  if (prefix === 'requires') return 'Required'
  if (prefix === 'has') return 'Provided'
  // `isX` describes the section's own state (isConfirmed, isInclusiveOfVat)
  // rather than something supplied, so it reads as "Status", not "Provided".
  if (prefix === 'is') return 'Status'
  if (prefix === 'prefers') return 'Preferences'
  return 'Included'
}

/** True for strings that represent a date or number rather than prose. */
function isFormattableString(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  return (
    trimmed !== '' &&
    (ISO_DATE_LIKE_PATTERN.test(trimmed) || NUMERIC_PATTERN.test(trimmed))
  )
}

/**
 * Renders a scalar with the application's shared date and number rules, so a
 * capacity reads "1,200" and a date "Jan 15, 2027" rather than raw values.
 */
function formatScalarValue(value: unknown): string {
  if (typeof value === 'number') return formatNumber(value)
  const trimmed = String(value).trim()
  if (ISO_DATE_LIKE_PATTERN.test(trimmed)) {
    const isoDate = trimmed.slice(0, 10)
    return formatDateRange(isoDate, isoDate)
  }
  const numeric = Number(trimmed)
  return Number.isFinite(numeric) ? formatNumber(numeric) : trimmed
}

/** Narrative fields read as prose and are given the full card width. */
function isNarrative(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  return (
    trimmed !== '' &&
    !ISO_DATE_LIKE_PATTERN.test(trimmed) &&
    !NUMERIC_PATTERN.test(trimmed)
  )
}

/** List fields render as chips when their entries are short labels. */
function stringList(value: unknown): readonly string[] | null {
  if (!Array.isArray(value)) return null
  const entries = value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item !== '')
  return entries.length === value.length && entries.length > 0 ? entries : null
}

/**
 * A yes/no requirement rendered as a checklist row rather than the word "Yes".
 * Met requirements carry an accent check; unmet ones stay muted with a dash, so
 * a planner can scan what the event needs without reading every label.
 */
function RequirementRow({
  label,
  met,
}: {
  readonly label: string
  readonly met: boolean
}) {
  return (
    <li className='flex items-center gap-2.5'>
      <Icon
        className={cn('shrink-0', met ? 'text-primary' : 'text-foreground-muted')}
        name={met ? 'CheckCircle2' : 'Circle'}
        provider='lucide'
        size={14}
      />
      <span className={cn('text-sm', met ? 'text-foreground' : 'text-foreground-muted')}>
        {label}
      </span>
    </li>
  )
}

/**
 * The default card presentation for an extracted brief section.
 *
 * Most sections share one shape — a handful of yes/no requirements plus a
 * notes field and the odd list — and the generic ruled field list rendered all
 * of it identically: every boolean became a label row and the bare word "Yes",
 * which is the weakest possible presentation for what is really a checklist.
 * This card sorts fields by runtime type instead: booleans become a scannable
 * requirements checklist, string arrays become chips, and narrative text keeps
 * the full reading width.
 *
 * It is deliberately generic rather than one component per section — the
 * bespoke views (identity, objectives, stakeholders, audience) exist because
 * those sections have genuinely distinct semantics; everything else is served
 * better by one consistent presentation.
 */
export function SectionUnderstandingCard({
  value,
}: SectionUnderstandingCardProperties) {
  const entries = Object.entries(value).filter(([, fieldValue]) =>
    hasValue(fieldValue),
  )

  if (entries.length === 0) {
    return <p className='text-sm text-foreground-muted'>Not captured in the brief.</p>
  }

  /*
   * `hasValue` treats `false` as absent (it is falsy), so unmet requirements
   * are read from the raw object rather than the filtered entries — otherwise
   * the checklist would only ever show the boxes that are ticked, hiding what
   * the event does *not* need.
   */
  const requirements = Object.entries(value).filter(
    ([, fieldValue]) => typeof fieldValue === 'boolean',
  )
  const chips = entries.filter(([, fieldValue]) => stringList(fieldValue))
  const narratives = entries.filter(([, fieldValue]) => isNarrative(fieldValue))

  /*
   * Scalars — numbers, dates, numeric strings — are facts too. They were
   * previously excluded because `facts` drew only from the string narratives,
   * so a value like `capacity: 1200` fell through to the leftover bucket and
   * rendered full-width beneath the grid, visibly breaking the row it belonged
   * in. They are formatted here so the grid still shows "1,200" and
   * "Jan 15, 2027" rather than raw values.
   */
  const scalars: [string, string][] = entries
    .filter(
      ([key, fieldValue]) =>
        !ORDERED_LIST_KEYS.has(key) &&
        (typeof fieldValue === 'number' || isFormattableString(fieldValue)),
    )
    .map(([key, fieldValue]) => [key, formatScalarValue(fieldValue)])

  /*
   * Narrative fields split by length: a short value is a glanceable fact that
   * pairs well in a grid, while anything longer is prose that needs the full
   * reading width.
   */
  const facts: [string, string][] = [
    ...narratives
      .filter(
        ([, fieldValue]) => (fieldValue as string).length <= SHORT_VALUE_LENGTH,
      )
      .map(([key, fieldValue]) => [key, fieldValue as string] as [string, string]),
    ...scalars,
  ]
  const prose = narratives.filter(
    ([, fieldValue]) => (fieldValue as string).length > SHORT_VALUE_LENGTH,
  )

  // Every key rendered above, so the leftover bucket below never repeats one.
  // Scalars belong here too: omitting them rendered a value like `capacity`
  // twice — once in the fact grid and again full-width underneath it.
  const handled = new Set([
    ...requirements.map(([key]) => key),
    ...chips.map(([key]) => key),
    ...narratives.map(([key]) => key),
    ...scalars.map(([key]) => key),
  ])
  const remaining = Object.fromEntries(
    entries.filter(([key]) => !handled.has(key)),
  )
  const hasRemaining = Object.values(remaining).some(hasValue)

  return (
    /*
      No outer card wrapper: the sub-sections below stand directly on the page,
      grouped by the section heading the document already renders.

      The vertical gap here stays larger than the 2-unit gap between cards
      *within* a sub-section, so the spacing still says which cards belong
      together — but only by one step. A wider gap left the groups looking
      unrelated rather than like parts of one section.
    */
    <div className='space-y-4'>
        {requirements.length > 0 ? (
          <Card className='gap-0 px-4 py-3.5'>
            <p className='mb-2.5 text-xs font-medium text-foreground-muted'>
              {requirementsLabel(requirements.map(([key]) => key))}
            </p>
            <ul className='m-0 grid gap-2 p-0 sm:grid-cols-2'>
              {requirements.map(([key, fieldValue]) => (
                <RequirementRow
                  key={key}
                  label={requirementLabel(key)}
                  met={fieldValue === true}
                />
              ))}
            </ul>
          </Card>
        ) : null}

        {chips.map(([key, fieldValue]) => {
          const items = stringList(fieldValue) ?? []
          const ordered = ORDERED_LIST_KEYS.has(key)
          return (
            <div key={key}>
              <p className='mb-2.5 text-xs font-medium text-foreground-muted'>
                {fieldLabel(key)} ({items.length})
              </p>
              {/*
                Numbers appear only where sequence is real (see
                ORDERED_LIST_KEYS) — a running order a planner can point at.
                For an unordered set like speakers or spaces an index would
                imply a ranking that does not exist, so those entries carry no
                marker; the card border alone already separates them.
              */}
              <div className='grid gap-2 sm:grid-cols-2' role='list'>
                {items.map((item, index) => (
                  <Card
                    className='flex-row gap-3 px-3 py-2.5'
                    key={item}
                    role='listitem'
                  >
                    {ordered ? (
                      <span className='shrink-0 text-xs font-medium tabular-nums text-primary'>
                        {String(index + 1).padStart(2, '0')}
                      </span>
                    ) : (
                      <span
                        aria-hidden='true'
                        className='mt-2 size-1.5 shrink-0 rounded-full bg-primary'
                      />
                    )}
                    <span className='text-sm leading-relaxed text-foreground'>
                      {item}
                    </span>
                  </Card>
                ))}
              </div>
            </div>
          )
        })}

        {/*
          One card per short fact ("One day", "08:00"). A fact is a
          self-contained label/value pair rather than a member of a set, so each
          stands alone. Long prose keeps the full reading width below, since a
          paragraph squeezed into a half column is harder to read.
        */}
        {facts.length > 0 ? (
          <dl className='m-0 grid gap-3 sm:grid-cols-2'>
            {facts.map(([key, fieldValue]) => (
              <Card className='gap-0 px-4 py-3.5' key={key}>
                <dt className='mb-0.5 text-xs font-medium text-foreground-muted'>
                  {fieldLabel(key)}
                </dt>
                <dd className='m-0 text-sm leading-relaxed text-foreground'>
                  {fieldValue as string}
                </dd>
              </Card>
            ))}
          </dl>
        ) : null}

        {prose.map(([key, fieldValue]) => (
          <Card className='gap-0 px-4 py-3.5' key={key}>
            <p className='mb-1.5 text-xs font-medium text-foreground-muted'>
              {fieldLabel(key)}
            </p>
            <p className='m-0 text-sm leading-relaxed text-foreground'>
              {fieldValue as string}
            </p>
          </Card>
        ))}

        {/*
          Anything left over — nested objects, mixed arrays — falls through to
          the shared list. `stacked`, not `two-column`: the two-column layout
          draws a bottom rule under every field, which inside a card renders as
          an orphaned line with nothing beneath it.
        */}
        {hasRemaining ? (
          <Card className='gap-0 px-4 py-3.5'>
            <UnderstandingFieldList layout='stacked' value={remaining} />
          </Card>
        ) : null}
    </div>
  )
}
