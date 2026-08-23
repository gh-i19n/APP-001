'use client'

import { EmptyState } from '@eventorch/ui/components/empty-state'
import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import { NumericText } from '@eventorch/ui/components/numeric-text'
import { PageHeader } from '@eventorch/ui/components/page-header'
import { Progress } from '@eventorch/ui/components/progress'
import { Skeleton } from '@eventorch/ui/components/skeleton'
import { MainButton } from '@eventorch/ui/lib/button/index'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { cn } from '@eventorch/ui/lib/utils'
import { useParams } from 'next/navigation'
import { usePlanningIssues } from '../../hooks/use-corporate-plan'
import { DesignShell } from '../dashboards/shared/design-shell'
import {
  ClarificationQuestionsPanel,
  isClarificationQuestion,
} from '../planning/clarification-questions-panel'

/** Returns whether a clarification has left the active decision queue. */
function isClosedQuestion(status: string) {
  return ['RESOLVED', 'DISMISSED', 'CLOSED'].includes(status)
}

/** Gives the loading journey the same shape as the eventual workspace. */
function OpenQuestionsLoading() {
  return (
    <div
      className={cn('space-y-8')}
      aria-busy='true'
      aria-label='Loading open questions'
    >
      <div className={cn('rounded-xl bg-surface p-5 border border-border sm:p-6')}>
        <Skeleton className={cn('h-3 w-28')} />
        <Skeleton className={cn('mt-4 h-7 w-2/3')} />
        <Skeleton className={cn('mt-3 h-4 w-full max-w-xl')} />
        <Skeleton className={cn('mt-6 h-2 w-full')} />
      </div>
      <div className={cn('overflow-hidden rounded-xl bg-surface border border-border')}>
        {[0, 1, 2].map((row) => (
          <div
            className={cn('border-b border-border p-5 last:border-b-0')}
            key={row}
          >
            <Skeleton className={cn('h-3 w-24')} />
            <Skeleton className={cn('mt-3 h-4 w-5/6')} />
            <Skeleton className={cn('mt-2 h-3 w-1/2')} />
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Connects the queue back to the Brief and shows progress without turning
 * every metric into a competing dashboard card.
 */
function DecisionOverview({
  eventId,
  openCount,
  resolvedCount,
  totalCount,
  unassignedCount,
  awaitingClientCount,
}: {
  readonly eventId: string
  readonly openCount: number
  readonly resolvedCount: number
  readonly totalCount: number
  readonly unassignedCount: number
  readonly awaitingClientCount: number
}) {
  const progress = Math.round((resolvedCount / totalCount) * 100)

  return (
    <section className={cn('rounded-xl bg-surface p-6 border border-border sm:p-8')}>
      {/* The two-column-plus-aside idiom the reference pages use (overview's
          next-action band, concept's approval path): the working content takes
          two thirds, a quiet third column carries the supporting link. Using
          `lg:grid-cols-3` + `col-span-2` keeps this on the shared grid instead
          of a bespoke rem-width track. */}
      <div className={cn('grid gap-8 lg:grid-cols-3')}>
        <div className={cn('min-w-0 lg:col-span-2')}>
          {/* Section eyebrow: capitalize, not all-caps — all-caps is reserved
              for the page eyebrow above the h1 (see typography.tsx). */}
          <p
            className={cn(
              'text-xs font-semibold capitalize tracking-widest text-primary',
            )}
          >
            Decision progress
          </p>
          <div
            className={cn(
              'mt-3 flex flex-wrap items-end justify-between gap-3',
            )}
          >
            <div>
              <h2 className={cn('text-xl font-semibold text-foreground')}>
                {openCount === 0
                  ? 'Every brief decision is resolved'
                  : `${openCount} decision${openCount === 1 ? '' : 's'} still need attention`}
              </h2>
              <p
                className={cn(
                  'mt-1 max-w-2xl text-sm font-light leading-relaxed text-foreground-muted',
                )}
              >
                Approved answers become part of the planning baseline and remove
                the contradictions blocking the next Concept decision.
              </p>
            </div>
            {/* The progress percentage is data, so NumericText sets the digits
                in the mono family with tabular figures; the "%" unit rides the
                sans stack. */}
            <span
              className={cn(
                'text-2xl font-semibold tracking-tight text-foreground',
              )}
            >
              <NumericText>{`${progress}%`}</NumericText>
            </span>
          </div>
          <Progress
            aria-label={`${progress}% of brief decisions resolved`}
            className={cn('mt-5 h-1.5 bg-surface-subtle')}
            indicatorClassName={cn('bg-primary')}
            value={progress}
          />
          {/* Each stat emphasises its count (mono, tabular, foreground) while
              the label stays muted — the same number-as-data treatment used for
              facts on the overview page. */}
          <div className={cn('mt-5 flex flex-wrap gap-x-7 gap-y-2 text-sm')}>
            <span className={cn('text-foreground-muted')}>
              <NumericText
                numeralClassName={cn('font-semibold text-foreground')}
              >
                {String(resolvedCount)}
              </NumericText>{' '}
              resolved
            </span>
            <span className={cn('text-foreground-muted')}>
              <NumericText
                numeralClassName={cn('font-semibold text-foreground')}
              >
                {String(unassignedCount)}
              </NumericText>{' '}
              unassigned
            </span>
            <span className={cn('text-foreground-muted')}>
              <NumericText
                numeralClassName={cn('font-semibold text-foreground')}
              >
                {String(awaitingClientCount)}
              </NumericText>{' '}
              awaiting client
            </span>
          </div>
        </div>

        <aside
          className={cn(
            'border-t border-border pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0',
          )}
        >
          <div
            className={cn(
              'flex items-center gap-2 text-sm font-semibold text-foreground',
            )}
          >
            <Icon name='DocumentText' size={16} />
            Connected to the Brief
          </div>
          <p className={cn('mt-2 text-sm leading-relaxed font-light')}>
            Each question keeps its source context, so the planner can decide
            without losing the evidence behind it.
          </p>
          <MainButton
            className={cn('mt-4')}
            href={`/events/${eventId}/concept/brief`}
            size='sm'
            variant='outline'
          >
            Review the brief
          </MainButton>
        </aside>
      </div>
    </section>
  )
}

/**
 * Owns the complete clarification journey from Brief contradiction to an
 * assigned, answered, approved, and auditable planning decision.
 */
export function OpenQuestionsView() {
  const params = useParams<{ readonly eventId?: string }>()
  const eventId =
    typeof params.eventId === 'string' ? params.eventId : undefined
  const issues = usePlanningIssues(eventId)
  const questions = (issues.data ?? []).filter(isClarificationQuestion)
  const openQuestions = questions.filter(
    (question) => !isClosedQuestion(question.status),
  )
  const resolvedCount = questions.length - openQuestions.length
  const unassignedCount = openQuestions.filter(
    (question) => question.assignedTo === null,
  ).length
  const awaitingClientCount = openQuestions.filter(
    (question) => question.status === 'ESCALATED',
  ).length

  return (
    <DesignShell active='concept'>
      <div
        className={cn(
          'mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-10',
        )}
      >
        {/* Same header as /events and the other Concept pages: the serif
            display title via the shared PageHeader (`display`), so this page
            opens exactly like the Brief and Big Idea rather than a hand-rolled
            sans heading. */}
        <PageHeader
          display
          eyebrow='Concept · Brief'
          title='Open Questions'
          description='Turn gaps and contradictions from the Brief into owned decisions, then carry the approved answers into the event plan.'
        />

        <div className={cn('mt-8')}>
          {!eventId || issues.isLoading ? (
            <OpenQuestionsLoading />
          ) : issues.isError ? (
            <EmptyState
              className={cn('min-h-80 bg-surface border border-border')}
              icon={<Icon name='Warning2' size={20} />}
              title='Open Questions could not be loaded'
              description='The decision queue is temporarily unavailable. Your existing questions and answers have not been changed.'
              actions={
                <MainButton
                  onClick={() => void issues.refetch()}
                  size='sm'
                  variant='primary'
                >
                  Try again
                </MainButton>
              }
            />
          ) : questions.length === 0 ? (
            <EmptyState
              className={cn('min-h-96 bg-surface border border-border')}
              icon={<Icon name='TickCircle' size={20} />}
              title='The brief has no open decisions'
              description='When the Brief identifies missing information or a conflicting value, it will arrive here with its source context intact.'
              actions={
                <MainButton
                  href={`/events/${eventId}/concept/brief`}
                  size='sm'
                  variant='primary'
                >
                  Review the brief
                </MainButton>
              }
            />
          ) : (
            <div className={cn('space-y-9')}>
              <DecisionOverview
                awaitingClientCount={awaitingClientCount}
                eventId={eventId}
                openCount={openQuestions.length}
                resolvedCount={resolvedCount}
                totalCount={questions.length}
                unassignedCount={unassignedCount}
              />

              <section aria-labelledby='decision-queue-heading'>
                <div
                  className={cn(
                    'flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between',
                  )}
                >
                  <div>
                    <h2
                      className={cn(
                        'mt-2 text-xl font-semibold text-foreground',
                      )}
                      id='decision-queue-heading'
                    >
                      Decision queue
                    </h2>
                    <p
                      className={cn('mt-1 text-sm leading-relaxed font-light')}
                    >
                      Work from the highest-impact question, assign an owner, or
                      ask the client when the team cannot decide internally.
                    </p>
                  </div>
                </div>

                {unassignedCount > 0 ? (
                  <InlineNotice
                    className={cn('mt-5')}
                    icon={<Icon name='User' size={14} />}
                    title={`${unassignedCount} question${unassignedCount === 1 ? '' : 's'} need an owner`}
                    tone='warn'
                  >
                    Assign ownership before the questions become invisible work
                    or delay the Brief handoff.
                  </InlineNotice>
                ) : null}

                <div className={cn('mt-5')}>
                  <ClarificationQuestionsPanel
                    appearance='workspace'
                    eventId={eventId}
                    layout='grid'
                    resolvedOnly={false}
                    showHeader={false}
                    showFilters
                    showSectionIntro={false}
                  />
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </DesignShell>
  )
}
