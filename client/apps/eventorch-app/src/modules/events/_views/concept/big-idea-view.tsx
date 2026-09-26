'use client'

import { cn } from '@eventorch/ui/lib/utils'
import { PageHeader } from '@eventorch/ui/components/page-header'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { DesignShell } from '../dashboards/shared/design-shell'
import { BigIdeaSection } from '../planning/big-idea-section'
import { ObjectivesEditor } from '../dashboards/objectives-editor'
import { ObjectivesDraftBanner } from '../dashboards/objectives-draft-banner'
import {
  useBigIdea,
  useObjectives,
  usePlanningDashboardSnapshotByEvent,
} from '../../hooks/use-corporate-plan'
import { useEventAuthorization } from '../../hooks/use-planner-event'
import { canEventAction } from '../../lib/event-authorization'

/** Keeps the direction primary and objectives available as a compact reference. */
export function BigIdeaView() {
  const params = useParams<{ readonly eventId?: string }>()
  const eventId =
    typeof params.eventId === 'string' ? params.eventId : undefined
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId)
  const planId = snapshotQuery.data?.overview.planId
  const bigIdeaQuery = useBigIdea(planId)
  const objectivesQuery = useObjectives(planId)
  const bigIdea = bigIdeaQuery.data
  const hasDirection = Boolean(bigIdea?.bigIdea || bigIdea?.theme)
  const showPrerequisiteGrid = !hasDirection && !bigIdeaQuery.isLoading && !bigIdeaQuery.isError
  const fillObjectiveEmptyState = showPrerequisiteGrid
    && (objectivesQuery.data?.length ?? 0) === 0
  const [objectiveEditorOpen, setObjectiveEditorOpen] = useState(false)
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
        <PageHeader
          title='Big Idea'
          description='Shape the event direction, then share it with the client for approval.'
        />

        <ConceptLayout
          eventId={eventId}
          planId={planId}
          readOnly={readOnly}
          hasDirection={hasDirection}
          showPrerequisiteGrid={showPrerequisiteGrid}
          fillObjectiveEmptyState={fillObjectiveEmptyState}
          objectiveEditorOpen={objectiveEditorOpen}
          onObjectiveEditorOpenChange={setObjectiveEditorOpen}
        />
      </section>
    </DesignShell>
  )
}

function ConceptLayout({
  eventId,
  planId,
  readOnly,
  hasDirection,
  showPrerequisiteGrid,
  fillObjectiveEmptyState,
  objectiveEditorOpen,
  onObjectiveEditorOpenChange,
}: {
  readonly eventId?: string
  readonly planId?: string
  readonly readOnly: boolean
  readonly hasDirection: boolean
  readonly showPrerequisiteGrid: boolean
  readonly fillObjectiveEmptyState: boolean
  readonly objectiveEditorOpen: boolean
  readonly onObjectiveEditorOpenChange: (open: boolean) => void
}) {
  const objectives = planId ? <aside
    className={cn(
      'min-w-0',
      fillObjectiveEmptyState && 'h-full',
      hasDirection && 'h-fit lg:sticky lg:top-24 lg:self-start',
    )}
    id='objectives'
  >
    <section
      className={cn(
        'rounded-lg bg-surface-subtle p-5',
        fillObjectiveEmptyState && 'flex h-full flex-col',
      )}
    >
      <h2 className='m-0 text-base font-semibold text-foreground'>
        Strategic objectives
      </h2>
      <p className='m-0 mt-1 mb-5 text-xs leading-relaxed text-foreground-muted'>
        The outcomes this direction should support.
      </p>
      <ObjectivesEditor
        className={fillObjectiveEmptyState ? 'min-h-0 flex-1' : undefined}
        planId={planId}
        eventId={eventId}
        onEditorOpenChange={onObjectiveEditorOpenChange}
        openEditor={objectiveEditorOpen}
        readOnly={readOnly}
      />
    </section>
    {!showPrerequisiteGrid ? (
      <div className='mt-5'>
        <ObjectivesDraftBanner eventId={eventId} planId={planId} canEdit={!readOnly} />
      </div>
    ) : null}
  </aside> : null

  const objectiveDraftBanner = planId ? (
    <ObjectivesDraftBanner eventId={eventId} planId={planId} canEdit={!readOnly} />
  ) : null

  return (
    <>
      <div
        className={cn(
          'mt-8 grid gap-8',
          showPrerequisiteGrid ? 'items-stretch' : 'items-start',
          showPrerequisiteGrid
            ? 'lg:grid-cols-[minmax(0,7fr)_minmax(16rem,3fr)]'
            : hasDirection && 'lg:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)]',
        )}
      >
        <section
          className={cn('min-w-0', showPrerequisiteGrid && 'h-full')}
          aria-label='Big Idea direction'
        >
          <BigIdeaSection
            onAddObjective={() => onObjectiveEditorOpenChange(true)}
          />
        </section>
        {objectives}
      </div>
      {showPrerequisiteGrid && objectiveDraftBanner ? (
        <div className='mt-5'>{objectiveDraftBanner}</div>
      ) : null}
    </>
  )
}
