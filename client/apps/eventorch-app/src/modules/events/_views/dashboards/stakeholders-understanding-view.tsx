'use client'

import { Badge } from '@eventorch/ui/components/badge'
import { Card, CardContent, CardHeader } from '@eventorch/ui/components/card'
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

/**
 * Presents each stakeholder as its own bordered card so one person's details
 * cannot visually run into the next. This is a deliberate departure from the
 * flat ruled document used elsewhere in the brief: the stakeholder list is a
 * collection of distinct people, and the shared UnderstandingFieldList grid
 * gave no clear boundary between one entry and the following one.
 *
 * The card header carries identity (role, organisation, decision-maker status)
 * and the body carries the remaining detail, so a planner scanning the section
 * can tell at a glance who is involved and who can actually approve.
 */
export function StakeholdersUnderstandingView({
  stakeholders,
}: StakeholdersUnderstandingViewProperties) {
  const entries = stakeholders.filter((stakeholder) => hasValue(stakeholder))

  if (entries.length === 0) {
    return <p className='text-sm text-foreground-muted'>Not captured in the brief.</p>
  }

  return (
    <div className='space-y-4'>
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
          <Card
            className='gap-0 py-0'
            key={`${role ?? 'stakeholder'}-${index}`}
          >
            {/*
              CardHeader is a grid by default, which would stack the badge
              under the role — `!flex` overrides that so identity and status
              sit on one row, with the badge pushed to the trailing edge.
            */}
            <CardHeader className='flex! flex-row flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border px-5 py-4'>
              <div className='min-w-0'>
                <p className='m-0 text-sm font-semibold text-foreground'>
                  {role ?? `Stakeholder ${index + 1}`}
                </p>
                {organisation ? (
                  <p className='m-0 text-xs text-foreground-muted'>{organisation}</p>
                ) : null}
              </div>
              {decides ? (
                <Badge className='gap-1.5 px-3' variant='primary'>
                  <Icon name='CheckCircle2' provider='lucide' size={12} />
                  Decision maker
                </Badge>
              ) : null}
            </CardHeader>
            {/*
              The stacked layout below is deliberate: the card border already
              groups these fields, so the two-column variant's per-field bottom
              rules and half-width columns would add a stray rule and
              needlessly narrow the involvement prose.
            */}
            {hasDetail ? (
              <CardContent className='px-5 py-4'>
                <UnderstandingFieldList layout='stacked' value={detail} />
              </CardContent>
            ) : null}
          </Card>
        )
      })}
    </div>
  )
}
