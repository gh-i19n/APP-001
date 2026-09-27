'use client'

import { cn } from '@eventorch/ui/lib/utils'
import {
  InlineNotice,
  InlineNoticeDescription,
} from '@eventorch/ui/components/inline-notice'
import { MainButton } from '@eventorch/ui/lib/button/index'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import Link from 'next/link'
import { useEffect, useRef } from 'react'
import type { AssumptionEntry } from './assumption-review-list'
import { useNoticeDockStore } from '../../stores/notice-dock-store'
import {
  contradictionSummary,
  isBriefDriftContradiction,
  type ContradictionEntry,
} from './brief-understanding-contradiction'

interface UnderstandingActionCardProps {
  readonly assumptionsNeedingReview: readonly AssumptionEntry[]
  readonly contradictions: readonly ContradictionEntry[]
  readonly onAcknowledgeAssumption?: (entry: AssumptionEntry) => void
  readonly acknowledgingAssumption?: boolean
  readonly onDismissContradiction?: (entry: ContradictionEntry) => void
  readonly dismissingContradiction?: boolean
  /** True when at least one contradiction is tied to a re-uploaded brief and must be resolved in the Brief contradictions view rather than dismissed inline. */
  readonly hasRemainingBriefDriftContradiction?: boolean
  readonly eventId?: string
  readonly clarificationQuestionsContent?: React.ReactNode
  /**
   * Pre-redesign, assumptions/contradictions were their own chapter with a
   * manual "Confirm chapter" button like every other chapter. Now that it's
   * this standalone strip, there's no button left to click — so the moment
   * this card goes all-clear, it confirms that chapter on the planner's
   * behalf instead of leaving the gate permanently unconfirmable.
   */
  readonly onAutoConfirmChapter?: () => void
  readonly alreadyConfirmed?: boolean
  readonly autoConfirmFailed?: boolean
  /**
   * Planner workspace only: the brief-drift banner announces to the sidebar
   * dock instead of rendering inline. Defaults off so the portal (which has
   * no dock) keeps the inline banner.
   */
  readonly dockedBriefNotice?: boolean
}

interface ActionRow {
  readonly key: string
  readonly title: string
  readonly detail: string | null
  readonly action: { label: string; onClick: () => void } | null
}

/** Displays unresolved brief contradictions above the chapters. */
export function UnderstandingActionCard({
  assumptionsNeedingReview,
  contradictions,
  onAcknowledgeAssumption,
  acknowledgingAssumption,
  onDismissContradiction,
  dismissingContradiction,
  hasRemainingBriefDriftContradiction,
  eventId,
  clarificationQuestionsContent,
  onAutoConfirmChapter,
  alreadyConfirmed,
  autoConfirmFailed,
  dockedBriefNotice = false,
}: UnderstandingActionCardProps) {
  const allClear =
    assumptionsNeedingReview.length === 0 && contradictions.length === 0
  const attemptedConfirmation = useRef(false)
  const notifyNotice = useNoticeDockStore((state) => state.notify)
  const dismissNotice = useNoticeDockStore((state) => state.dismiss)
  const briefDriftCount = hasRemainingBriefDriftContradiction
    ? contradictions.filter(isBriefDriftContradiction).length
    : 0
  const briefNoticeKey = `brief-questions-${eventId ?? 'workspace'}`
  // The dock owns this announcement in the planner: notify while the
  // condition holds, retract when it clears or the card unmounts. The gate
  // itself keeps enforcing (badge counts, blocked Big Idea) regardless.
  useEffect(() => {
    if (!dockedBriefNotice) return
    if (eventId && briefDriftCount > 0) {
      notifyNotice({
        key: briefNoticeKey,
        tone: 'warn',
        title: `${briefDriftCount} brief contradiction${briefDriftCount === 1 ? '' : 's'} need attention`,
        description:
          'Resolve them in Brief contradictions before the Brief can move to Big Idea.',
        href: `/events/${eventId}/concept/open-questions`,
        hrefLabel: 'Brief contradictions',
      })
    } else {
      dismissNotice(briefNoticeKey)
    }
    return () => {
      dismissNotice(briefNoticeKey)
    }
  }, [
    dockedBriefNotice,
    eventId,
    briefDriftCount,
    briefNoticeKey,
    notifyNotice,
    dismissNotice,
  ])
  // Silently close the gate the moment it goes all-clear — no manual
  // "Confirm chapter" click, since there's no button left to click for it.
  useEffect(() => {
    if (!allClear || alreadyConfirmed) {
      attemptedConfirmation.current = false
      return
    }
    if (!attemptedConfirmation.current && onAutoConfirmChapter) {
      attemptedConfirmation.current = true
      onAutoConfirmChapter()
    }
  }, [allClear, alreadyConfirmed, onAutoConfirmChapter])

  if (allClear) {
    return (
      <>
        {autoConfirmFailed && !alreadyConfirmed ? (
          <InlineNotice
            title='Brief contradiction check could not be saved'
            tone='warn'
          >
            <div className={cn('flex flex-wrap items-center gap-3')}>
              <span>Try again before sharing the brief.</span>
              <MainButton
                isDisabled={!onAutoConfirmChapter}
                onClick={onAutoConfirmChapter}
                size='sm'
                type='button'
                variant='outline'
              >
                Retry
              </MainButton>
            </div>
          </InlineNotice>
        ) : null}
        {clarificationQuestionsContent}
      </>
    )
  }

  const briefQuestions = contradictions.filter(isBriefDriftContradiction)
  const rows: ActionRow[] = [
    ...contradictions
      .filter((entry) => !isBriefDriftContradiction(entry))
      .map((entry, index) => ({
        key: `contradiction-${index}`,
        title: contradictionSummary(entry),
        detail: null,
        action: onDismissContradiction
          ? {
              label: 'Resolved',
              onClick: () => onDismissContradiction(entry),
            }
          : null,
      })),
    ...assumptionsNeedingReview.map((entry, index) => ({
      key: `assumption-${index}`,
      title: entry.assumption,
      detail: entry.basis,
      action: onAcknowledgeAssumption
        ? {
            label: 'Acknowledge',
            onClick: () => onAcknowledgeAssumption(entry),
          }
        : null,
    })),
  ]

  return (
    <div className={cn('mb-10 space-y-4')}>
      {eventId &&
      !dockedBriefNotice &&
      hasRemainingBriefDriftContradiction &&
      briefQuestions.length > 0 ? (
        <InlineNotice
          icon={<Icon name='User' size={14} />}
          title={`${briefQuestions.length} brief contradiction${briefQuestions.length === 1 ? '' : 's'} need attention`}
          tone='warn'
        >
          <InlineNoticeDescription className={cn('mt-1')}>
            Resolve these contradictions in{' '}
            <Link
              className={cn(
                'font-medium text-warning underline-offset-4 hover:underline',
              )}
              href={`/events/${eventId}/concept/open-questions`}
            >
              Brief contradictions
            </Link>{' '}
            before the Brief can move to Big Idea.
          </InlineNoticeDescription>
        </InlineNotice>
      ) : null}

      {rows.length > 0 ? (
        <InlineNotice className={cn('py-4')} tone='warn'>
          <div className={cn('mb-2 flex items-start gap-3')}>
            <Icon
              className={cn('mt-0.5 shrink-0 text-warning')}
              name='Danger'
              size={16}
            />
            <h3 className={cn('m-0 text-sm font-semibold text-foreground')}>
              Needs your confirmation before this can move to Big Idea
            </h3>
          </div>
          <div>
            {rows.map((row) => (
              <div
                className={cn(
                  'flex items-center justify-between gap-4 rounded-lg bg-surface-subtle p-3',
                )}
                key={row.key}
              >
                <div className={cn('min-w-0 text-sm text-foreground')}>
                  {row.title}
                  {row.detail ? (
                    <span className={cn('block text-xs text-foreground-muted')}>
                      {row.detail}
                    </span>
                  ) : null}
                </div>
                {row.action ? (
                  <MainButton
                    className={cn('shrink-0')}
                    isDisabled={
                      dismissingContradiction || acknowledgingAssumption
                    }
                    onClick={row.action.onClick}
                    size='default'
                    type='button'
                    variant='primary'
                  >
                    {row.action.label}
                  </MainButton>
                ) : null}
              </div>
            ))}
          </div>
        </InlineNotice>
      ) : null}

      {clarificationQuestionsContent ? clarificationQuestionsContent : null}
    </div>
  )
}
