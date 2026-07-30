'use client'

import { useParams } from 'next/navigation'
import { DesignShell } from '../dashboards/shared/design-shell'
import { BigIdeaSection } from '../planning/big-idea-section'
import { ObjectivesEditor } from '../dashboards/objectives-editor'
import { ObjectivesDraftBanner } from '../dashboards/objectives-draft-banner'
import { usePlanningDashboardSnapshotByEvent } from '../../hooks/use-corporate-plan'
import { useEventAuthorization } from '../../hooks/use-planner-event'
import { canEventAction } from '../../lib/event-authorization'
import { ConceptWorkflowContext } from './concept-workflow-context'

export function BigIdeaView() {
  const params = useParams<{ readonly eventId?: string }>()
  const eventId =
    typeof params.eventId === 'string' ? params.eventId : undefined
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId)
  const planId = snapshotQuery.data?.overview.planId
  const conceptLocked = snapshotQuery.data?.overview.conceptLocked ?? false
  const authorization = useEventAuthorization(eventId)
  const canEditConcept = canEventAction(
    authorization.data
      ? { role: authorization.data.myEventRole, permissions: authorization.data.myPermissions }
      : null,
    'EDIT_CONCEPT',
  )
  const readOnly = conceptLocked || !canEditConcept

  return (
    <DesignShell active='concept'>
      <ConceptWorkflowContext currentStep='direction' />
      <section className='mx-auto w-full max-w-7xl px-4 pb-14 pt-8 sm:px-6 lg:px-10'>
        <div>
          <p className='text-xs font-semibold uppercase tracking-widest text-accent'>
            Concept
          </p>
          <h1 className='mt-2 font-serif text-3xl font-semibold text-ink'>
            Big Idea
          </h1>
          <p className='mt-2 max-w-2xl text-sm leading-relaxed text-ink-4'>
            Turn the confirmed brief into a reviewable event strategy and client
            concept.
          </p>
          {planId ? (
            <>
              <ObjectivesDraftBanner
                className='mt-7'
                eventId={eventId}
                planId={planId}
                canEdit={!readOnly}
              />
              <div
                className='mt-7 rounded-lg border border-rule bg-card p-5'
                id='objectives'
              >
                <ObjectivesEditor
                  planId={planId}
                  eventId={eventId}
                  readOnly={readOnly}
                />
              </div>
            </>
          ) : null}
          <div className='mt-5'>
            <BigIdeaSection />
          </div>
        </div>
      </section>
    </DesignShell>
  )
}
