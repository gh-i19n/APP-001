'use client'

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@eventorch/ui/components/alert'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@eventorch/ui/components/empty'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { useParams } from 'next/navigation'
import { usePlanningIssues } from '../../hooks/use-corporate-plan'
import { DesignShell } from '../dashboards/shared/design-shell'
import {
  ClarificationQuestionsPanel,
  isClarificationQuestion,
} from '../planning/clarification-questions-panel'

/** Returns whether an issue has already left the active clarification queue. */
function isClosedQuestion(status: string) {
  return ['RESOLVED', 'DISMISSED', 'CLOSED'].includes(status)
}

/**
 * Explains the current question workload before the planner enters the queue.
 *
 * The queue owns assignment and resolution actions. This summary only answers
 * the first orientation questions: whether there is work to do and whether it
 * has an owner.
 */
function OpenQuestionStatus({ eventId }: { readonly eventId: string }) {
  const issues = usePlanningIssues(eventId)

  if (issues.isLoading) return null

  const openQuestions = (issues.data ?? []).filter(
    (issue) => isClarificationQuestion(issue) && !isClosedQuestion(issue.status),
  )
  const unassignedCount = openQuestions.filter(
    (issue) => issue.assignedTo === null,
  ).length

  /*
   * Nothing to clarify is an *absence of work*, not a status alert — so it
   * uses the shared Empty primitive (the same treatment as the other "nothing
   * here yet" states across Concept and Coordination) rather than a coloured
   * Alert. The Alert form is reserved for the branch below, where open
   * questions genuinely demand attention.
   */
  if (openQuestions.length === 0) {
    return (
      <Empty className='border border-rule-2 bg-eo-card'>
        <EmptyHeader>
          <EmptyMedia variant='icon'>
            <Icon name='CheckCircle' size={20} />
          </EmptyMedia>
          <EmptyTitle>No clarification questions need attention</EmptyTitle>
          <EmptyDescription>
            When the Brief Understanding identifies a gap or conflict, it will
            appear here for assignment, resolution, or client escalation.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <Alert className='border-warning/30 bg-warning-tint text-warning'>
      <Icon name='AlertCircle' size={16} />
      <AlertTitle>
        {openQuestions.length} clarification question
        {openQuestions.length === 1 ? '' : 's'} need attention
      </AlertTitle>
      <AlertDescription className='text-warning'>
        {unassignedCount > 0
          ? `${unassignedCount} still need${unassignedCount === 1 ? 's' : ''} an owner. Assign or resolve each question below before moving on to Direction.`
          : 'Each question has an owner. Resolve the answers below before moving on to Direction.'}
      </AlertDescription>
    </Alert>
  )
}

/**
 * Keeps clarification work in one Concept checkpoint with clear ownership and
 * resolution actions, rather than scattering questions through plan screens.
 */
export function OpenQuestionsView() {
  const params = useParams<{ readonly eventId?: string }>()
  const eventId =
    typeof params.eventId === 'string' ? params.eventId : undefined

  return (
    <DesignShell active='concept'>
      <section className='mx-auto w-full max-w-7xl px-4 pb-14 pt-8 sm:px-6 lg:px-10'>
        <div>
          <p className='text-xs font-semibold uppercase tracking-widest text-accent'>
            Concept
          </p>
          <h1 className='mt-2 font-serif text-3xl font-semibold text-ink'>
            Open Questions
          </h1>
          <p className='mt-2 max-w-2xl text-sm leading-relaxed text-ink-4'>
            Assign unresolved questions, discuss them in context, and convert
            the answers into plan changes.
          </p>
          {eventId ? (
            <div className='mt-8 space-y-5'>
              <OpenQuestionStatus eventId={eventId} />
              <ClarificationQuestionsPanel
                eventId={eventId}
                layout='list'
                resolvedOnly={false}
                showHeader={false}
                showSectionIntro={false}
              />
            </div>
          ) : null}
        </div>
      </section>
    </DesignShell>
  )
}
