'use client'

import { useParams } from 'next/navigation'
import { DesignShell } from '../dashboards/shared/design-shell'
import { ClarificationQuestionsPanel } from '../planning/clarification-questions-panel'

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
            <div className='mt-8'>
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
