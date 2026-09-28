'use client'

import { cn } from '@eventorch/ui/lib/utils'
import {
  InlineNotice,
  InlineNoticeDescription,
} from '@eventorch/ui/components/inline-notice'
import { MainButton } from '@eventorch/ui/lib/button/index'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import Link from 'next/link'
import { useEffect } from 'react'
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
  /** Confirms the review chapter when the viewer has approval permission. */
  readonly onConfirmReview?: () => void
  readonly confirmingReview?: boolean
  readonly alreadyConfirmed?: boolean
  readonly confirmationFailed?: boolean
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

/** Presents contradiction resolution and flagged-detail review as separate workflows. */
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
  onConfirmReview,
  confirmingReview,
  alreadyConfirmed,
  confirmationFailed,
  dockedBriefNotice = false,
}: UnderstandingActionCardProps) {
  const allClear = assumptionsNeedingReview.length === 0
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
  if (allClear) {
    return (
      <>
        {dockedBriefNotice && alreadyConfirmed ? (
          <InlineNotice title='Brief review confirmed' tone='ok'>
            The review notes have been handled and this check is confirmed.
          </InlineNotice>
        ) : null}
        {dockedBriefNotice && !alreadyConfirmed ? (
          <InlineNotice
            className={cn('items-center')}
            title={
              <div className={cn('flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between')}>
                <div className={cn('min-w-0')}>
                  <div>
                    {confirmationFailed
                      ? 'Could not confirm the brief review'
                      : onConfirmReview
                        ? 'Review items handled'
                        : 'Review items handled; approval is still needed'}
                  </div>
                  <p className={cn('m-0 mt-1 text-sm font-normal tracking-normal text-foreground-muted')}>
                    {confirmationFailed
                      ? 'Your review is not confirmed yet. Retry to save it.'
                      : onConfirmReview
                        ? 'Confirm this review before sending the brief to the client.'
                        : 'A plan approver can confirm this check after any pending brief changes have been reviewed.'}
                  </p>
                </div>
                {onConfirmReview ? (
                  <MainButton
                    className={cn('sm:ml-auto sm:shrink-0')}
                    isDisabled={confirmingReview}
                    onClick={onConfirmReview}
                    size='sm'
                    type='button'
                    variant='primary'
                  >
                    {confirmingReview
                      ? 'Saving confirmation'
                      : confirmationFailed
                        ? 'Retry confirmation'
                        : 'Confirm review'}
                  </MainButton>
                ) : null}
              </div>
            }
            tone={confirmationFailed ? 'warn' : 'neutral'}
          />
        ) : null}
        {contradictions.length > 0 && eventId ? (
          <InlineNotice
            title={`${contradictions.length} brief contradiction${contradictions.length === 1 ? '' : 's'} remain`}
            tone='warn'
          >
            Resolve these separately in{' '}
            <Link
              className={cn('font-medium text-warning underline-offset-4 hover:underline')}
              href={`/events/${eventId}/concept/open-questions`}
            >
              Brief contradictions
            </Link>
            .
          </InlineNotice>
        ) : null}
        {clarificationQuestionsContent}
      </>
    )
  }

  const briefQuestions = contradictions.filter(isBriefDriftContradiction)
  const contradictionRows: ActionRow[] = contradictions
    .filter((entry) => !isBriefDriftContradiction(entry))
    .map((entry, index) => ({
        key: `contradiction-${index}`,
        title: contradictionSummary(entry),
        detail: null,
        action: onDismissContradiction
          ? {
              label: 'Dismiss conflict',
              onClick: () => onDismissContradiction(entry),
            }
          : null,
      }))
  const assumptionRows: ActionRow[] = assumptionsNeedingReview
    .filter((entry) => entry.fieldPath && entry.proposedValue)
    .map((entry, index) => ({
      key: `assumption-${index}`,
      title: entry.assumption,
      detail: entry.basis,
      action: onAcknowledgeAssumption
        ? {
            label: 'Acknowledge',
            onClick: () => onAcknowledgeAssumption(entry),
          }
        : null,
    }))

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

      {contradictionRows.length > 0 ? (
        <InlineNotice className={cn('py-4')} title='Brief contradictions' tone='warn'>
          <div className={cn('space-y-2')}>
            {contradictionRows.map((row) => (
              <div
                className={cn('flex flex-col gap-3 rounded-lg bg-surface-subtle p-3 sm:flex-row sm:items-center sm:justify-between')}
                key={row.key}
              >
                <div className={cn('min-w-0 text-sm text-foreground')}>{row.title}</div>
                {row.action ? (
                  <MainButton
                    className={cn('self-start sm:shrink-0')}
                    isDisabled={dismissingContradiction || acknowledgingAssumption}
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

      {assumptionRows.length > 0 ? (
        <InlineNotice className={cn('py-4')} tone='warn'>
          <div className={cn('mb-2 flex items-start gap-3')}>
            <Icon
              className={cn('mt-0.5 shrink-0 text-warning')}
              name='Danger'
              size={16}
            />
            <h3 className={cn('m-0 text-sm font-semibold text-foreground')}>
              Review flagged details
            </h3>
          </div>
          <div>
            {assumptionRows.map((row) => (
              <div
                className={cn(
                  'flex flex-col gap-3 rounded-lg bg-surface-subtle p-3 sm:flex-row sm:items-center sm:justify-between',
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
                    className={cn('self-start sm:shrink-0')}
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
