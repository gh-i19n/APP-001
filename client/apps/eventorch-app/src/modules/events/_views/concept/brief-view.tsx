'use client'

import { AppDialog } from '@eventorch/ui/components/app-dialog'
import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import { PageHeader } from '@eventorch/ui/components/page-header'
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
import {
  BriefUnderstandingMeta,
  BriefUnderstandingReviewPanel,
  UNDERSTANDING_CHAPTER_COUNT,
} from '../dashboards/brief-understanding-document'
import { BriefStatusPanel } from '../dashboards/brief-status-panel'
import { DesignShell } from '../dashboards/shared/design-shell'
import { BriefPageBody } from './brief-page-body'
import { EventActionGuard } from '../../components/event-permission-guard'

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

  return (
    <DesignShell active='concept'>
      {(data) => {
        const overview = snapshotQuery.data?.overview
        return (
          <>
            {overview && eventId && (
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
            )}

            {eventId && (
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
            )}

            <div
              className={cn(
                'mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-10',
              )}
            >
              {briefFeedback && (
                <InlineNotice
                  className={cn('mb-7')}
                  title='Brief saved'
                  tone='ok'
                >
                  {briefFeedback}
                </InlineNotice>
              )}

              {/* Same header as /events and the Concept overview: the serif
                  display title via the shared PageHeader (`display`), with the
                  source-upload actions in its right-aligned actions slot. */}
              <PageHeader
                title='Event Brief'
                description='The shared planning baseline for what the event must achieve, who it serves, and the boundaries the team must respect.'
                actions={
                  <>
                    <MainButton
                      onClick={() => setBriefDialogOpen(true)}
                      type='button'
                      variant={hasUnderstanding ? 'primaryOutline' : 'primary'}
                      size='sm'
                      className={cn('h-9')}
                    >
                      <Icon className={cn('mr-2 size-4')} name='DocumentUpload' />
                      {hasUnderstanding ? 'Add new source' : 'Upload brief'}
                    </MainButton>
                    {hasUnderstanding && (
                      <BriefUnderstandingMenu planId={planId} />
                    )}
                  </>
                }
              />

              {/* One quiet reference band: the document's live status over a
                  hairline over the static event facts. This replaces the two
                  competing filled cards that previously stacked here and pulled
                  attention off the chapter list below. */}
              <BriefStatusPanel
                footer={
                  planId && understandingQuery.data ? (
                    <EventActionGuard
                      action='EDIT_CONCEPT'
                      eventId={eventId}
                      fallback={null}
                    >
                      <BriefUnderstandingReviewPanel
                        allChaptersConfirmed={
                          confirmedChapterCount >= UNDERSTANDING_CHAPTER_COUNT
                        }
                        clientContacts={
                          snapshotQuery.data?.overview.clientContacts ?? []
                        }
                        confirmedUnedited={
                          understandingQuery.data.status === 'CONFIRMED'
                        }
                        eventId={eventId}
                        latestVersionNumber={
                          understandingQuery.data.latestVersionNumber
                        }
                        planId={planId}
                      />
                    </EventActionGuard>
                  ) : null
                }
                overview={snapshotQuery.data?.overview}
                status={
                  understandingQuery.data ? (
                    <BriefUnderstandingMeta
                      understanding={understandingQuery.data}
                    />
                  ) : null
                }
              />

              <Tabs className={cn('mt-20 gap-0')} defaultValue='understanding'>
                <TabsList
                  className={cn(
                    'h-9 rounded-xl border-0 bg-surface-subtle p-1',
                  )}
                  variant='pill'
                >
                  <TabsTrigger
                    className={cn(
                      'rounded-lg px-3 py-1 data-[state=active]:border-border data-[state=active]:shadow-sm',
                    )}
                    value='understanding'
                  >
                    Brief Understanding
                  </TabsTrigger>
                  <TabsTrigger
                    className={cn(
                      'rounded-lg px-3 py-1 data-[state=active]:border-border data-[state=active]:shadow-sm',
                    )}
                    value='sources'
                  >
                    Source history&nbsp; {briefVersions.length}
                  </TabsTrigger>
                </TabsList>
                <TabsContent className={cn('mt-0')} value='understanding'>
                  <UnderstandingContent
                    embedded
                    onUploadBrief={() => setBriefDialogOpen(true)}
                    showReviewPanel={false}
                  />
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
