'use client'

import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import { EmptyState } from '@eventorch/ui/components/empty-state'
import { AppDialog } from '@eventorch/ui/components/app-dialog'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@eventorch/ui/components/accordion'
import { MainButton } from '@eventorch/ui/lib/button/index'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import type { AnyIconName } from '@eventorch/ui/lib/icons/types'
import { cn } from '@eventorch/ui/lib/utils'
import { Progress } from '@eventorch/ui/components/progress'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { feedback } from '@/lib/tools/feedback'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@eventorch/ui/components/dropdown-menu'
import { ShareForReviewFlow } from '../dashboards/share-for-review-flow'
import type {
  EventBigIdea,
  EventBigIdeaExperiencePrinciple,
  BigIdeaStatus,
} from '../../types/corporate-planning'
import {
  BigIdeaSummaryEditor,
  BigIdeaStrategicFoundationEditor,
  BigIdeaAudienceEditor,
  BigIdeaApplicationGuideEditor,
  BigIdeaVisualDirectionEditor,
} from './big-idea-editors'
import {
  useBriefAttempt,
  useBigIdea,
  useBriefUnderstanding,
  useGenerateBigIdeaMutation,
  useRegenerateBigIdeaSectionMutation,
  useExportBigIdeaMutation,
  usePlanningDashboardSnapshotByEvent,
  useCreateBigIdeaReviewLinkMutation,
  useRetryBigIdeaReviewDeliveryMutation,
  useBigIdeaReviewStatus,
  useObjectives,
  usePlanningIssues,
} from '../../hooks/use-corporate-plan'
import type { ClientContact } from '../../types/corporate-planning'
import { useEventAuthorization } from '../../hooks/use-planner-event'
import { canEventAction } from '../../lib/event-authorization'
import { countUnsettledBriefQuestions } from '../../lib/brief-questions'

// ---- shared primitives ----

/** Labels one supporting idea field without competing with its content. */
function SectionLabel({ children }: { readonly children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'mb-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted',
      )}
    >
      {children}
    </div>
  )
}

/** Renders narrative strategy copy with the dossier's shared reading style. */
function BodyText({
  children,
  className,
}: {
  readonly children: React.ReactNode
  readonly className?: string
}) {
  return (
    <p
      className={cn(
        'text-sm leading-relaxed text-foreground m-0',
        className ?? '',
      )}
    >
      {children}
    </p>
  )
}

/** Presents one label-value pair in a scannable strategy definition list. */
function FieldRow({
  label,
  text,
}: {
  readonly label: string
  readonly text: string | null | undefined
}) {
  if (!text) return null
  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-1.5 border-t border-border py-3 first:border-t-0 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4',
      )}
    >
      <span
        className={cn(
          'pt-0.5 text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted',
        )}
      >
        {label}
      </span>
      <span className={cn('text-sm leading-relaxed text-foreground-muted')}>
        {text}
      </span>
    </div>
  )
}

/** Converts the Big Idea lifecycle state into quiet semantic status text. */
function StatusBadge({ status }: { readonly status: BigIdeaStatus | null }) {
  if (!status) return null
  const map: Record<
    BigIdeaStatus,
    { label: string; cls: string; icon: AnyIconName }
  > = {
    GENERATED: {
      label: 'Generated',
      cls: 'text-primary',
      icon: 'MagicStar',
    },
    UNDER_REVIEW: {
      label: 'Under Review',
      cls: 'text-warning',
      icon: 'Clock',
    },
    APPROVED: {
      label: 'Approved',
      cls: 'text-success',
      icon: 'TickCircle',
    },
    CHANGES_REQUESTED: {
      label: 'Changes Requested',
      cls: 'text-warning',
      icon: 'Danger',
    },
  }
  const { label, cls, icon } = map[status]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-semibold',
        cls,
      )}
    >
      <Icon name={icon} size={13} />
      {label}
    </span>
  )
}

/** Presents persistent review state as toolbar metadata rather than an alert. */
function ReviewStateSummary({
  description,
  icon,
  title,
  tone,
}: {
  readonly description: string
  readonly icon: AnyIconName
  readonly title: string
  readonly tone: 'success' | 'warning' | 'info'
}) {
  return (
    <div className={cn('flex min-w-0 items-start gap-3')}>
      <Icon
        className={cn(
          'mt-0.5',
          tone === 'success' ? 'text-success' : tone === 'info' ? 'text-info-blue' : 'text-warning',
        )}
        name={icon}
        size={16}
      />
      <div className={cn('min-w-0')}>
        <p className={cn('m-0 text-sm font-semibold text-foreground')}>
          {title}
        </p>
        <p
          className={cn(
            'm-0 mt-1 text-xs leading-relaxed text-foreground-muted',
          )}
        >
          {description}
        </p>
      </div>
    </div>
  )
}

/**
 * Owns the client-approval area, including current review evidence and the
 * repository-standard guided dispatch journey for sending the idea externally.
 */
function BigIdeaReviewPanel({
  planId,
  bigIdeaStatus,
  clientContacts,
  eventId,
  conceptLocked = false,
  canShare = false,
}: {
  readonly planId?: string
  readonly bigIdeaStatus: BigIdeaStatus | null
  readonly clientContacts?: ReadonlyArray<ClientContact>
  readonly eventId?: string
  readonly conceptLocked?: boolean
  readonly canShare?: boolean
}) {
  const reviewQuery = useBigIdeaReviewStatus(planId)
  const createReviewMutation = useCreateBigIdeaReviewLinkMutation(planId)
  const retryDeliveryMutation = useRetryBigIdeaReviewDeliveryMutation(planId)
  const review = reviewQuery.data
  const contacts = clientContacts ?? []
  const pendingRecipients =
    review?.recipients.filter(
      (recipient) => recipient.status === 'PENDING' && !recipient.expired
        && recipient.deliveryStatus === 'SENT',
    ) ?? []
  const failedRecipients = review?.recipients.filter(
    (recipient) => recipient.status === 'PENDING' && !recipient.expired
      && recipient.deliveryStatus !== 'SENT',
  ) ?? []
  const approvedCount = review?.recipients.filter(
    (recipient) => recipient.status === 'APPROVED',
  ).length ?? 0
  const changeRequests =
    review?.recipients.filter(
      (recipient) => recipient.status === 'CHANGES_REQUESTED',
    ) ?? []

  if (conceptLocked || bigIdeaStatus === 'APPROVED') {
    return (
      <InlineNotice
        icon={<Icon name='TickCircle' size={16} />}
        title={conceptLocked ? 'Concept approved and locked' : 'Big Idea approved'}
        tone='success'
      >
        {conceptLocked
          ? 'This direction is part of the signed Concept baseline.'
          : 'Client-approved direction. Regenerating starts a new approval cycle.'}
      </InlineNotice>
    )
  }

  if (reviewQuery.isLoading) {
    return (
      <div
        className={cn(
          'px-4 py-3 rounded-lg border border-border text-xs text-foreground-muted',
        )}
      >
        Loading review status...
      </div>
    )
  }

  if (reviewQuery.isError) {
    return <InlineNotice icon={<Icon name='Warning2' size={16} />} title='Review status is unavailable' tone='warning'>
      <div className='flex flex-wrap items-center gap-3'>
        <span>We could not verify whether a review is already active.</span>
        <MainButton onClick={() => void reviewQuery.refetch()} size='sm' type='button' variant='outline'>Retry</MainButton>
      </div>
    </InlineNotice>
  }

  const activeReview = bigIdeaStatus === 'UNDER_REVIEW' && review != null
  const expiredReview = activeReview && review.recipients.some(
    (recipient) => recipient.status === 'PENDING' && recipient.expired,
  )
  const updatedSinceReview = bigIdeaStatus === 'GENERATED' && review != null
    && review.recipients.some((recipient) => recipient.status === 'PENDING')
  const failedEmails = failedRecipients.map((recipient) => recipient.clientEmail)
    .filter((email): email is string => Boolean(email))

  return (
    <div className={cn('flex flex-col gap-4 rounded-lg bg-surface-subtle px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6')}>
      <div className='min-w-0 flex-1'>
      {expiredReview ? (
        <ReviewStateSummary
          description='A review link expired before every recipient responded. Send a new request to continue.'
          icon='Clock'
          title='Review request expired'
          tone='warning'
        />
      ) : failedRecipients.length > 0 && activeReview ? (
        <ReviewStateSummary
          description={`Delivery is unconfirmed for ${formatRecipientNames(failedRecipients)}. ${approvedCount} of ${review?.recipients.length ?? 0} approved.`}
          icon='Danger'
          title='Check review delivery'
          tone='warning'
        />
      ) : pendingRecipients.length > 0 && activeReview && changeRequests.length === 0 ? (
        <ReviewStateSummary
          description={`${approvedCount} of ${review?.recipients.length ?? 0} approved · Waiting for ${formatRecipientNames(pendingRecipients)}.`}
          icon='Info'
          title='Awaiting client review'
          tone='info'
        />
      ) : updatedSinceReview ? (
        <ReviewStateSummary
          description='The Big Idea changed after the last request. Pending responses can no longer be submitted.'
          icon='Refresh'
          title='Share the updated direction'
          tone='warning'
        />
      ) : null}
      {changeRequests.length > 0 ? (
        <InlineNotice
          icon={<Icon name='Warning2' size={14} />}
          title='Client changes requested'
          tone='warning'
        >
          <div className={cn('mt-2 space-y-2')}>
            {changeRequests.map((recipient) => (
              <div key={recipient.clientEmail ?? recipient.clientName}>
                <div className={cn('text-xs font-medium text-foreground')}>
                  {recipient.clientName || recipient.clientEmail}
                </div>
                {recipient.clientComment ? (
                  <p
                    className={cn(
                      'text-xs leading-normal text-foreground-muted m-0 mt-0.5',
                    )}
                  >
                    {recipient.clientComment}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </InlineNotice>
      ) : null}
      {!review || (!activeReview && !updatedSinceReview && changeRequests.length === 0) ? (
        <p className='m-0 text-sm text-foreground-muted'>
          {canShare ? 'Share this direction when it is ready for the client to approve.' : 'This direction has not been sent for client review.'}
        </p>
      ) : null}
      </div>
      {canShare ? <div className={cn('flex shrink-0 flex-col gap-2 sm:items-end')}>
        {failedEmails.length > 0 && activeReview && !expiredReview ? <MainButton
          isDisabled={retryDeliveryMutation.isPending}
          onClick={() => retryDeliveryMutation.mutate(
            { batchId: review?.batchId ?? '', clientEmails: failedEmails },
            {
              onSuccess: (result) => {
                if (result.failedRecipients.length > 0) feedback.error('Some invitations still could not be delivered.')
                else feedback.success('Invitations sent')
              },
              onError: (error) => feedback.error(error, 'Could not retry delivery.'),
            },
          )}
          size='sm' type='button' variant='outline'
        ><Icon name='Refresh' size={14} /> Retry undelivered invitations</MainButton> : null}
        {(!activeReview || expiredReview) ? (
        <ShareForReviewFlow
          clientContacts={contacts}
          disabled={!planId}
          decisionVerb='approve'
          eventId={eventId}
          isSending={createReviewMutation.isPending}
          onSend={(emails) => createReviewMutation.mutateAsync([...emails])}
          onRetryFailed={(batchId, emails) => retryDeliveryMutation.mutateAsync({ batchId, clientEmails: emails })}
          subjectDescription='Share the Big Idea with the client stakeholders responsible for approving the creative direction.'
          subjectNoun='Big Idea'
          triggerClassName={cn('w-full sm:w-auto')}
          triggerLabel={
            review
              ? 'Send new review request'
              : 'Share with client for approval'
          }
        />
        ) : null}
      </div> : null}
    </div>
  )
}

/** Formats review recipients into concise human-readable approval evidence. */
function formatRecipientNames(
  recipients: readonly {
    clientName: string | null
    clientEmail: string | null
  }[],
): string {
  return recipients
    .map((recipient) => recipient.clientName || recipient.clientEmail)
    .filter(Boolean)
    .join(', ')
}

// ---- expandable section wrapper ----

/**
 * A toggleable accordion panel used to group one part of the Big Idea (e.g.
 * "Audience", "Visual Direction") under a clickable header. When a
 * `sectionKey` and `planId` are supplied and the section isn't read-only, it
 * also renders a "Regenerate section" action that re-runs the AI generation
 * for just that part of the blueprint, without touching the rest.
 */
function CollapsibleSection({
  title,
  value,
  sectionKey,
  children,
  planId,
  regenerationDisabled = false,
  readOnly = false,
}: {
  readonly title: string
  readonly value: string
  readonly sectionKey?: string
  readonly children: React.ReactNode
  readonly planId?: string
  readonly regenerationDisabled?: boolean
  readonly readOnly?: boolean
}) {
  const regenMutation = useRegenerateBigIdeaSectionMutation(planId)
  const isPending = regenMutation.isPending
  const isError = regenMutation.isError

  return (
    <AccordionItem
      className={cn('overflow-hidden rounded-xl border border-border bg-surface')}
      value={value}
    >
      <AccordionTrigger
        bare
        className={cn(
          'w-full items-center justify-between px-5 py-5 text-left text-sm data-[state=open]:bg-primary-subtle/40 sm:px-6',
          '[&[data-state=open]_[data-section-chevron]]:rotate-90',
        )}
      >
        <span className={cn('text-sm font-medium text-foreground')}>
          {title}
        </span>
        <Icon
          name='ArrowRight2'
          size={14}
          className={cn(
            'text-foreground-muted transition-transform duration-300 ease-in-out',
          )}
          data-section-chevron=''
        />
      </AccordionTrigger>

      <AccordionContent className={cn('px-5 pb-6 pt-2 sm:px-6')}>
        <div className={cn(isPending && 'pointer-events-none opacity-50')}>
          {children}
          {sectionKey && planId && !readOnly && (
            <div className={cn('mt-5 flex justify-end')}>
              <MainButton
                type='button'
                variant='ghost'
                size='sm'
                isDisabled={isPending || regenerationDisabled}
                onClick={() => regenMutation.mutate(sectionKey)}
                className={cn(
                  'rounded-md text-xs font-medium shadow-none',
                  isPending || regenerationDisabled
                    ? 'cursor-not-allowed text-foreground-muted'
                    : isError
                      ? 'text-danger hover:bg-danger/8'
                      : 'text-foreground-muted hover:bg-surface-hover hover:text-foreground',
                )}
              >
                {isPending ? (
                  <span
                    className={cn(
                      'inline-block w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin',
                    )}
                  />
                ) : isError ? (
                  <Icon name='Danger' size={12} />
                ) : (
                  <Icon name='Refresh' size={12} />
                )}
                {isPending
                  ? 'Regenerating…'
                  : isError
                    ? 'Failed — retry'
                    : 'Regenerate section'}
              </MainButton>
            </div>
          )}
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}

// ---- executive summary ----

/**
 * Gives the creative proposition one dominant north-star surface, with its
 * business objective, theme, message, rationale, and optional edit controls.
 */
function ExecutiveSummaryCard({
  bigIdea,
  planId,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea
  readonly planId?: string
  readonly readOnly?: boolean
}) {
  return (
    <section className={cn('overflow-hidden rounded-2xl bg-surface border border-border')}>
      {/* The dark north-star field gives the proposition one unmistakable focal point. */}
      <div
        className={cn(
          'bg-inverse-surface px-5 pb-7 pt-6 text-inverse-foreground sm:px-8 sm:pb-9 sm:pt-8',
        )}
      >
        <div
          className={cn(
            'mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3',
          )}
        >
          <div className={cn('text-xs font-medium text-inverse-muted')}>
            Business Objective
          </div>
          <div className={cn('flex flex-wrap items-center gap-2')}>
            <StatusBadge status={bigIdea.status} />
            {bigIdea.version != null && (
              <span className={cn('text-xs text-inverse-muted')}>
                v{bigIdea.version}
              </span>
            )}
          </div>
        </div>
        <p
          className={cn(
            'm-0 max-w-3xl text-sm leading-relaxed text-inverse-muted',
          )}
        >
          {bigIdea.businessObjective}
        </p>

        {bigIdea.singleMindedProposition && (
          <div className={cn('mt-4 mb-1')}>
            <div
              className={cn('text-xs font-medium text-inverse-muted mb-1.5')}
            >
              Strategic Proposition
            </div>
            <p
              className={cn(
                'text-sm leading-normal text-inverse-muted/80 italic m-0',
              )}
            >
              {bigIdea.singleMindedProposition}
            </p>
          </div>
        )}

        <div
          className={cn(
            'mb-2 mt-8 text-xs font-semibold uppercase tracking-widest text-inverse-muted',
          )}
        >
          Creative proposition
        </div>
        {/* The creative proposition is the panel's serif display headline.
            Kept one step down the scale (2xl → 3xl) so it still reads as the
            hero line without a long proposition dominating the whole panel. */}
        <p
          className={cn(
            'm-0 max-w-4xl text-balance font-serif text-2xl leading-tight text-inverse-foreground sm:text-3xl',
          )}
        >
          {bigIdea.bigIdea}
        </p>
      </div>

      {/* Theme / tagline / rationale */}
      <div className={cn('bg-surface px-5 py-6 sm:px-8 sm:py-8')}>
        <div
          className={cn(
            'grid grid-cols-1 items-start gap-5 md:grid-cols-2 md:gap-8',
          )}
        >
          <div className={cn('min-w-0')}>
            <SectionLabel>Theme</SectionLabel>
            <div
              className={cn(
                'wrap-break-word text-xl font-medium leading-tight tracking-tight text-foreground sm:text-2xl',
              )}
            >
              {bigIdea.theme}
            </div>
            <div className={cn('text-xs text-primary mt-1 font-medium italic')}>
              {bigIdea.tagline}
            </div>
            {bigIdea.keyMessage && (
              <div
                className={cn(
                  'mt-3 max-w-xl text-xs leading-normal text-foreground-muted md:max-w-60',
                )}
              >
                {bigIdea.keyMessage}
              </div>
            )}
          </div>
          <div className={cn('rounded-xl bg-surface-subtle p-4 md:p-5')}>
            <SectionLabel>Rationale</SectionLabel>
            <BodyText>{bigIdea.rationale}</BodyText>
          </div>
        </div>
      </div>
      {planId && !readOnly ? (
        <div className={cn('px-5 pb-6 sm:px-8 sm:pb-8')}>
          <BigIdeaSummaryEditor planId={planId} bigIdea={bigIdea} />
        </div>
      ) : null}
    </section>
  )
}

// ---- strategic foundation ----

/** Connects the creative proposition back to its business and audience logic. */
function StrategicFoundationSection({
  bigIdea,
  planId,
  regenerationDisabled,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea
  readonly planId?: string
  readonly regenerationDisabled?: boolean
  readonly readOnly?: boolean
}) {
  const hasContent =
    bigIdea.businessContext ||
    bigIdea.strategicPriority ||
    bigIdea.strategicTension ||
    bigIdea.audienceInsight

  if (!hasContent) return null

  return (
    <CollapsibleSection
      title='Strategic Foundation'
      value='strategic-foundation'
      sectionKey='strategic-foundation'
      planId={planId}
      regenerationDisabled={regenerationDisabled}
      readOnly={readOnly}
    >
      <div className={cn('mt-1')}>
        <FieldRow label='Business Context' text={bigIdea.businessContext} />
        <FieldRow label='Strategic Priority' text={bigIdea.strategicPriority} />
        <FieldRow label='Strategic Tension' text={bigIdea.strategicTension} />
        <FieldRow label='Audience Insight' text={bigIdea.audienceInsight} />
        {bigIdea.organizationalRelevance && (
          <FieldRow
            label='Org Relevance'
            text={bigIdea.organizationalRelevance}
          />
        )}
        {bigIdea.distinctiveness && (
          <FieldRow label='Distinctiveness' text={bigIdea.distinctiveness} />
        )}
      </div>
      {planId && !readOnly ? (
        <div className={cn('mt-5')}>
          <BigIdeaStrategicFoundationEditor planId={planId} bigIdea={bigIdea} />
        </div>
      ) : null}
    </CollapsibleSection>
  )
}

// ---- audience section ----

/** Shows the audience and the intended think-feel-do transformation. */
function AudienceSection({
  bigIdea,
  planId,
  regenerationDisabled,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea
  readonly planId?: string
  readonly regenerationDisabled?: boolean
  readonly readOnly?: boolean
}) {
  const hasAudience =
    bigIdea.primaryAudience ||
    bigIdea.currentAudienceState ||
    bigIdea.desiredAudienceState
  const hasTransformation = bigIdea.audienceTransformation != null

  if (!hasAudience && !hasTransformation) return null

  const t = bigIdea.audienceTransformation

  return (
    <CollapsibleSection
      title='Audience'
      value='audience'
      sectionKey='audience'
      planId={planId}
      regenerationDisabled={regenerationDisabled}
      readOnly={readOnly}
    >
      <div className={cn('mt-1')}>
        <FieldRow label='Primary Audience' text={bigIdea.primaryAudience} />
        <FieldRow label='Current State' text={bigIdea.currentAudienceState} />
        <FieldRow label='Desired State' text={bigIdea.desiredAudienceState} />
      </div>
      {t && (
        <div className={cn('mt-4')}>
          <SectionLabel>Audience Transformation</SectionLabel>
          <div className={cn('overflow-hidden rounded-lg border border-border')}>
            <div
              className={cn(
                'hidden grid-cols-3 bg-surface-subtle px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted sm:grid',
              )}
            >
              <span>Dimension</span>
              <span>Before</span>
              <span>After</span>
            </div>
            {[
              { dim: 'Think', before: t.thinkBefore, after: t.thinkAfter },
              { dim: 'Feel', before: t.feelBefore, after: t.feelAfter },
              { dim: 'Do', before: t.doBefore, after: t.doAfter },
            ]
              .filter((r) => r.before || r.after)
              .map((row) => (
                <div
                  key={row.dim}
                  className={cn(
                    'grid grid-cols-1 gap-2 border-t border-border px-3 py-3 text-sm leading-relaxed sm:grid-cols-3 sm:gap-3 sm:px-4',
                  )}
                >
                  <span
                    className={cn(
                      'pt-0.5 text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted',
                    )}
                  >
                    {row.dim}
                  </span>
                  <span className={cn('text-foreground-muted')}>
                    <span
                      className={cn(
                        'mb-0.5 block text-xs font-medium text-foreground-muted sm:hidden',
                      )}
                    >
                      Before
                    </span>
                    {row.before ?? '—'}
                  </span>
                  <span className={cn('text-foreground')}>
                    <span
                      className={cn(
                        'mb-0.5 block text-xs font-medium text-foreground-muted sm:hidden',
                      )}
                    >
                      After
                    </span>
                    {row.after ?? '—'}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}
      {planId && !readOnly ? (
        <div className={cn('mt-5')}>
          <BigIdeaAudienceEditor planId={planId} bigIdea={bigIdea} />
        </div>
      ) : null}
    </CollapsibleSection>
  )
}

// ---- experience principles ----

/** Renders one experience principle as a compact, reusable planning card. */
function PrincipleCard({
  principle,
}: {
  readonly principle: EventBigIdeaExperiencePrinciple
}) {
  return (
    <div className={cn('flex flex-col gap-1.5 rounded-lg border border-border p-4')}>
      <div className={cn('text-sm font-semibold text-foreground')}>
        {principle.title}
      </div>
      {principle.description ? (
        <p className={cn('m-0 text-sm leading-relaxed text-foreground-muted')}>
          {principle.description}
        </p>
      ) : null}
      {principle.planningImplication ? (
        <div className={cn('mt-1 flex items-start gap-1.5')}>
          <Icon className={cn('mt-0.5 shrink-0 text-primary')} name='ChevronRight' size={11} />
          <span className={cn('text-xs text-primary')}>
            {principle.planningImplication}
          </span>
        </div>
      ) : null}
    </div>
  )
}

/** Lists the repeatable principles that translate strategy into event choices. */
function ExperiencePrinciplesSection({
  bigIdea,
  planId,
  regenerationDisabled,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea
  readonly planId?: string
  readonly regenerationDisabled?: boolean
  readonly readOnly?: boolean
}) {
  if (!bigIdea.experiencePrinciples?.length) return null

  return (
    <CollapsibleSection
      title='Experience Principles'
      value='experience-principles'
      sectionKey='experience-principles'
      planId={planId}
      regenerationDisabled={regenerationDisabled}
      readOnly={readOnly}
    >
      <div className={cn('mt-2 grid gap-2.5')}>
        {bigIdea.experiencePrinciples.map((p) => (
          <PrincipleCard key={p.title} principle={p} />
        ))}
      </div>
    </CollapsibleSection>
  )
}

// ---- application guide ----

type ApplicationCategory = {
  readonly label: string
  readonly key: keyof NonNullable<EventBigIdea['applicationGuide']>
}

const APP_CATEGORIES: readonly ApplicationCategory[] = [
  { label: 'Pre-event Communication', key: 'preEventCommunication' },
  { label: 'Arrival Moment', key: 'arrivalMoment' },
  { label: 'Opening Keynote', key: 'openingKeynote' },
  { label: 'Leadership Content', key: 'leadershipContent' },
  { label: 'Agenda Flow', key: 'agenda' },
  { label: 'Workshops', key: 'workshops' },
  { label: 'Networking', key: 'networking' },
  { label: 'Client Commitment', key: 'clientCommitment' },
  { label: 'Awards', key: 'awards' },
  { label: 'Visual Design', key: 'visualDesign' },
  { label: 'Closing Moment', key: 'closingMoment' },
  { label: 'Post-event Activation', key: 'postEvent' },
]

/** Shows where the idea should appear across the full event journey. */
function ApplicationGuideSection({
  bigIdea,
  planId,
  regenerationDisabled,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea
  readonly planId?: string
  readonly regenerationDisabled?: boolean
  readonly readOnly?: boolean
}) {
  const guide = bigIdea.applicationGuide
  if (!guide) return null

  const populated = APP_CATEGORIES.filter((c) => guide[c.key] != null)
  if (!populated.length) return null

  return (
    <CollapsibleSection
      title='Application Guide'
      value='application-guide'
      sectionKey='application-guide'
      planId={planId}
      regenerationDisabled={regenerationDisabled}
      readOnly={readOnly}
    >
      <div className={cn('mt-1')}>
        {populated.map((c) => (
          <FieldRow key={c.key} label={c.label} text={guide[c.key] as string} />
        ))}
      </div>
      {planId && !readOnly ? (
        <div className={cn('mt-5')}>
          <BigIdeaApplicationGuideEditor planId={planId} bigIdea={bigIdea} />
        </div>
      ) : null}
    </CollapsibleSection>
  )
}

// ---- visual direction ----

/** Renders short direction terms as compact editorial tags. */
function TagList({
  items,
  className,
}: {
  readonly items: readonly string[]
  readonly className?: string
}) {
  if (!items?.length) return null
  return (
    <div className={cn('flex flex-wrap gap-1.5', className)}>
      {items.map((item) => (
        <span
          className={cn('inline-flex items-center rounded-md bg-surface-subtle px-2 py-0.5 text-xs font-light text-foreground')}
          key={item}
        >
          {item}
        </span>
      ))}
    </div>
  )
}

/** Marks one explicit creative guardrail the delivery team should avoid. */
function AvoidTag({ text }: { readonly text: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md bg-danger/8 px-2 py-0.5 text-xs font-light text-danger',
      )}
    >
      <Icon name='CloseCircle' size={10} />
      {text}
    </span>
  )
}

/** Presents verbal, spatial, brand, and visual direction for execution teams. */
function VisualDirectionSection({
  bigIdea,
  planId,
  regenerationDisabled,
  readOnly,
}: {
  readonly bigIdea: EventBigIdea
  readonly planId?: string
  readonly regenerationDisabled?: boolean
  readonly readOnly?: boolean
}) {
  const vd = bigIdea.visualDirection
  if (!vd) return null

  return (
    <CollapsibleSection
      title='Visual & Verbal Direction'
      value='visual-direction'
      sectionKey='visual-direction'
      planId={planId}
      regenerationDisabled={regenerationDisabled}
      readOnly={readOnly}
    >
      <div className={cn('mt-1')}>
        <FieldRow label='Tone of Voice' text={vd.toneOfVoice} />
        <FieldRow label='Stage Direction' text={vd.stageDirection} />
        <FieldRow label='Brand Guardrails' text={vd.brandGuardrails} />
        {vd.keyWords?.length > 0 && (
          <div className={cn('border-t border-border py-3 first:border-t-0')}>
            <span
              className={cn(
                'mb-2 block text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted',
              )}
            >
              Key Words
            </span>
            <TagList items={vd.keyWords} />
          </div>
        )}
        {vd.visualMetaphors?.length > 0 && (
          <div className={cn('border-t border-border py-3')}>
            <span
              className={cn(
                'mb-2 block text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted',
              )}
            >
              Visual Metaphors
            </span>
            <TagList items={vd.visualMetaphors} />
          </div>
        )}
        {vd.thingsToAvoid?.length > 0 && (
          <div className={cn('border-t border-border py-3')}>
            <span
              className={cn(
                'mb-2 block text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted',
              )}
            >
              Things to Avoid
            </span>
            <div className={cn('flex flex-wrap gap-1.5')}>
              {vd.thingsToAvoid.map((item) => (
                <AvoidTag key={item} text={item} />
              ))}
            </div>
          </div>
        )}
      </div>
      {planId && !readOnly ? (
        <div className={cn('mt-5')}>
          <BigIdeaVisualDirectionEditor planId={planId} bigIdea={bigIdea} />
        </div>
      ) : null}
    </CollapsibleSection>
  )
}

// ---- ai metadata ----

/** Keeps AI confidence and caveats available as secondary provenance. */
function AiMetadataSection({ bigIdea }: { readonly bigIdea: EventBigIdea }) {
  const meta = bigIdea.aiMetadata
  if (!meta) return null

  const hasContent =
    meta.confidenceScore != null ||
    meta.assumptions?.length ||
    meta.warnings?.length ||
    meta.missingInputs?.length

  if (!hasContent) return null

  return (
    <CollapsibleSection title='AI Metadata' value='ai-metadata'>
      <div className={cn('mt-1')}>
        {meta.confidenceScore != null && (
          <div className={cn('border-t border-border py-3 first:border-t-0')}>
            <div className={cn('flex items-center justify-between mb-1.5')}>
              <span className={cn('text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted')}>
              Confidence
            </span>
            <span className={cn('text-xs font-medium text-foreground')}>
                {meta.confidenceScore}%
              </span>
            </div>
            <Progress
              aria-label={`AI confidence ${meta.confidenceScore}%`}
              className={cn('h-1.5 bg-surface-hover')}
              indicatorClassName={cn('bg-primary')}
              value={meta.confidenceScore}
            />
          </div>
        )}
        {meta.assumptions?.length > 0 && (
          <div className={cn('border-t border-border py-3')}>
            <span
              className={cn(
                'mb-2 block text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted',
              )}
            >
              Assumptions
            </span>
            <ul className={cn('space-y-1')}>
              {meta.assumptions.map((a) => (
                <li
                  key={a}
                  className={cn(
                    'flex gap-2 text-xs text-foreground-muted leading-normal',
                  )}
                >
                  <span className={cn('text-primary mt-0.5 shrink-0')}>·</span>
                  {a}
                </li>
              ))}
            </ul>
          </div>
        )}
        {meta.warnings?.length > 0 && (
          <div className={cn('border-t border-border py-3')}>
            <span className={cn('mb-2 block text-[11px] font-medium uppercase tracking-[0.1em] text-warning')}>
              Warnings
            </span>
            <ul className={cn('space-y-1')}>
              {meta.warnings.map((w) => (
                <li
                  key={w}
                  className={cn(
                    'flex gap-2 text-xs leading-normal text-warning',
                  )}
                >
                  <Icon
                    name='Danger'
                    size={13}
                    className={cn('shrink-0 mt-0.5')}
                  />
                  {w}
                </li>
              ))}
            </ul>
          </div>
        )}
        {meta.missingInputs?.length > 0 && (
          <div className={cn('border-t border-border py-3')}>
            <span
              className={cn(
                'mb-2 block text-[11px] font-medium uppercase tracking-[0.1em] text-foreground-muted',
              )}
            >
              Missing Inputs
            </span>
            <ul className={cn('space-y-1')}>
              {meta.missingInputs.map((m) => (
                <li
                  key={m}
                  className={cn(
                    'flex gap-2 text-xs text-foreground-muted leading-normal',
                  )}
                >
                  <Icon
                    name='Warning2'
                    size={13}
                    className={cn('text-foreground-muted shrink-0 mt-0.5')}
                  />
                  {m}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </CollapsibleSection>
  )
}

// ---- main blueprint card ----

export function BigIdeaBlueprintCard({
  bigIdea,
  planId,
  readOnly = false,
  onRegenerate,
  isRegenerating,
  onExport,
  isExporting,
  className,
  actions,
}: {
  readonly bigIdea: EventBigIdea
  readonly planId?: string
  readonly readOnly?: boolean
  readonly onRegenerate?: () => void
  readonly isRegenerating?: boolean
  readonly onExport?: (format: 'pdf' | 'docx') => void
  readonly isExporting?: boolean
  readonly className?: string
  /**
   * Actions rendered in the card's own header bar. They belong to the document
   * rather than the page, so anchoring them here keeps them attached to what
   * they act on instead of floating in the gap between cards.
   */
  readonly actions?: React.ReactNode
}) {
  const regenerationDisabled = readOnly
  const [openSection, setOpenSection] = useState('strategic-foundation')

  return (
    <div className={cn('mt-4 sm:mt-5', className)}>
      {/*
        The action bar is a sibling of the strategy surfaces, so client review
        remains visible without crowding the proposition or its evidence.
      */}
      {actions ? (
        <div
          className={cn(
            'mb-4',
          )}
        >
          {actions}
        </div>
      ) : null}
      <div className={cn('space-y-3')}>
        <ExecutiveSummaryCard
          bigIdea={bigIdea}
          planId={planId}
          readOnly={readOnly}
        />
        <Accordion
          className={cn('space-y-3')}
          collapsible
          onValueChange={setOpenSection}
          type='single'
          value={openSection}
        >
          <StrategicFoundationSection
            bigIdea={bigIdea}
            planId={planId}
            regenerationDisabled={regenerationDisabled}
            readOnly={readOnly}
          />
          <AudienceSection
            bigIdea={bigIdea}
            planId={planId}
            regenerationDisabled={regenerationDisabled}
            readOnly={readOnly}
          />
          <ExperiencePrinciplesSection
            bigIdea={bigIdea}
            planId={planId}
            regenerationDisabled={regenerationDisabled}
            readOnly={readOnly}
          />
          <ApplicationGuideSection
            bigIdea={bigIdea}
            planId={planId}
            regenerationDisabled={regenerationDisabled}
            readOnly={readOnly}
          />
          <VisualDirectionSection
            bigIdea={bigIdea}
            planId={planId}
            regenerationDisabled={regenerationDisabled}
            readOnly={readOnly}
          />
          <AiMetadataSection bigIdea={bigIdea} />
        </Accordion>
        {onRegenerate || onExport ? (
          <div
            className={cn(
              'flex flex-col gap-2 rounded-xl bg-surface p-4 border border-border sm:flex-row sm:items-center',
            )}
          >
            {onRegenerate && !readOnly ? (
              <MainButton
                type='button'
                variant='ghost'
                isDisabled={!planId || isRegenerating}
                onClick={onRegenerate}
                className={cn(
                  'min-h-10 w-full rounded-md text-xs font-medium text-foreground-muted shadow-none hover:bg-surface-hover hover:text-foreground sm:min-h-0 sm:w-auto',
                )}
              >
                {isRegenerating ? (
                  <span
                    className={cn(
                      'inline-block w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin',
                    )}
                  />
                ) : (
                  <Icon name='Refresh' size={12} />
                )}
                {isRegenerating ? 'Regenerating…' : 'Regenerate'}
              </MainButton>
            ) : null}
            {onExport ? (
              <>
                <div className={cn('hidden flex-1 sm:block')} />
                <MainButton
                  type='button'
                  variant='ghost'
                  isDisabled={isExporting}
                  onClick={() => onExport('pdf')}
                  className={cn(
                    'min-h-10 w-full rounded-md text-xs font-medium text-foreground-muted shadow-none hover:bg-surface-hover hover:text-foreground sm:min-h-0 sm:w-auto',
                  )}
                >
                  {isExporting ? (
                    <span
                      className={cn(
                        'inline-block w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin',
                      )}
                    />
                  ) : (
                    <Icon name='DocumentDownload' size={12} />
                  )}
                  Export PDF
                </MainButton>
                <MainButton
                  type='button'
                  variant='ghost'
                  isDisabled={isExporting}
                  onClick={() => onExport('docx')}
                  className={cn(
                    'min-h-10 w-full rounded-md text-xs font-medium text-foreground-muted shadow-none hover:bg-surface-hover hover:text-foreground sm:min-h-0 sm:w-auto',
                  )}
                  icon={<Icon name='DocumentText' size={12} />}
                  isLeftIconVisible
                >
                  Export DOCX
                </MainButton>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** Presents the direction, its review state, and its document actions once. */
export function BigIdeaSection({
  onAddObjective,
}: {
  readonly onAddObjective?: () => void
}) {
  const params = useParams<{ readonly eventId?: string }>()
  const eventId =
    typeof params.eventId === 'string' ? params.eventId : undefined
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId)
  const planId = snapshotQuery.data?.overview.planId
  const conceptLocked = snapshotQuery.data?.overview.conceptLocked ?? false
  const authorization = useEventAuthorization(eventId)
  const canEditConcept = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
        }
      : null,
    'EDIT_CONCEPT',
  )
  const canApprovePlan = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
        }
      : null,
    'APPROVE_PLAN',
  )
  const readOnly = conceptLocked || !canEditConcept
  const [confirmRegenerateOpen, setConfirmRegenerateOpen] = useState(false)

  const bigIdeaQuery = useBigIdea(planId)
  const understandingQuery = useBriefUnderstanding(planId)
  const objectivesQuery = useObjectives(planId)
  const planningIssuesQuery = usePlanningIssues(eventId)
  const briefAttemptQuery = useBriefAttempt(eventId)
  const generateMutation = useGenerateBigIdeaMutation(planId)
  const exportMutation = useExportBigIdeaMutation(planId)

  const bigIdea = bigIdeaQuery.data
  const isLoading = bigIdeaQuery.isLoading
  const isGenerating = generateMutation.isPending
  const hasConfirmedBrief = Boolean(understandingQuery.data?.latestConfirmedVersionId)
  const briefHasNewEdits = hasConfirmedBrief && understandingQuery.data?.status !== 'CONFIRMED'
  const hasObjectives = (objectivesQuery.data?.length ?? 0) > 0
  const unresolvedBriefIssueCount = countUnsettledBriefQuestions(planningIssuesQuery.data ?? [])
  const hasUnresolvedBriefIssues = unresolvedBriefIssueCount > 0
  const briefIssuesChecked = planningIssuesQuery.isSuccess && !hasUnresolvedBriefIssues
  const prerequisitesReady = hasConfirmedBrief && hasObjectives && briefIssuesChecked
    && briefAttemptQuery.isSuccess && !briefAttemptQuery.data?.active

  /** Starts Big Idea generation only after the visible prerequisite checks pass. */
  function handleGenerate() {
    generateMutation.mutate(undefined, {
      onSuccess: () => feedback.success('Big Idea generated'),
      onError: (mutationError) =>
        feedback.error(
          mutationError,
          'Failed to generate the Big Idea. Check AI configuration.',
        ),
    })
  }

  /** Exports the approved or in-progress Big Idea in the format the planner chose. */
  async function handleExport(format: 'pdf' | 'docx') {
    try {
      const blob = await exportMutation.mutateAsync(format)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `big-idea.${format}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      feedback.success(`Big Idea exported as ${format.toUpperCase()}`)
    } catch (exportError) {
      feedback.error(exportError, 'Export failed. Please try again.')
    }
  }

  if (snapshotQuery.isLoading || authorization.isLoading || isLoading) {
    return (
      <div className={cn('h-10 flex items-center')}>
        <span className={cn('text-xs text-foreground-muted')}>Loading…</span>
      </div>
    )
  }

  if (snapshotQuery.isError || authorization.isError || bigIdeaQuery.isError) {
    return <InlineNotice icon={<Icon name='Warning2' size={16} />} title='Could not load the Big Idea' tone='warning'>
      <div className='flex flex-wrap items-center gap-3'>
        <span>Your work has not changed. Try loading it again.</span>
        <MainButton onClick={() => {
          void snapshotQuery.refetch()
          void authorization.refetch()
          void bigIdeaQuery.refetch()
        }} size='sm' type='button' variant='outline'>Retry</MainButton>
      </div>
    </InlineNotice>
  }

  if (!planId) {
    return <EmptyState icon={<Icon name='Danger' size={20} />} title='Planning workspace unavailable'
      description='Open the event overview or ask the lead planner to check this event’s planning setup.' />
  }

  if (isGenerating && !bigIdea) {
    return (
      <div
        className={cn(
          'mt-4 rounded-2xl bg-surface px-5 py-8 text-center border border-border sm:px-8 sm:py-10',
        )}
      >
        <div
          className={cn(
            'inline-flex items-center gap-2 text-foreground-muted text-sm',
          )}
        >
          <span
            className={cn(
              'inline-block w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin',
            )}
          />
          Crafting your Big Idea…
        </div>
        <p className={cn('text-xs text-foreground-muted mt-2 m-0')}>
          The strategy engine is analysing your brief. This takes 15–45 seconds.
        </p>
      </div>
    )
  }

  const hasBlueprintContent = !!(
    bigIdea?.bigIdea ||
    bigIdea?.businessObjective ||
    bigIdea?.theme
  )
  const hasStaleBlueprintAttempt = bigIdea != null && !hasBlueprintContent

  if (!bigIdea || !hasBlueprintContent) {
    const blocked =
      readOnly ||
      !prerequisitesReady ||
      understandingQuery.isError ||
      objectivesQuery.isError ||
      planningIssuesQuery.isError

    return (
      <EmptyState
        className='h-full rounded-xl border border-border bg-surface px-6 py-8 md:px-10 md:py-12'
        icon={
          <Icon
            className={cn(
              hasStaleBlueprintAttempt ? 'text-warning' : 'text-primary',
            )}
            name={hasStaleBlueprintAttempt ? 'Danger' : 'MagicStar'}
            size={20}
          />
        }
        title={
          hasStaleBlueprintAttempt
            ? 'Generation incomplete — regenerate to try again'
            : 'Generate the Big Idea'
        }
        description={
          hasStaleBlueprintAttempt
            ? 'A previous generation attempt completed but returned no content. This usually indicates a transient AI response issue. Regenerate to try again — your event brief data is intact.'
            : 'Create one clear idea that brings the event together, from the opening keynote to what happens afterward.'
        }
        actions={
          <>
            <MainButton
              className={cn('w-full justify-center sm:w-auto')}
              type='button'
              variant='primary'
              size='sm'
              icon={<Icon name='MagicStar' size={14} />}
              isLeftIconVisible
              isDisabled={!planId || blocked}
              onClick={handleGenerate}
            >
              {hasStaleBlueprintAttempt
                ? 'Regenerate'
                : 'Generate the Big Idea'}
            </MainButton>
            {conceptLocked ? (
              <p className={cn('m-0 text-xs text-foreground-muted')}>
                Concept is approved and locked. Reopen Concept Approval before
                changing the Big Idea.
              </p>
            ) : !canEditConcept ? (
              <p className={cn('m-0 text-xs text-foreground-muted')}>
                You have read-only access to the Big Idea. Concept governance
                must make changes.
              </p>
            ) : briefAttemptQuery.data?.active ? (
              <p className='m-0 text-xs text-foreground-muted'>Wait for the updated brief to finish processing before generating the Big Idea.</p>
            ) : briefAttemptQuery.isError ? (
              <p className='m-0 text-xs text-foreground-muted'>Could not check brief processing. Reload this page and try again.</p>
            ) : planningIssuesQuery.isError ? (
              <p className='m-0 text-xs text-foreground-muted'>Could not check the Brief for contradictions. Reload this page and try again.</p>
            ) : planningIssuesQuery.isLoading ? (
              <p className='m-0 text-xs text-foreground-muted'>Checking the Brief for unresolved contradictions…</p>
            ) : hasUnresolvedBriefIssues ? (
              <p className='m-0 text-xs text-foreground-muted'>Resolve {unresolvedBriefIssueCount} brief {unresolvedBriefIssueCount === 1 ? 'contradiction' : 'contradictions'} before generating the Big Idea.</p>
            ) : understandingQuery.isError || objectivesQuery.isError ? (
              <p className='m-0 text-xs text-foreground-muted'>Could not check the brief or objectives. Reload this page and try again.</p>
            ) : !hasConfirmedBrief ? (
              <p className={cn('m-0 text-xs text-foreground-muted')}>
                Confirm the Brief Understanding at least once first —{' '}
                <Link
                  className={cn(
                    'font-medium text-link underline underline-offset-4',
                  )}
                  href={`/events/${eventId}/concept/brief#brief-understanding`}
                >
                  review it here
                </Link>
                .
              </p>
            ) : !hasObjectives && onAddObjective ? (
              <p className={cn('m-0 text-xs text-foreground-muted')}>
                Add at least one planning objective first —{' '}
                <button
                  className={cn(
                    'font-medium text-link underline underline-offset-4',
                  )}
                  onClick={onAddObjective}
                  type='button'
                >
                  add one now
                </button>
                .
              </p>
            ) : null}
          </>
        }
      />
    )
  }

  const shareAction = (
    <BigIdeaReviewPanel
      bigIdeaStatus={bigIdea.status}
      clientContacts={snapshotQuery.data?.overview.clientContacts}
      eventId={eventId}
      planId={planId}
      conceptLocked={conceptLocked}
      canShare={canApprovePlan && !conceptLocked && !isGenerating}
    />
  )

  // The document's own maintenance actions — Regenerate plus the export
  // overflow — which live in the blueprint toolbar, not the page header.
  const maintenanceActions = (
    <span
      className={cn('flex w-full items-center justify-end gap-2 sm:w-auto')}
    >
      {!readOnly && (
        <MainButton
          className={cn('w-full sm:w-auto')}
          isDisabled={isGenerating || !prerequisitesReady}
          onClick={() => setConfirmRegenerateOpen(true)}
          size='sm'
          type='button'
          variant='primaryOutline'
        >
          <Icon
            className={cn('mr-1.5', isGenerating && 'animate-spin')}
            name={isGenerating ? 'Refresh2' : 'Refresh'}
            size={15}
          />
          {isGenerating ? 'Regenerating…' : 'Regenerate'}
        </MainButton>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <MainButton
            ariaLabel='Download'
            className={cn('size-8 shrink-0')}
            isDisabled={exportMutation.isPending}
            size='icon'
            title='Download'
            type='button'
            variant='ghost'
          >
            <Icon name='MoreHorizontal' size={16} />
          </MainButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end'>
          <DropdownMenuItem onSelect={() => handleExport('pdf')}>
            <Icon name='DocumentDownload' size={14} />
            Download as PDF
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => handleExport('docx')}>
            <Icon name='DocumentDownload' size={14} />
            Download as DOCX
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  )

  return (
    <div className={cn('flex flex-col gap-5')}>
      {briefHasNewEdits ? <InlineNotice icon={<Icon name='Info' size={16} />} title='The brief has newer edits' tone='info'>
        This direction can use the current brief draft. Review those edits before sharing it with the client.
      </InlineNotice> : null}
      {bigIdea.status === 'UNDER_REVIEW' && !readOnly ? <p className='m-0 text-xs text-foreground-muted'>
        Editing or regenerating this direction will close the current review. Share the updated version when it is ready.
      </p> : null}
      {isGenerating ? <InlineNotice icon={<Icon name='Info' size={16} />} title='Regenerating the Big Idea' tone='info'>
        The current version remains available while the new direction is prepared.
      </InlineNotice> : null}
      {shareAction}
      <BigIdeaBlueprintCard
        actions={maintenanceActions}
        bigIdea={bigIdea}
        planId={planId}
        readOnly={readOnly}
      />
      <AppDialog open={confirmRegenerateOpen} onOpenChange={setConfirmRegenerateOpen}
        title='Regenerate the Big Idea?'
        description='The current working direction will be replaced. Approved versions remain in history.'
        footer={<div className='flex justify-end gap-2'>
          <MainButton onClick={() => setConfirmRegenerateOpen(false)} type='button' variant='outline'>Cancel</MainButton>
          <MainButton onClick={() => { setConfirmRegenerateOpen(false); handleGenerate() }} type='button' variant='primary'>Regenerate</MainButton>
        </div>}>
        <p className='m-0 text-sm text-foreground-muted'>If clients are reviewing this direction, their pending requests will no longer accept responses. You will need to share the new version.</p>
      </AppDialog>
    </div>
  )
}

// ---- full-screen blueprint modal ----

/** Opens the complete dossier from compact contexts without duplicating data. */
function BigIdeaModal({
  open,
  onOpenChange,
  bigIdea,
  planId,
  clientContacts,
  eventId,
  readOnly,
  conceptLocked,
  canShare,
  onGenerate,
  isGenerating,
  onExport,
  isExporting,
}: {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly bigIdea: EventBigIdea
  readonly planId: string | undefined
  readonly clientContacts?: ReadonlyArray<ClientContact>
  readonly eventId?: string
  readonly readOnly: boolean
  readonly conceptLocked: boolean
  readonly canShare: boolean
  readonly onGenerate: () => void
  readonly isGenerating: boolean
  readonly onExport: (format: 'pdf' | 'docx') => void
  readonly isExporting: boolean
}) {
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false)
    }
    window.addEventListener('keydown', handler)
    return () => {
      window.removeEventListener('keydown', handler)
    }
  }, [open, onOpenChange])

  if (!open) return null

  return createPortal(
    <div className={cn('fixed inset-0 z-50')}>
      {/* blur backdrop — purely visual */}
      <div
        className={cn(
          'absolute inset-0 bg-overlay/20 backdrop-blur-md pointer-events-none',
        )}
      />
      {/* click-to-close layer + panel centering */}
      <div
        className={cn(
          'absolute inset-0 flex items-start justify-center overflow-y-auto p-4 sm:p-6 lg:p-10',
        )}
        onClick={() => onOpenChange(false)}
      >
        {/* panel — scrolls natively; no Radix scroll-lock interference */}
        <div
          role='dialog'
          aria-modal='true'
          aria-label='Big Idea'
          className={cn(
            'hide-scrollbar relative max-h-full w-full overflow-y-auto rounded-2xl border border-border bg-surface pb-6 sm:max-w-4xl sm:pb-8',
          )}
          onClick={(e) => e.stopPropagation()}
        >
          {/* sticky header — sticks inside the panel's own scroll container */}
          <div
            className={cn(
              'sticky top-0 z-10 flex min-h-14 items-center gap-2 bg-surface px-4 py-3 sm:gap-3 sm:rounded-t-2xl sm:px-6 sm:py-4',
            )}
          >
            <Icon
              name='MagicStar'
              size={14}
              className={cn('text-primary shrink-0')}
            />
            <span
              className={cn(
                'min-w-0 flex-1 truncate text-sm font-semibold text-foreground',
              )}
            >
              The Big Idea
            </span>
            <div className={cn('hidden sm:block')}>
              <StatusBadge status={bigIdea.status} />
            </div>
            <div className={cn('flex items-center gap-2')}>
              <MainButton
                type='button'
                variant='ghost'
                size='icon'
                isIconOnly
                ariaLabel='Close'
                icon={<Icon name='CloseCircle' size={15} />}
                onClick={() => onOpenChange(false)}
                className={cn(
                  'rounded-md p-1.5 text-foreground-muted shadow-none hover:bg-surface-hover hover:text-foreground',
                )}
              />
            </div>
          </div>

          <BigIdeaBlueprintCard
            className={cn(
              'mt-0 rounded-none border-x-0 border-t-0 sm:mx-5 sm:mt-5 sm:rounded-xl sm:border',
            )}
            bigIdea={bigIdea}
            planId={planId}
            readOnly={readOnly}
            onRegenerate={onGenerate}
            isRegenerating={isGenerating}
            onExport={onExport}
            isExporting={isExporting}
          />
          <div className={cn('px-4 pt-4 sm:px-5')}>
            <BigIdeaReviewPanel
              planId={planId}
              bigIdeaStatus={bigIdea.status}
              clientContacts={clientContacts}
              eventId={eventId}
              conceptLocked={conceptLocked}
              canShare={canShare}
            />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

// ---- sidebar entry card ----

/**
 * Provides the compact legacy/sidebar entry point while reusing the canonical
 * blueprint, generation prerequisites, review journey, and export behavior.
 */
export function BigIdeaSidebarCard() {
  const params = useParams<{ readonly eventId?: string }>()
  const eventId =
    typeof params.eventId === 'string' ? params.eventId : undefined
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId)
  const planId = snapshotQuery.data?.overview.planId
  const conceptLocked = snapshotQuery.data?.overview.conceptLocked ?? false
  const authorization = useEventAuthorization(eventId)
  const access = authorization.data ? {
    role: authorization.data.myEventRole,
    permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
  } : null
  const canEditConcept = canEventAction(access, 'EDIT_CONCEPT')

  const bigIdeaQuery = useBigIdea(planId)
  const understandingQuery = useBriefUnderstanding(planId)
  const objectivesQuery = useObjectives(planId)
  const generateMutation = useGenerateBigIdeaMutation(planId)
  const exportMutation = useExportBigIdeaMutation(planId)
  const [modalOpen, setModalOpen] = useState(false)

  const bigIdea = bigIdeaQuery.data
  const isLoading = bigIdeaQuery.isLoading
  const isGenerating = generateMutation.isPending
  const understandingConfirmed = Boolean(understandingQuery.data?.latestConfirmedVersionId)
  const hasObjectives = (objectivesQuery.data?.length ?? 0) > 0
  const hasBlueprintContent = !!(
    bigIdea?.bigIdea ||
    bigIdea?.businessObjective ||
    bigIdea?.theme
  )

  function handleGenerate() {
    generateMutation.mutate(undefined, {
      onSuccess: () => feedback.success('Big Idea generated'),
      onError: (mutationError) =>
        feedback.error(
          mutationError,
          'Failed to generate. Check AI configuration.',
        ),
    })
  }

  async function handleExport(format: 'pdf' | 'docx') {
    try {
      const blob = await exportMutation.mutateAsync(format)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `big-idea.${format}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      feedback.success(`Big Idea exported as ${format.toUpperCase()}`)
    } catch (exportError) {
      feedback.error(exportError, 'Export failed. Please try again.')
    }
  }

  return (
    <>
      <div
        className={cn(
          'bg-inverse-surface border border-inverse-muted/20 rounded-lg overflow-hidden',
        )}
      >
        {/* header row */}
        <div
          className={cn(
            'flex items-center justify-between px-4 py-3',
          )}
        >
          <div className={cn('flex items-center gap-2')}>
            <Icon
              name='MagicStar'
              size={13}
              className={cn('text-primary')}
            />
            <span
              className={cn(
                'text-xs font-semibold text-inverse-foreground tracking-wider',
              )}
            >
              The Big Idea
            </span>
          </div>
          {bigIdea && hasBlueprintContent && (
            <StatusBadge status={bigIdea.status} />
          )}
        </div>

        {/* body */}
        {isLoading ? (
          <div className={cn('px-4 py-3 text-xs text-inverse-muted')}>
            Loading…
          </div>
        ) : isGenerating ? (
          <div
            className={cn(
              'px-4 py-3 flex items-center gap-2 text-xs text-inverse-muted',
            )}
          >
            <span
              className={cn(
                'inline-block w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin',
              )}
            />
            Generating…
          </div>
        ) : bigIdea && hasBlueprintContent ? (
          <div className={cn('px-4 py-3.5')}>
            <p
              className={cn(
                'text-sm leading-snug text-inverse-foreground mb-3 line-clamp-3',
              )}
            >
              {bigIdea.bigIdea}
            </p>
            <MainButton
              type='button'
              onClick={() => setModalOpen(true)}
              className={cn(
                'w-full justify-center rounded-md bg-primary py-1.5 text-xs font-medium text-primary-foreground shadow-none hover:bg-primary-hover',
              )}
            >
              View Big Idea
            </MainButton>
          </div>
        ) : (
          <div className={cn('px-4 py-3.5')}>
            <p className={cn('text-xs text-inverse-muted leading-normal mb-3')}>
              Generate the strategic concept for this event.
            </p>
            <MainButton
              type='button'
              variant='primary'
              size='sm'
              className={cn('w-full justify-center')}
              icon={<Icon name='MagicStar' size={13} />}
              isLeftIconVisible
              isDisabled={
                !planId ||
                conceptLocked ||
                !canEditConcept ||
                !understandingConfirmed ||
                !hasObjectives
              }
              onClick={handleGenerate}
            >
              Generate Big Idea
            </MainButton>
            {conceptLocked ? (
              <p className={cn('text-xs text-inverse-muted mt-2 m-0')}>
                Concept is approved and locked.
              </p>
            ) : !understandingConfirmed ? (
              <p className={cn('text-xs text-inverse-muted mt-2 m-0')}>
                Confirm the Brief Understanding first.
              </p>
            ) : !hasObjectives ? (
              <p className={cn('text-xs text-inverse-muted mt-2 m-0')}>
                Add a planning objective first.
              </p>
            ) : null}
          </div>
        )}
      </div>

      {bigIdea && hasBlueprintContent ? (
        <BigIdeaModal
          open={modalOpen}
          onOpenChange={setModalOpen}
          bigIdea={bigIdea}
          planId={planId}
          clientContacts={snapshotQuery.data?.overview.clientContacts}
          eventId={eventId}
          readOnly={conceptLocked || !canEditConcept}
          conceptLocked={conceptLocked}
          canShare={!conceptLocked && canEventAction(access, 'APPROVE_PLAN')}
          onGenerate={handleGenerate}
          isGenerating={isGenerating}
          onExport={handleExport}
          isExporting={exportMutation.isPending}
        />
      ) : null}
    </>
  )
}
