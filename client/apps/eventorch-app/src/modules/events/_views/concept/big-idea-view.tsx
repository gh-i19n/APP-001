'use client'

import { cn } from '@eventorch/ui/lib/utils'
import { useParams } from 'next/navigation'
import { DesignShell } from '../dashboards/shared/design-shell'
import { BigIdeaSection } from '../planning/big-idea-section'
import { ObjectivesEditor } from '../dashboards/objectives-editor'
import { ObjectivesDraftBanner } from '../dashboards/objectives-draft-banner'
import { usePlanningDashboardSnapshotByEvent } from '../../hooks/use-corporate-plan'
import { useEventAuthorization } from '../../hooks/use-planner-event'
import { canEventAction } from '../../lib/event-authorization'

/**
 * Hosts the Concept-stage creative direction as one strategy dossier. The
 * objectives remain the measurable foundation, while BigIdeaSection owns the
 * generated proposition, supporting guidance, review, and export workflow.
 */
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
      <section className={cn('mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-6 lg:px-10')}>
        <header className={cn('max-w-3xl')}>
          <p className={cn('text-xs font-semibold uppercase tracking-widest text-primary')}>
            Concept · Creative direction
          </p>
          <h1 className={cn('mt-3 font-serif text-4xl font-semibold tracking-tight text-foreground sm:text-5xl')}>
            Event Big Idea
          </h1>
          <p className={cn('mt-4 text-base leading-relaxed text-foreground-muted')}>
            Distil the confirmed brief into one memorable proposition, then
            translate it into the audience experience, message, and creative
            guardrails the delivery team can act on.
          </p>
        </header>

        {planId ? (
          <section
            className={cn('mt-10 rounded-2xl bg-surface p-5 shadow-xs sm:p-6')}
            id='objectives'
          >
            <div className={cn('mb-5 max-w-2xl')}>
              <h2 className={cn('text-xl font-semibold text-foreground')}>
                Strategic objectives
              </h2>
              <p className={cn('mt-2 text-sm leading-relaxed text-foreground-muted')}>
                These measurable outcomes are the test the creative direction
                must pass—not another list competing with the idea itself.
              </p>
            </div>
            <ObjectivesDraftBanner
              className={cn('mb-5')}
              eventId={eventId}
              planId={planId}
              canEdit={!readOnly}
            />
            <ObjectivesEditor
              planId={planId}
              eventId={eventId}
              readOnly={readOnly}
            />
          </section>
        ) : null}

        <section className={cn('mt-10')}>
          <div className={cn('mb-5 max-w-2xl')}>
            <p className={cn('text-xs font-semibold uppercase tracking-widest text-foreground-muted')}>
              Creative north star
            </p>
            <h2 className={cn('mt-2 text-xl font-semibold text-foreground')}>
              The direction every event decision should reinforce
            </h2>
          </div>
          <BigIdeaSection />
        </section>
      </section>
    </DesignShell>
  )
}
