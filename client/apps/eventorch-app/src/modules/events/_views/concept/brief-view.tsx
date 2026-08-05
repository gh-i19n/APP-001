'use client'

import { AppDialog } from '@eventorch/ui/components/app-dialog'
import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import { PageHeader } from '@eventorch/ui/components/page-header'
import { Progress } from '@eventorch/ui/components/progress'
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@eventorch/ui/components/tabs'
import { MainButton } from '@eventorch/ui/lib/button/index'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { cn } from '@eventorch/ui/lib/utils'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import {
  useBriefUnderstanding,
  useBriefVersions,
  usePlanningDashboardSnapshotByEvent,
} from '../../hooks/use-corporate-plan'
import { EditEventForm } from '../catalog/edit-event-form'
import { BriefEngine } from '../brief/brief-engine'
import {
  BriefUnderstandingMenu,
  UnderstandingContent,
} from './understanding-view'
import { UNDERSTANDING_CHAPTER_COUNT } from '../dashboards/brief-understanding-document'
import { DesignShell } from '../dashboards/shared/design-shell'
import { BriefPageBody } from './brief-page-body'

const understandingStatusLabel: Record<string, string> = {
  DRAFT: 'Draft',
  UNDER_REVIEW: 'Under review',
  CHANGES_REQUESTED: 'Changes requested',
  CONFIRMED: 'Client confirmed',
}

/**
 * The canonical Brief workspace keeps the interpreted planning document in
 * focus and moves uploaded source history into a supporting evidence tab.
 * This preserves one page for intake, review, editing, and client confirmation
 * without forcing every layer of that workflow into one continuous scroll.
 */
export function BriefView() {
  const params = useParams<{ readonly eventId?: string }>()
  const eventId =
    typeof params.eventId === 'string' ? params.eventId : undefined
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId)
  const planId = snapshotQuery.data?.overview.planId
  const understandingQuery = useBriefUnderstanding(planId)
  const [editOpen, setEditOpen] = useState(false)
  const [briefDialogOpen, setBriefDialogOpen] = useState(false)
  const [briefFeedback, setBriefFeedback] = useState<string | null>(null)
  const hasUnderstanding = understandingQuery.data != null
  const briefVersions = useBriefVersions(eventId).data ?? []
  const confirmedChapterCount =
    understandingQuery.data?.confirmedChapters?.length ?? 0
  const chapterProgress = Math.min(
    Math.round((confirmedChapterCount / UNDERSTANDING_CHAPTER_COUNT) * 100),
    100,
  )
  const status = understandingQuery.data
    ? (understandingStatusLabel[understandingQuery.data.status] ??
      understandingQuery.data.status)
    : 'Awaiting source'

  return (
    <DesignShell active='concept'>
      {(data) => {
        const overview = snapshotQuery.data?.overview
        return (
          <>
            {overview && eventId ? (
              <EditEventForm
                defaults={{
                  name: overview.eventName ?? '',
                  eventType: overview.category ?? null,
                  venueName: overview.venueName,
                  venueAddress: overview.venueAddress,
                  timezone: overview.timezone ?? null,
                  startDate: overview.startDate,
                  endDate: overview.endDate,
                  description: overview.description ?? null,
                  attendeeCount: overview.attendeeCount,
                  planningBudget:
                    overview.planningBudget != null
                      ? Number(overview.planningBudget)
                      : null,
                  corporateClient: overview.corporateClient,
                  leadPlannerName: overview.leadPlannerName,
                  leadPlannerId: overview.leadPlannerId,
                  planningDeadline: overview.planningDeadline,
                  planningCurrency: overview.planningCurrency,
                }}
                eventId={overview.eventId ?? eventId}
                hasUnderstanding={hasUnderstanding}
                onOpenChange={setEditOpen}
                open={editOpen}
                planActive={data.capabilities.length > 0}
              />
            ) : null}

            {eventId ? (
              <AppDialog
                className={cn('sm:max-w-4xl')}
                description='Add the client source material used to build the Brief Understanding.'
                onOpenChange={setBriefDialogOpen}
                open={briefDialogOpen}
                title='Upload event brief'
              >
                <p
                  className={cn(
                    'mb-4 text-sm leading-relaxed text-foreground-muted',
                  )}
                >
                  Paste the client brief below. Eventorch will extract the event
                  context, objectives, audience, requirements, and constraints
                  into a reviewable planning baseline.
                </p>
                <BriefEngine
                  eventId={eventId}
                  onCancel={() => setBriefDialogOpen(false)}
                  onSuccess={() => {
                    setBriefDialogOpen(false)
                    setBriefFeedback(
                      'Brief saved. The Brief Understanding is ready for review.',
                    )
                  }}
                />
              </AppDialog>
            ) : null}

            <div
              className={cn(
                'mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-10',
              )}
            >
              {briefFeedback ? (
                <InlineNotice
                  className={cn('mb-7')}
                  title='Brief saved'
                  tone='ok'
                >
                  {briefFeedback}
                </InlineNotice>
              ) : null}

              {/* Same header as /events and the Concept overview: the serif
                  display title via the shared PageHeader (`display`), with the
                  source-upload actions in its right-aligned actions slot. */}
              <PageHeader
                display
                eyebrow='Concept · Brief'
                title='Event Brief'
                description='The shared planning baseline for what the event must achieve, who it serves, and the boundaries the team must respect.'
                actions={
                  <>
                    <MainButton
                      onClick={() => setBriefDialogOpen(true)}
                      type='button'
                      variant={hasUnderstanding ? 'outline' : 'primary'}
                      size="sm"
                      className={cn("h-9")}
                    >
                      <Icon className={cn('mr-2 size-4')} name='Upload' />
                      {hasUnderstanding ? 'Add new source' : 'Upload brief'}
                    </MainButton>
                    {hasUnderstanding ? (
                      <BriefUnderstandingMenu planId={planId} />
                    ) : null}
                  </>
                }
              />

              <section
                aria-label='Brief status'
                className={cn(
                  'mt-9 grid gap-5 rounded-2xl bg-surface-subtle p-5 shadow-xs sm:grid-cols-3 sm:items-center',
                )}
              >
                <BriefStatusFact label='Document status' value={status} />
                <BriefStatusFact
                  label='Current version'
                  value={
                    understandingQuery.data
                      ? `Version ${understandingQuery.data.latestVersionNumber}`
                      : 'Not generated'
                  }
                />
                <div>
                  <div
                    className={cn(
                      'mb-2 flex items-baseline justify-between gap-3',
                    )}
                  >
                    <span
                      className={cn(
                        'text-xs font-medium text-foreground-muted',
                      )}
                    >
                      Chapter confirmation
                    </span>
                    <span
                      className={cn(
                        'text-sm font-medium tabular-nums text-foreground',
                      )}
                    >
                      {confirmedChapterCount}/{UNDERSTANDING_CHAPTER_COUNT}
                    </span>
                  </div>
                  <Progress
                    aria-label={`${chapterProgress}% of Brief Understanding chapters confirmed`}
                    className={cn('h-1.5 bg-surface')}
                    indicatorClassName={cn('bg-primary')}
                    value={chapterProgress}
                  />
                </div>
              </section>

              <Tabs className={cn('mt-10 gap-0')} defaultValue='understanding'>
                <TabsList
                  className={cn('w-full justify-start overflow-x-auto')}
                >
                  <TabsTrigger value='understanding'>
                    Brief Understanding
                  </TabsTrigger>
                  <TabsTrigger value='sources'>
                    Source history&nbsp; {briefVersions.length}
                  </TabsTrigger>
                </TabsList>
                <TabsContent className={cn('mt-0')} value='understanding'>
                  <UnderstandingContent embedded />
                </TabsContent>
                <TabsContent className={cn('mt-0')} value='sources'>
                  <BriefPageBody eventId={eventId} versions={briefVersions} />
                </TabsContent>
              </Tabs>
            </div>
          </>
        )
      }}
    </DesignShell>
  )
}

/** Displays one compact piece of document metadata in the shared status band. */
function BriefStatusFact({
  label,
  value,
}: {
  readonly label: string
  readonly value: string
}) {
  return (
    <div>
      <p className={cn('text-xs font-medium text-foreground-muted')}>{label}</p>
      <p className={cn('mt-1 text-sm font-medium text-foreground')}>{value}</p>
    </div>
  )
}
