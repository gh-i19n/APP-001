'use client'

import { Badge } from '@eventorch/ui/components/badge'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { UnderstandingFieldList, hasValue } from './understanding-field-list'

interface StakeholdersUnderstandingViewProperties {
  /**
   * Stakeholders arrive from the extractor as untyped bags rather than a fixed
   * schema, so this view reads the fields it knows how to feature and hands
   * everything else to the generic field list instead of dropping it.
   */
  readonly stakeholders: readonly Record<string, unknown>[]
}

/**
 * Field keys promoted into the card header. They are pulled out of the detail
 * grid so the header can carry the stakeholder's identity while the body keeps
 * only the supporting narrative (involvement, notes, and any unexpected keys).
 */
const ROLE_KEYS = ['role', 'name', 'title', 'stakeholderRole'] as const
const ORGANISATION_KEYS = [
  'organisation',
  'organization',
  'company',
  'org',
] as const
const DECISION_MAKER_KEYS = ['isDecisionMaker', 'decisionMaker'] as const

/**
 * Returns the first key in `keys` that holds usable content, letting the view
 * tolerate the naming drift between extractor versions (role vs. name,
 * organisation vs. organization) without a hardcoded assumption.
 */
function firstPresentKey(
  stakeholder: Record<string, unknown>,
  keys: readonly string[],
): string | null {
  return keys.find((key) => hasValue(stakeholder[key])) ?? null
}

/** Reads a promoted header field as a display string, if it is one. */
function headerText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
}

/**
 * Interprets the decision-maker flag. The extractor may emit a real boolean or
 * a string ("Yes"/"true"), so both are normalised here rather than rendering a
 * raw "Yes" cell that reads as just another attribute.
 */
function isDecisionMaker(value: unknown): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase()
    return normalized === 'yes' || normalized === 'true'
  }
  return false
}

/** Groups each stakeholder's identity and involvement in a compact list. */
export function StakeholdersUnderstandingView({
  stakeholders,
}: StakeholdersUnderstandingViewProperties) {
  const entries = stakeholders.filter((stakeholder) => hasValue(stakeholder))

  if (entries.length === 0) {
    return (
      <p className='text-sm text-foreground-muted'>
        Not captured in the brief.
      </p>
    )
  }

  return (
    <ul className='m-0 grid gap-3 p-0 sm:grid-cols-2'>
      {entries.map((stakeholder, index) => {
        const roleKey = firstPresentKey(stakeholder, ROLE_KEYS)
        const organisationKey = firstPresentKey(stakeholder, ORGANISATION_KEYS)
        const decisionMakerKey = firstPresentKey(
          stakeholder,
          DECISION_MAKER_KEYS,
        )

        const role = roleKey ? headerText(stakeholder[roleKey]) : null
        const organisation = organisationKey
          ? headerText(stakeholder[organisationKey])
          : null
        const decides = decisionMakerKey
          ? isDecisionMaker(stakeholder[decisionMakerKey])
          : false

        // Whatever the header didn't promote still belongs in the body, so
        // unexpected extractor fields stay visible instead of disappearing.
        const promotedKeys = new Set(
          [
            role ? roleKey : null,
            organisation ? organisationKey : null,
            decisionMakerKey,
          ].filter((key): key is string => key !== null),
        )
        const detail = Object.fromEntries(
          Object.entries(stakeholder).filter(([key]) => !promotedKeys.has(key)),
        )
        const hasDetail = Object.values(detail).some(hasValue)

        return (
          <li
            className='rounded-lg bg-surface-subtle p-4'
            key={`${role ?? 'stakeholder'}-${index}`}
          >
            <div className='flex flex-wrap items-start justify-between gap-2'>
              <div className='min-w-0'>
                <p className='m-0 text-sm font-semibold text-foreground'>
                  {role ?? `Stakeholder ${index + 1}`}
                </p>
                {organisation ? (
                  <p className='m-0 text-xs text-foreground-muted'>
                    {organisation}
                  </p>
                ) : null}
              </div>
              {decides ? (
                <Badge className='gap-1.5 px-3' variant='primary'>
                  <Icon name='TickCircle' size={12} />
                  Decision maker
                </Badge>
              ) : null}
            </div>
            {hasDetail ? (
              <div className='mt-3'>
                <UnderstandingFieldList layout='stacked' value={detail} />
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
