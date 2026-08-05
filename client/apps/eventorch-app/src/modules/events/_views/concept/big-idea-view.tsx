'use client'

import { cn } from '@eventorch/ui/lib/utils'
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from '@eventorch/ui/components/resizable'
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
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
        }
      : null,
    'EDIT_CONCEPT',
  )
  const readOnly = conceptLocked || !canEditConcept

  return (
    <DesignShell active='concept'>
      <section
        className={cn(
          'mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-10',
        )}
      >
        <header className={cn('max-w-3xl')}>
          <p
            className={cn(
              'text-xs font-semibold uppercase tracking-widest text-primary',
            )}
          >
            Concept · Creative direction
          </p>
          <h1
            className={cn(
              'mt-3 font-sans text-4xl font-semibold tracking-tight text-foreground sm:text-5xl',
            )}
          >
            Event Big Idea
          </h1>
          <p
            className={cn(
              'mt-4 text-base leading-relaxed text-foreground-muted',
            )}
          >
            Distil the confirmed brief into one memorable proposition, then
            translate it into the audience experience, message, and creative
            guardrails the delivery team can act on.
          </p>
        </header>
        {/*
          The creative proposition and the objectives that test it are read
          side by side, but how much room each deserves is a per-planner
          judgement: someone drafting the Big Idea wants the left column wide,
          while someone auditing measurability wants the objectives list wide.
          A fixed 8/4 grid forced one answer on everyone, so the split is a
          drag handle instead. `autoSaveId` persists the planner's chosen
          split to localStorage, so it survives navigation and reloads.

          The left column grows freely — expanding a Strategic Foundation
          accordion pushes the page down, as it should. The objectives card
          instead sticks in place (see below) rather than stretching to match
          whatever the planner has opened on the left.

          Note the panels stay stretched (the flex default) rather than
          `items-start`. That looks backwards — stretching is what made the
          card grow before — but the fix belongs on the card, not the panel:
          `position: sticky` only travels within its own parent's box, so the
          right panel must span the full page height for the card to ride
          down it. `items-start` would shrink that panel to the card's own
          height and the card would never move. The card no longer stretches
          because it sizes to its content inside a full-height panel.

          The `style` overrides are load-bearing, not decoration.
          react-resizable-panels applies `height: 100%` and
          `overflow: hidden` to the group, and `overflow: hidden` to every
          panel, as *inline* styles — which no Tailwind class can beat. Left
          alone they would collapse this group to zero height (there is no
          fixed-height parent here) and clip the sticky card the moment it
          tried to detach. Clearing them is what lets the group size to its
          content and lets `position: sticky` escape the panel box.
        */}
        <ResizablePanelGroup
          autoSaveId='concept-big-idea-split'
          className={cn('mt-10')}
          direction='horizontal'
          style={{ height: 'auto', overflow: 'visible' }}
        >
          <ResizablePanel
            defaultSize={66}
            minSize={35}
            style={{ overflow: 'visible' }}
          >
            <section className={cn('pr-6')}>
              <div className={cn('mb-5 max-w-2xl')}>
                <p
                  className={cn(
                    'text-xs font-semibold uppercase tracking-widest text-foreground-muted',
                  )}
                >
                  Creative north star
                </p>
                <h2 className={cn('mt-2 text-xl font-semibold text-foreground')}>
                  The direction every event decision should reinforce
                </h2>
              </div>
              <BigIdeaSection />
            </section>
          </ResizablePanel>
          {planId ? (
            <>
              <ResizableHandle withHandle />
              <ResizablePanel
                className={cn('flex flex-col')}
                defaultSize={34}
                minSize={22}
                style={{ overflow: 'visible' }}
              >
                {/*
                  Sticky reference panel. The card sizes to its own content
                  and never scrolls internally — it rides along while the
                  planner scrolls the much longer proposition column past it,
                  so the objectives stay readable next to whatever section is
                  being reviewed.

                  `top-18` clears the shell's own `sticky top-0` header, which
                  is `h-14`; a smaller offset tucks the card underneath it.

                  `self-start` is what keeps it from stretching when an
                  accordion expands on the left: the panel around it stays
                  full height (sticky needs that room to travel), while the
                  card itself opts out of the stretch and keeps its own
                  content height.
                */}
                <section
                  className={cn(
                    'sticky top-18 ml-6 self-start rounded-2xl bg-surface p-5 shadow-xs sm:p-6',
                  )}
                  id='objectives'
                >
                  <div className={cn('mb-5 max-w-2xl')}>
                    <h2
                      className={cn('text-lg font-semibold text-foreground')}
                    >
                      Strategic objectives
                    </h2>
                    <p
                      className={cn(
                        'mt-2 text-xs leading-relaxed text-foreground-muted',
                      )}
                    >
                      These measurable outcomes are the test the creative
                      direction must pass—not another list competing with the
                      idea itself.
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
              </ResizablePanel>
            </>
          ) : null}
        </ResizablePanelGroup>
      </section>
    </DesignShell>
  )
}
