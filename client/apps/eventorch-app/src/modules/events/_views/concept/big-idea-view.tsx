'use client'

import { cn } from '@eventorch/ui/lib/utils'
import { PageHeader } from '@eventorch/ui/components/page-header'
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from '@eventorch/ui/components/resizable'
import { useIsMobile } from '@eventorch/ui/hooks'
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
        {/* Same header as /events and the other Concept pages: the serif
            display title via the shared PageHeader (`display`). The primary
            lifecycle action — sharing the Big Idea with the client for approval
            — lives in the header actions slot (like "Add new source" on the
            Brief page), rather than inside the blueprint toolbar. BigIdeaSection
            renders only that CTA here via slot="share", and shows nothing until
            there is a generated Big Idea to share. */}
        <PageHeader
          display
          eyebrow='Concept · Creative direction'
          title='Event Big Idea'
          description='Distil the confirmed brief into one memorable proposition, then translate it into the audience experience, message, and creative guardrails the delivery team can act on.'
          actions={<BigIdeaSection slot='share' />}
        />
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
        <ConceptLayout
          eventId={eventId}
          planId={planId}
          readOnly={readOnly}
        />
      </section>
    </DesignShell>
  )
}

/**
 * The Big Idea page reads as two columns — the creative proposition and the
 * objectives that test it — but only on a screen wide enough to hold them side
 * by side. This builds both content blocks once and renders exactly one layout
 * for the viewport:
 *
 * - `md` and up: the drag-resizable split (react-resizable-panels), so a
 *   planner can widen whichever side they're working on. Handles and a fixed
 *   horizontal split are a desktop affordance.
 * - below `md`: a plain stacked flex column, full width, objectives first
 *   (the quick measurable reference) then the longer Big Idea beneath. The
 *   objectives also stop being sticky here — there's nothing to ride alongside
 *   when stacked.
 *
 * Why a JS breakpoint (`useIsMobile`) instead of Tailwind `hidden`/`md:flex`:
 * `ResizablePanelGroup` sets its own `display` as an *inline* style, which no
 * CSS class can override — so a `hidden` class can't actually hide it, and both
 * layouts would render at once on mobile. Mounting one branch at a time is the
 * only reliable switch, and it also means only one `#objectives` anchor ever
 * exists in the DOM.
 *
 * `useIsMobile` is `false` on the server and first paint, so the desktop split
 * renders first and corrects to the stacked layout on mount — the right default
 * for a resizable surface.
 */
function ConceptLayout({
  eventId,
  planId,
  readOnly,
}: {
  readonly eventId?: string
  readonly planId?: string
  readonly readOnly: boolean
}) {
  const isMobile = useIsMobile()

  // Block one: the strategy dossier heading and the generated Big Idea.
  const dossierColumn = (
    <section>
      <div className={cn('mb-5 max-w-2xl')}>
        <p
          className={cn(
            'text-xs font-semibold capitalize tracking-widest text-foreground-muted',
          )}
        >
          Event Strategy Dossier
        </p>
        <h2 className={cn('mt-2 text-xl font-medium text-foreground')}>
          The direction every event decision should reinforce
        </h2>
      </div>
      <BigIdeaSection />
    </section>
  )

  // Block two: the objectives reference card. `sticky` and its offsets only
  // switch on at `md`, so when stacked on mobile it flows as a normal
  // full-width card instead of trying to pin to a scroll it no longer sits
  // beside. Only one layout mounts at a time, so the `id` anchor is always safe.
  const objectivesPanel = planId ? (
    <section
      className={cn(
        'rounded-2xl bg-surface p-5 border border-border sm:p-6',
        'md:sticky md:top-18 md:self-start',
      )}
      id='objectives'
    >
      <div className={cn('mb-5 max-w-2xl')}>
        <h2 className={cn('text-xl font-medium text-foreground')}>
          Strategic objectives
        </h2>
        <p className={cn('mt-2 text-sm leading-relaxed text-foreground-muted')}>
          Objectives are ranked by priority and measured by target.
        </p>
      </div>
      <ObjectivesDraftBanner
        className={cn('mb-5')}
        eventId={eventId}
        planId={planId}
        canEdit={!readOnly}
      />
      <ObjectivesEditor planId={planId} eventId={eventId} readOnly={readOnly} />
    </section>
  ) : null

  // Mobile: a plain stacked column — objectives first, Big Idea beneath.
  if (isMobile) {
    return (
      <div className={cn('mt-10 flex flex-col gap-8')}>
        {objectivesPanel}
        {dossierColumn}
      </div>
    )
  }

  // Desktop: the drag-resizable side-by-side split.
  return (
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
        <div className={cn('pr-6')}>{dossierColumn}</div>
      </ResizablePanel>
      {objectivesPanel ? (
        <>
          <ResizableHandle withHandle />
          <ResizablePanel
            className={cn('flex flex-col')}
            defaultSize={34}
            minSize={22}
            style={{ overflow: 'visible' }}
          >
            <div className={cn('ml-6')}>{objectivesPanel}</div>
          </ResizablePanel>
        </>
      ) : null}
    </ResizablePanelGroup>
  )
}
