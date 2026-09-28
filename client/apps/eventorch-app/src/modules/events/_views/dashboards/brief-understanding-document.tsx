'use client'

import {
  DocumentOutline,
  type DocumentOutlineItem,
  type DocumentOutlineTone,
} from '@eventorch/ui/components/document-outline'
import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import { Badge } from '@eventorch/ui/components/badge'
import { MainButton } from '@eventorch/ui/lib/button/index'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@eventorch/ui/components/accordion'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { cn } from '@eventorch/ui/lib/utils'
import { feedback } from '@/lib/tools/feedback'
import { useEffect, useRef, useState } from 'react'
import type {
  BriefUnderstanding,
  ClientContact,
  CorporateEventNormalization,
} from '../../types/corporate-planning'
import {
  useAcknowledgeAssumption,
  useBriefUnderstandingReviewStatus,
  useCreateBriefUnderstandingReviewLinkMutation,
  useDismissContradiction,
} from '../../hooks/use-corporate-plan'
import { useConfirmUnderstandingChapterMutation } from '../../hooks/use-corporate-plan'
import {
  contradictionSummary,
  isBriefDriftContradiction,
  type ContradictionEntry,
} from './brief-understanding-contradiction'
import type { AssumptionEntry } from './assumption-review-list'
import {
  ProvenanceChips,
  type ProvenanceBySection,
} from './brief-understanding-provenance'
import { SectionUnderstandingCard } from './section-understanding-card'
import { BudgetUnderstandingView } from './budget-understanding-view'
import { AudienceUnderstandingView } from './audience-understanding-view'
import { StakeholdersUnderstandingView } from './stakeholders-understanding-view'
import { EventIdentityUnderstandingView } from './event-identity-understanding-view'
import { ObjectivesUnderstandingView } from './objectives-understanding-view'
import { UnderstandingActionCard } from './understanding-action-card'
import { ShareForReviewFlow } from './share-for-review-flow'

interface BriefUnderstandingDocumentProperties {
  readonly understanding: BriefUnderstanding
  readonly planId?: string
  readonly publicReview?: boolean
  readonly clarificationQuestionsContent?: React.ReactNode
  /**
   * Per-section provenance chips (planner view only). The shared component
   * stays portal-safe: the client portal never passes this and no metadata
   * is fetched there.
   */
  readonly provenance?: ProvenanceBySection
  /**
   * The concept is a client-approved, locked baseline. Chapter confirmation
   * and contradiction or assumption actions are read-only. Reopen-for-amendment
   * (in the parent view) clears it.
   */
  readonly locked?: boolean
  /** Event authorization may make an otherwise unlocked concept read-only. */
  readonly readOnly?: boolean
  /** Planner may review chapters without being able to edit the brief itself. */
  readonly canConfirmChapters?: boolean
  /** The embedded Brief page already has workspace navigation. */
  readonly showOutline?: boolean
  /**
   * Optional status content pinned directly beneath the chapters nav (e.g.
   * the preparation/version strip on the planner Brief page). The portal
   * omits it.
   */
  readonly metaContent?: React.ReactNode
}

interface UnderstandingSection {
  readonly key: keyof CorporateEventNormalization
  readonly title: string
}

interface UnderstandingChapter {
  readonly id: string
  readonly title: string
  readonly icon: NonNullable<DocumentOutlineItem['icon']>
  readonly sections: readonly UnderstandingSection[]
}

/**
 * The assumptions/contradictions chapter id — pre-redesign this was a 5th
 * chapter (exported as "Assumptions and open points"). It is presented in the
 * standalone UnderstandingActionCard strip above the chapter list, where the
 * review chapter is confirmed automatically after its actionable items clear.
 */
export const ASSUMPTIONS_CONTRADICTIONS_CHAPTER_ID = 'uob-confirmation'

export const UNDERSTANDING_CHAPTER_COUNT = 5

function getActionableReviewAssumptions(
  content: CorporateEventNormalization,
): readonly AssumptionEntry[] {
  return ((content.assumptions ?? []) as readonly AssumptionEntry[])
    .filter(
      (assumption) =>
        assumption.needsReview &&
        assumption.assumption !== 'Some extracted details need review.' &&
        !(
          assumption.assumption.toLowerCase().includes('venue') &&
          assumption.basis?.toLowerCase().includes('explicitly named') &&
          Boolean(content.venueAndSpaces?.venueName)
        ),
    )
    .map((assumption) => {
      if (assumption.fieldPath && assumption.proposedValue) return assumption
      const timezone = assumption.basis?.match(
        /single timezone is ([A-Za-z0-9_+./-]+)/i,
      )?.[1]
      if (
        assumption.assumption.startsWith(
          'Timezone inferred from the venue country.',
        ) && timezone
      ) {
        return {
          ...assumption,
          fieldPath: 'eventIdentity.timezone',
          proposedValue: JSON.stringify(timezone),
        }
      }
      if (
        assumption.assumption.toLowerCase().includes('budget') &&
        assumption.assumption.toLowerCase().includes('inclusive of vat')
      ) {
        return {
          ...assumption,
          fieldPath: 'budget.isInclusiveOfVat',
          proposedValue: 'true',
        }
      }
      if (
        assumption.assumption.toLowerCase().includes('no online attendance')
      ) {
        return {
          ...assumption,
          fieldPath: 'audience.onlinePlanningCount',
          proposedValue: '0',
        }
      }
      return assumption
    })
    .filter((assumption) => assumption.fieldPath && assumption.proposedValue)
}

/*
 * The document's chapter taxonomy. Titles are noun phrases rather than
 * questions because this is a client-facing deliverable: the same headings are
 * rendered in the client review portal and as headings in the exported
 * PDF/DOCX.
 *
 * Keep these in sync with CHAPTERS in the backend's
 * BriefUnderstandingExportService — it duplicates this taxonomy to build the
 * export, and renaming here alone makes the exported document disagree with
 * what the planner and client saw on screen.
 */
const chapters: readonly UnderstandingChapter[] = [
  {
    id: 'uob-identity',
    title: 'Event overview and objectives',
    icon: 'ClipboardText',
    sections: [
      { key: 'eventIdentity', title: 'Executive summary' },
      { key: 'objectives', title: 'Purpose, objectives and success' },
    ],
  },
  {
    id: 'uob-audience',
    title: 'Audience and experience',
    icon: 'People',
    sections: [
      { key: 'audience', title: 'Audience and desired response' },
      { key: 'stakeholders', title: 'Stakeholders and decision makers' },
      {
        key: 'brandingAndSignage',
        title: 'Experience, brand and creative requirements',
      },
    ],
  },
  {
    id: 'uob-requirements',
    title: 'Scope and requirements',
    icon: 'Briefcase',
    sections: [
      { key: 'programme', title: 'Format, content and programme' },
      { key: 'scope', title: "Scope: what's in and out" },
      { key: 'venueAndSpaces', title: 'Venue and environment' },
      {
        key: 'avProductionAndTechnology',
        title: 'Production and technology',
      },
      { key: 'communications', title: 'Communications' },
      { key: 'registration', title: 'Registration' },
    ],
  },
  {
    id: 'uob-constraints',
    title: 'Delivery and constraints',
    icon: 'Shield',
    sections: [
      { key: 'budget', title: 'Budget understanding' },
      {
        key: 'complianceAndGovernance',
        title: 'Governance and compliance',
      },
      {
        key: 'accessibilityAndInclusion',
        title: 'Accessibility and inclusion',
      },
      { key: 'catering', title: 'Hospitality and catering' },
      { key: 'accommodation', title: 'Accommodation' },
      {
        key: 'transportAndLogistics',
        title: 'Transport and logistics',
      },
      { key: 'sustainability', title: 'Sustainability' },
    ],
  },
]

const chapterPrompts: Readonly<Record<string, string>> = {
  'uob-identity': 'Check the event basics and the outcomes the client expects.',
  'uob-audience': 'Check who the event serves and who makes the decisions.',
  'uob-requirements': 'Check what the team is expected to deliver.',
  'uob-constraints': 'Check the budget and the practical limits on delivery.',
}

/** Canonical event fields mapped to the understanding section they dispute. */
const EVENT_FIELD_TO_SECTION: Record<string, string> = {
  name: 'eventIdentity',
  timezone: 'eventIdentity',
  corporateClient: 'eventIdentity',
  startDate: 'eventIdentity',
  endDate: 'eventIdentity',
  description: 'objectives',
  attendeeCount: 'audience',
  planningBudget: 'budget',
  planningCurrency: 'budget',
  venueName: 'venueAndSpaces',
  venueAddress: 'venueAndSpaces',
}

const SECTION_KEYS = new Set<string>(
  chapters.flatMap((chapter) => chapter.sections.map((section) => section.key)),
)

function sectionAnchorId(chapterId: string, sectionKey: string): string {
  return `${chapterId}--${sectionKey}`
}

function contradictionSectionKey(entry: ContradictionEntry): string | null {
  for (const field of [entry.field1, entry.field2]) {
    if (!field) continue
    if (field.includes('.')) {
      const prefix = field.slice(0, field.indexOf('.'))
      if (SECTION_KEYS.has(prefix)) return prefix
    }
    const mapped = EVENT_FIELD_TO_SECTION[field]
    if (mapped) return mapped
  }
  return null
}

function groupContradictionsBySection(
  contradictions: readonly ContradictionEntry[],
): ReadonlyMap<string, readonly ContradictionEntry[]> {
  const grouped = new Map<string, ContradictionEntry[]>()
  for (const entry of contradictions) {
    const sectionKey = contradictionSectionKey(entry)
    if (!sectionKey) continue
    const bucket = grouped.get(sectionKey) ?? []
    bucket.push(entry)
    grouped.set(sectionKey, bucket)
  }
  return grouped
}

function InlineContradictionChips({
  entries,
}: {
  readonly entries: readonly ContradictionEntry[]
}) {
  return (
    <div className={cn('mb-4 space-y-2')}>
      {entries.map((entry, index) => (
        <div
          className={cn(
            'flex items-start gap-2 border-l-2 border-warning/60 py-1 pl-3',
          )}
          key={index}
        >
          <Icon
            className={cn('mt-0.5 shrink-0 text-warning')}
            name='Danger'
            size={12}
          />
          <span
            className={cn(
              'min-w-0 text-[11px] font-light leading-relaxed text-warning',
            )}
          >
            {contradictionSummary(entry)}
          </span>
        </div>
      ))}
    </div>
  )
}

function sectionValue(
  content: CorporateEventNormalization,
  key: keyof CorporateEventNormalization,
): Record<string, unknown> {
  const value = content[key]
  if (Array.isArray(value)) return { items: value }
  if (typeof value === 'object' && value !== null) {
    return value as Record<string, unknown>
  }
  return value === null || value === undefined ? {} : { value }
}

export function BriefUnderstandingDocument({
  understanding,
  planId,
  publicReview = false,
  clarificationQuestionsContent,
  provenance,
  locked = false,
  readOnly: authorizationReadOnly = false,
  canConfirmChapters = false,
  showOutline = true,
  metaContent,
}: BriefUnderstandingDocumentProperties) {
  // A locked (client-approved) concept is read-only, exactly like the public
  // client view — no section editors, chapter confirm, or inline actions.
  const readOnly = publicReview || locked || authorizationReadOnly
  const canConfirm = !publicReview && !locked && canConfirmChapters

  // The brief preserves the budget understood and signed off in Concept.
  // Live allocations and expenditure belong to the Coordination budget.
  const budgetSectionValue = sectionValue(understanding.content, 'budget')

  const contradictions = (understanding.content.contradictions ??
    []) as readonly ContradictionEntry[]
  const confirmedChapters = new Set(understanding.confirmedChapters ?? [])
  const chapterMutation = useConfirmUnderstandingChapterMutation(
    planId,
    understanding.eventId,
  )
  const assumptionsNeedingReview = getActionableReviewAssumptions(
    understanding.content,
  )
  const reviewChapterConfirmed = confirmedChapters.has(
    ASSUMPTIONS_CONTRADICTIONS_CHAPTER_ID,
  )
  const autoConfirmAttemptedForPlan = useRef<string | null>(null)
  const dismissContradictionMutation = useDismissContradiction(planId)
  const acknowledgeAssumptionMutation = useAcknowledgeAssumption(planId)
  const hasRemainingBriefDriftContradiction = contradictions.some(
    isBriefDriftContradiction,
  )
  const contradictionsBySection = groupContradictionsBySection(contradictions)

  // Once the flagged review items have been handled, finish this synthetic
  // chapter in the background. The successful item action itself supplies the
  // toast, so there is no second confirmation prompt.
  useEffect(() => {
    if (
      !canConfirm ||
      !planId ||
      assumptionsNeedingReview.length > 0 ||
      reviewChapterConfirmed ||
      chapterMutation.isPending ||
      autoConfirmAttemptedForPlan.current === planId
    ) {
      return
    }

    autoConfirmAttemptedForPlan.current = planId
    chapterMutation.mutate(
      {
        chapterId: ASSUMPTIONS_CONTRADICTIONS_CHAPTER_ID,
        confirm: true,
      },
      {
        onError: (error) =>
          feedback.error(error, 'Could not finish the brief review.'),
      },
    )
  }, [
    assumptionsNeedingReview.length,
    canConfirm,
    chapterMutation,
    chapterMutation.isPending,
    chapterMutation.mutate,
    planId,
    reviewChapterConfirmed,
  ])

  const chapterTone = (chapter: UnderstandingChapter): DocumentOutlineTone => {
    if (confirmedChapters.has(chapter.id)) return 'ok'
    return chapter.sections.some((section) =>
      contradictionsBySection.has(section.key),
    )
      ? 'warn'
      : 'default'
  }

  const sectionTone = (section: UnderstandingSection): DocumentOutlineTone =>
    contradictionsBySection.has(section.key) ? 'warn' : 'default'

  const sectionCount = (section: UnderstandingSection): number | undefined =>
    contradictionsBySection.get(section.key)?.length

  /*
   * Only one chapter stays open at a time, which preserves the document's
   * chapter-by-chapter reading rhythm and stops several long sections from
   * turning the page back into one continuous field wall.
   *
   * This is `Accordion type='single' collapsible`, so the exclusivity is the
   * primitive's own behavior rather than something re-implemented here — the
   * value is simply the open chapter's id, or an empty string when all are
   * closed (Radix's representation of "nothing open" in single mode).
   */
  const [openChapterId, setOpenChapterId] = useState<string>(
    () =>
      chapters.find(
        (chapter) => !understanding.confirmedChapters?.includes(chapter.id),
      )?.id ??
      chapters[0]?.id ??
      '',
  )

  const activeChapter =
    chapters.find((chapter) => chapter.id === openChapterId) ?? chapters[0]!

  function selectChapter(chapterId: string) {
    setOpenChapterId(chapterId)
    if (!showOutline) {
      window.requestAnimationFrame(() => {
        const heading = document.getElementById('brief-chapter-heading')
        heading?.scrollIntoView({ block: 'start' })
        heading?.focus({ preventScroll: true })
      })
    }
  }

  /** Opens an outline target's chapter before the browser scrolls to it. */
  function handleOutlineNavigate(targetId: string) {
    const chapter = chapters.find(
      (candidate) =>
        candidate.id === targetId ||
        candidate.sections.some(
          (section) => sectionAnchorId(candidate.id, section.key) === targetId,
        ),
    )
    if (chapter) setOpenChapterId(chapter.id)
  }

  const outlineItems: readonly DocumentOutlineItem[] = chapters.map(
    (chapter) => ({
      id: chapter.id,
      label: chapter.title,
      icon: chapter.icon,
      tone: chapterTone(chapter),
      count: chapter.sections.reduce(
        (total, section) =>
          total + (contradictionsBySection.get(section.key)?.length ?? 0),
        0,
      ),
      children: chapter.sections.map((section) => ({
        id: sectionAnchorId(chapter.id, section.key),
        label: section.title,
        tone: sectionTone(section),
        count: sectionCount(section),
      })),
    }),
  )

  function renderChapterBody(chapter: UnderstandingChapter) {
    // A chapter with unresolved contradictions cannot be confirmed — the
    // planner must resolve the flagged conflicts first. Reopening stays
    // available so a confirmed chapter is never trapped.
    const confirmationBlocked =
      !confirmedChapters.has(chapter.id) &&
      chapter.sections.some(
        (section) =>
          (contradictionsBySection.get(section.key)?.length ?? 0)> 0,
      )
    return (
      <div>
        {chapter.sections.map((section) => {
          const inlineContradictions =
            section.key !== 'contradictions'
              ? (contradictionsBySection.get(section.key) ?? [])
              : []
          return (
            <section
              className={cn('relative scroll-mt-24 py-6 first:pt-0')}
              id={sectionAnchorId(chapter.id, section.key)}
              key={section.key}
            >
              <div className={cn('group/editor relative mb-3')}>
                <div>
                  <h4
                    className={cn(
                      'm-0 text-sm font-semibold text-foreground',
                    )}
                  >
                    {section.title}
                  </h4>
                </div>
              </div>
              {inlineContradictions.length > 0 ? (
                <InlineContradictionChips entries={inlineContradictions} />
              ) : null}
              <div>
                {section.key === 'audience' ? (
                  <AudienceUnderstandingView
                    audience={understanding.content.audience}
                  />
                ) : section.key === 'eventIdentity' ? (
                  <EventIdentityUnderstandingView
                    identity={understanding.content.eventIdentity}
                  />
                ) : section.key === 'objectives' ? (
                  <ObjectivesUnderstandingView
                    objectives={understanding.content.objectives}
                  />
                ) : section.key === 'stakeholders' ? (
                  <StakeholdersUnderstandingView
                    stakeholders={understanding.content.stakeholders}
                  />
                ) : section.key === 'budget' ? (
                  <BudgetUnderstandingView budget={budgetSectionValue} />
                ) : (
                  <SectionUnderstandingCard
                    value={sectionValue(understanding.content, section.key)}
                  />
                )}
              </div>
              <ProvenanceChips chips={provenance?.[section.key]} />
            </section>
          )
        })}
        {canConfirm && planId ? (
          <div className={cn('flex flex-col items-end gap-2 pt-4')}>
            {confirmationBlocked ? (
              <p className={cn('m-0 text-xs text-foreground-muted')}>
                Resolve the flagged contradictions above to confirm this
                chapter.
              </p>
            ) : null}
            <MainButton
              isDisabled={chapterMutation.isPending || confirmationBlocked}
              isLoading={chapterMutation.isPending}
              onClick={() => {
                const confirm = !confirmedChapters.has(chapter.id)
                chapterMutation.mutate(
                  { chapterId: chapter.id, confirm },
                  {
                    onSuccess: () => {
                      if (confirm) {
                        const currentIndex = chapters.indexOf(chapter)
                        const next = [
                          ...chapters.slice(currentIndex + 1),
                          ...chapters.slice(0, currentIndex),
                        ].find(
                          (candidate) => !confirmedChapters.has(candidate.id),
                        )
                        if (next) selectChapter(next.id)
                      }
                    },
                    onError: (error) =>
                      feedback.error(
                        error,
                        'Could not save the chapter review.',
                      ),
                  },
                )
              }}
              size='sm'
              type='button'
              variant={confirmedChapters.has(chapter.id) ? 'ghost' : 'primary'}
            >
              <Icon
                className={cn('mr-2')}
                name={
                  confirmedChapters.has(chapter.id)
                    ? 'TickCircle'
                    : 'TaskSquare'
                }
                size={15}
              />
              {confirmedChapters.has(chapter.id)
                ? 'Reopen for changes'
                : 'Confirm this chapter'}
            </MainButton>
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <section className={cn('space-y-6')}>
      <UnderstandingActionCard
        acknowledgingAssumption={acknowledgeAssumptionMutation.isPending}
        dockedBriefNotice={!publicReview}
        assumptionsNeedingReview={assumptionsNeedingReview}
        clarificationQuestionsContent={
          publicReview ? clarificationQuestionsContent : undefined
        }
        contradictions={contradictions}
        dismissingContradiction={dismissContradictionMutation.isPending}
        eventId={understanding.eventId ?? undefined}
        hasRemainingBriefDriftContradiction={
          !readOnly && hasRemainingBriefDriftContradiction
        }
        onAcknowledgeAssumption={
          !readOnly && planId
            ? (entry) =>
                acknowledgeAssumptionMutation.mutate(
                  { assumption: entry.assumption, basis: entry.basis },
                  {
                    onSuccess: () =>
                      feedback.success('Review item handled'),
                    onError: (error) =>
                      feedback.error(error, 'Could not save this decision.'),
                  },
                )
            : undefined
        }
        onDismissContradiction={
          !readOnly && planId
            ? (entry) =>
                dismissContradictionMutation.mutate(entry, {
                  onError: (error) =>
                    feedback.error(error, 'Could not resolve this conflict.'),
                })
            : undefined
        }
      />

      {showOutline ? (
        <div className={cn('lg:grid lg:grid-cols-3 lg:gap-8 xl:grid-cols-4')}>
          {/* The wrapper stretches to the full row height so the sticky
            outline has room to travel while the chapters scroll. */}
          <div className={cn('hidden lg:block')}>
            <DocumentOutline
              className={cn(
                'sticky top-24 max-h-screen overflow-y-auto rounded-xl bg-surface-subtle p-4 border border-border',
              )}
              items={outlineItems}
              onNavigate={handleOutlineNavigate}
            />
          </div>

          <div
            className={cn(
              'min-w-0',
              showOutline && 'lg:col-span-2 xl:col-span-3',
            )}
          >
            {/*
            `type='single' collapsible` gives the one-chapter-at-a-time rule
            natively, and drives the open/close animation off the accordion
            keyframes — which, unlike the collapsible ones, have the
            `@property --radix-accordion-content-height` declaration their
            height interpolation depends on.
          */}
            <Accordion
              className={cn('space-y-3')}
              collapsible
              onValueChange={setOpenChapterId}
              type='single'
              value={openChapterId}
            >
              {chapters.map((chapter) => {
                return (
                  <AccordionItem
                    className={cn('scroll-mt-24 overflow-hidden rounded-xl border border-border bg-surface')}
                    id={chapter.id}
                    key={chapter.id}
                    value={chapter.id}
                  >
                    <AccordionTrigger
                      bare
                      className={cn(
                        'w-full items-center justify-between gap-4 bg-surface-subtle px-5 py-5 text-left text-sm data-[state=open]:bg-primary-subtle/40 [&[data-state=open]_[data-chapter-chevron]]:rotate-90',
                      )}
                    >
                      <span className={cn('flex items-center gap-3')}>
                        <Icon
                          className={cn('shrink-0 text-foreground-muted')}
                          name={chapter.icon}
                          size={14}
                        />
                        <span className={cn('font-medium text-foreground')}>
                          {chapter.title}
                        </span>
                      </span>
                      <span className={cn('flex shrink-0 items-center gap-3')}>
                        {confirmedChapters.has(chapter.id) ? (
                          <span
                            className={cn(
                              'hidden items-center gap-1 text-xs text-success sm:inline-flex',
                            )}
                          >
                            <Icon name='TickCircle' size={14} /> Confirmed
                          </span>
                        ) : null}
                        {/*
                      Rotation is driven by the trigger's own `data-state`
                      (see the arbitrary variant above) rather than a React
                      prop, so the chevron turns in the same paint as the
                      panel rather than on a separate render.
                    */}
                        <Icon
                          className={cn(
                            'text-foreground-muted transition-transform duration-300 ease-in-out',
                          )}
                          data-chapter-chevron=''
                          name='ArrowRight2'
                          size={14}
                        />
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className={cn('px-5 pb-7 pt-6 sm:px-6')}>
                      {renderChapterBody(chapter)}
                    </AccordionContent>
                  </AccordionItem>
                )
              })}
            </Accordion>
          </div>
        </div>
      ) : (
        <div
          className={cn(
            'grid gap-7 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-10',
          )}
        >
          <div className={cn('lg:sticky lg:top-24 lg:self-start')}>
            <nav
              aria-label='Brief chapters'
              className={cn('rounded-lg bg-surface-subtle p-3')}
            >
            <div className={cn('mb-3 flex items-center justify-between gap-2')}>
              <p className={cn('m-0 text-xs font-medium text-foreground-muted')}>
                Chapters
              </p>
              {understanding.latestVersionNumber > 0 ? (
                <Badge
                  aria-label='Current version'
                  className={cn('h-5 shrink-0 px-1.5 text-[11px]')}
                  variant='outline'
                >
                  V{understanding.latestVersionNumber}
                </Badge>
              ) : null}
            </div>
            <div className={cn('grid grid-cols-2 gap-1 lg:grid-cols-1')}>
              {chapters.map((chapter) => {
                const selected = chapter.id === activeChapter.id
                const confirmed = confirmedChapters.has(chapter.id)
                return (
                  <MainButton
                    aria-current={selected ? 'step' : undefined}
                    className={cn(
                      'h-auto min-h-0 w-full justify-start gap-2.5 whitespace-nowrap rounded-lg px-[10px] py-2.5 text-left text-sm',
                      selected
                        ? 'bg-surface-hover font-semibold text-foreground'
                        : 'font-normal text-foreground-muted',
                    )}
                    key={chapter.id}
                    onClick={() => selectChapter(chapter.id)}
                    type='button'
                    variant='ghost'
                  >
                    <span className={cn('min-w-0 flex-1')}>
                      {chapter.title}
                    </span>
                    {confirmed ? (
                      <Icon
                        aria-label='Confirmed'
                        className={cn('shrink-0 text-success')}
                        name='TickCircle'
                        size={14}
                      />
                    ) : null}
                  </MainButton>
                )
              })}
            </div>
          </nav>
          {metaContent ? (
            <div className={cn('mt-4')}>{metaContent}</div>
          ) : null}
          </div>
          <div className={cn('min-w-0')}>
            <div className={cn('mb-8')}>
              <div className={cn('flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1')}>
                <h2
                  className={cn(
                    'm-0 min-w-0 scroll-mt-24 text-2xl font-semibold tracking-tight text-foreground',
                  )}
                  id='brief-chapter-heading'
                  tabIndex={-1}
                >
                  {activeChapter.title}
                </h2>
                <p
                  className={cn(
                    'm-0 ml-auto shrink-0 text-xs font-medium tabular-nums text-foreground-muted',
                  )}
                >
                  {chapters.indexOf(activeChapter) + 1} of {chapters.length}
                </p>
              </div>
              <p
                className={cn(
                  'mt-1 max-w-2xl text-sm leading-relaxed text-foreground-muted',
                )}
              >
                {chapterPrompts[activeChapter.id]}
              </p>
            </div>
            {renderChapterBody(activeChapter)}
          </div>
        </div>
      )}
    </section>
  )
}

export function BriefChapterProgress({
  understanding,
}: {
  readonly understanding: BriefUnderstanding
}) {
  const confirmedCount = chapters.filter((chapter) =>
    understanding.confirmedChapters?.includes(chapter.id),
  ).length

  return (
    <p className={cn('m-0 ml-auto text-sm text-foreground-muted')}>
      {confirmedCount} of {chapters.length} chapters confirmed
    </p>
  )
}

export function BriefUnderstandingMeta({
  understanding,
  compact = false,
}: {
  readonly understanding: BriefUnderstanding
  /** Compact density for narrow slots (e.g. beneath the chapters nav). */
  readonly compact?: boolean
}) {
  const statusLabel: Record<string, string> = {
    DRAFT: 'In preparation',
    UNDER_REVIEW: 'With client',
    CHANGES_REQUESTED: 'Changes requested',
    CONFIRMED: 'Client confirmed',
  }
  const statusVariant: Record<
    string,
    'warning' | 'info' | 'danger' | 'success'
  > = {
    DRAFT: 'warning',
    UNDER_REVIEW: 'warning',
    CHANGES_REQUESTED: 'danger',
    CONFIRMED: 'success',
  }
  if (understanding.status === 'CONFIRMED') {
    return (
      <div
        aria-label='Brief Understanding status'
        className={cn(
          'inline-flex max-w-full items-center gap-2 rounded-lg bg-success-subtle px-3 py-2',
        )}
      >
        <Icon
          aria-hidden='true'
          className={cn('shrink-0 text-success')}
          name='TickCircle'
          size={15}
        />
        <span className={cn('text-sm font-medium text-foreground')}>
          Client confirmed
        </span>
        <span className={cn('text-xs text-foreground-muted')}>
          Version {understanding.latestVersionNumber} signed off
        </span>
      </div>
    )
  }
  return (
    <div
      aria-label='Brief Understanding status'
      className={cn(
        'inline-flex max-w-full flex-wrap items-center gap-2 rounded-lg bg-surface-subtle px-3 py-2',
        compact && 'gap-1.5 px-2 py-1.5',
      )}
    >
      <div className={cn('flex items-center gap-3', compact && 'gap-2')}>
        <Badge
          aria-label='Document status'
          className={cn(compact && 'h-5 px-1.5 text-[11px]')}
          variant={statusVariant[understanding.status] ?? 'warning'}
        >
          {statusLabel[understanding.status] ?? understanding.status}
        </Badge>
      </div>
    </div>
  )
}

export function BriefUnderstandingReviewPanel({
  clientContacts,
  eventId,
  planId,
  latestVersionNumber,
  allChaptersConfirmed = true,
  alreadyConfirmed = false,
}: {
  readonly clientContacts: readonly ClientContact[]
  readonly eventId?: string
  readonly planId: string
  readonly latestVersionNumber: number
  readonly allChaptersConfirmed?: boolean
  /** True when the current Understanding has already been confirmed. */
  readonly alreadyConfirmed?: boolean
}) {
  const reviewQuery = useBriefUnderstandingReviewStatus(planId)
  const sendReview = useCreateBriefUnderstandingReviewLinkMutation(
    planId,
    eventId,
  )
  const recipients = reviewQuery.data?.recipients ?? []
  const changes = recipients.filter(
    (recipient) => recipient.status === 'CHANGES_REQUESTED',
  )

  if (reviewQuery.isLoading) return null

  if (reviewQuery.isError) {
    return (
      <InlineNotice title='Client review status unavailable' tone='warn'>
        <div className={cn('flex flex-wrap items-center gap-3')}>
          <span>
            We couldn’t check whether this brief has already been sent.
          </span>
          <MainButton
            onClick={() => reviewQuery.refetch()}
            size='sm'
            type='button'
            variant='outline'
          >
            Retry
          </MainButton>
        </div>
      </InlineNotice>
    )
  }

  const changesNotice =
    changes.length > 0 ? (
      <InlineNotice
        id='client-review-status'
        icon={<Icon name='Danger' size={14} />}
        title='Client changes requested'
        tone='warn'
      >
        <div>
          {changes.map((recipient) => (
            <div
              className={cn('mt-2')}
              key={recipient.clientEmail ?? recipient.clientName}
            >
              <div className={cn('text-xs font-medium text-foreground')}>
                {recipient.clientName || recipient.clientEmail}
              </div>
              <p className={cn('m-0 mt-0.5 text-xs text-foreground-muted')}>
                {recipient.clientComment}
              </p>
            </div>
          ))}
        </div>
      </InlineNotice>
    ) : null

  if (alreadyConfirmed) {
    return changesNotice
  }

  // Keep the review action out of the way until each chapter has been checked.
  // A client's requested changes remain visible while the planner works.
  if (!allChaptersConfirmed) return changesNotice

  return (
    <div className={cn('space-y-3')}>
      {changesNotice}
      <section
        aria-labelledby='client-confirmation-heading'
        className={cn('rounded-xl bg-surface-subtle p-5 sm:p-6')}
      >
        <h2
          className={cn('m-0 text-lg font-semibold text-foreground')}
          id='client-confirmation-heading'
        >
          Ready for client review
        </h2>
        <p className={cn('mt-1 max-w-2xl text-sm text-foreground-muted')}>
          All chapters are confirmed. Ask the client to check that the brief
          reflects their request.
        </p>
        <ShareForReviewFlow
          clientContacts={clientContacts}
          eventId={eventId}
          isSending={sendReview.isPending}
          onSend={async (emails) => {
            const result = await sendReview.mutateAsync([...emails])
            const failedCount = result.failedRecipients.length
            const sentCount = result.sentCount
            if (failedCount === 0) {
              feedback.success(
                'Brief sent for client confirmation',
                `Sent to ${sentCount} ${sentCount === 1 ? 'client' : 'clients'}.`,
              )
            } else if (sentCount > 0) {
              feedback.warning(
                'Brief sent to some clients',
                `${sentCount} sent; ${failedCount} could not be sent.`,
              )
            } else {
              feedback.errorMessage(
                'Brief could not be sent',
                `${failedCount} ${failedCount === 1 ? 'client could' : 'clients could'} not be sent the review link.`,
              )
            }
            return result
          }}
          subjectDescription='Choose who should receive a secure link to confirm this brief or request changes.'
          triggerClassName={cn('mt-4')}
          triggerLabel={
            latestVersionNumber > 0
              ? 'Send revised brief for confirmation'
              : 'Send brief for confirmation'
          }
        />
      </section>
    </div>
  )
}
