'use client'

import { AppDialog } from '@eventorch/ui/components/app-dialog'
import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import { Skeleton } from '@eventorch/ui/components/skeleton'
import { PageContainer } from '@eventorch/ui/components/page-container'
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
import { useEffect, useRef, useState } from 'react'
import { feedback } from '@/lib/tools/feedback'
import {
  useBriefUnderstanding,
  useBriefVersions,
  usePlanningDashboardSnapshotByEvent,
} from '../../hooks/use-corporate-plan'
import { BriefEngine } from '../brief/brief-engine'
import {
  BriefUnderstandingMenu,
  UnderstandingContent,
} from './understanding-view'
import {
  BriefChapterProgress,
  BriefUnderstandingMeta,
  BriefUnderstandingReviewPanel,
  UNDERSTANDING_CHAPTER_COUNT,
} from '../dashboards/brief-understanding-document'
import { DesignShell } from '../dashboards/shared/design-shell'
import { BriefPageBody } from './brief-page-body'
import { EventActionGuard } from '../../components/event-permission-guard'
import { PlanGenerationLoader } from '../../components/plan-generation-loader'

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
  const [briefDialogOpen, setBriefDialogOpen] = useState(false)
  const [isBriefProcessing, setIsBriefProcessing] = useState(false)
  const [activeTab, setActiveTab] = useState('understanding')
  const wasReadyToShare = useRef<boolean | null>(null)
  const hasUnderstanding = understandingQuery.data != null
  const briefVersionsQuery = useBriefVersions(eventId)
  const briefVersions = briefVersionsQuery.data ?? []
  const confirmedChapterCount =
    understandingQuery.data?.confirmedChapters?.length ?? 0
  const readyToShare = confirmedChapterCount >= UNDERSTANDING_CHAPTER_COUNT
  const reviewAtTop =
    readyToShare || understandingQuery.data?.status !== 'DRAFT'

  const reviewPanel =
    planId && understandingQuery.data ? (
      <EventActionGuard action='APPROVE_PLAN' eventId={eventId} fallback={null}>
        <div
          className={cn('mt-7 w-full scroll-mt-24')}
          id={readyToShare ? 'brief-client-review' : undefined}
        >
          <BriefUnderstandingReviewPanel
            allChaptersConfirmed={readyToShare}
            clientContacts={snapshotQuery.data?.overview.clientContacts ?? []}
            confirmedUnedited={understandingQuery.data.status === 'CONFIRMED'}
            eventId={eventId}
            latestVersionNumber={understandingQuery.data.latestVersionNumber}
            planId={planId}
          />
        </div>
      </EventActionGuard>
    ) : null

  useEffect(() => {
    if (!understandingQuery.data) return
    if (
      wasReadyToShare.current === false &&
      readyToShare &&
      activeTab === 'understanding'
    ) {
      window.requestAnimationFrame(() => {
        document
          .getElementById('brief-client-review')
          ?.scrollIntoView({ block: 'start' })
      })
    }
    wasReadyToShare.current = readyToShare
  }, [activeTab, readyToShare, understandingQuery.data])

  return (
    <DesignShell active='concept'>
      <>
        {eventId && (
          <AppDialog
            className={cn('sm:max-w-4xl')}
            description={
              isBriefProcessing
                ? 'Eventorch is preparing the brief for review.'
                : 'Add the brief the client sent you.'
            }
            onOpenChange={(open) => {
              if (!isBriefProcessing) setBriefDialogOpen(open)
            }}
            open={briefDialogOpen}
            title={isBriefProcessing ? 'Preparing your brief' : 'Upload event brief'}
          >
            <div hidden={isBriefProcessing}>
              <p
                className={cn(
                  'mb-4 text-sm leading-relaxed text-foreground-muted',
                )}
              >
                Paste the client brief below. You can review the event details
                before sharing them with the client.
              </p>
              <BriefEngine
                eventId={eventId}
                onCancel={() => setBriefDialogOpen(false)}
                onProcessingChange={setIsBriefProcessing}
                onSuccess={() => {
                  setBriefDialogOpen(false)
                  feedback.success(
                    'Brief saved',
                    'Review the updated brief before sharing it.',
                  )
                }}
              />
            </div>
            {isBriefProcessing ? (
              <div className={cn('flex justify-center')}>
                <PlanGenerationLoader phase='analyzing' />
              </div>
            ) : null}
          </AppDialog>
        )}

        <PageContainer>
          <PageHeader
            title='Event Brief'
            description='Check each chapter, make corrections, and share the finished brief with the client.'
            actions={
              <>
                {snapshotQuery.data &&
                !snapshotQuery.data.overview.conceptLocked ? (
                  <EventActionGuard action='EDIT_CONCEPT' eventId={eventId}>
                    <MainButton
                      onClick={() => setBriefDialogOpen(true)}
                      type='button'
                      variant={hasUnderstanding ? 'primaryOutline' : 'primary'}
                      size='sm'
                      className={cn('h-9')}
                    >
                      <Icon
                        className={cn('mr-2 size-4')}
                        name='DocumentUpload'
                      />
                      {hasUnderstanding ? 'Add updated brief' : 'Upload brief'}
                    </MainButton>
                  </EventActionGuard>
                ) : null}
                {hasUnderstanding && <BriefUnderstandingMenu planId={planId} />}
              </>
            }
          />

          {reviewAtTop ? reviewPanel : null}

          <Tabs
            className={cn('mt-16 gap-0')}
            onValueChange={setActiveTab}
            value={activeTab}
          >
            <TabsList>
              <TabsTrigger value='understanding'>Review brief</TabsTrigger>
              <TabsTrigger value='sources'>
                Uploaded briefs
                {briefVersionsQuery.isLoading
                  ? ''
                  : ` (${briefVersions.length})`}
              </TabsTrigger>
            </TabsList>
            <TabsContent className={cn('mt-6')} value='understanding'>
              <UnderstandingContent
                embedded
                onUploadBrief={() => setBriefDialogOpen(true)}
                showReviewPanel={false}
                metaContent={
                  understandingQuery.data ? (
                    <div className={cn('flex flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1')}>
                      <BriefUnderstandingMeta
                        compact
                        understanding={understandingQuery.data}
                      />
                      <div className={cn('[&>p]:ml-0 [&>p]:text-[11px]')}>
                        <BriefChapterProgress
                          understanding={understandingQuery.data}
                        />
                      </div>
                    </div>
                  ) : null
                }
              />
            </TabsContent>
            <TabsContent className={cn('mt-6')} value='sources'>
              {briefVersionsQuery.isLoading ? (
                <Skeleton className={cn('mt-8 h-48 w-full rounded-lg')} />
              ) : briefVersionsQuery.isError ? (
                <InlineNotice
                  className={cn('mt-8')}
                  title='Could not load source briefs'
                  tone='warn'
                >
                  <div className={cn('flex flex-wrap items-center gap-3')}>
                    <span>Try again to see the uploaded briefs.</span>
                    <MainButton
                      onClick={() => briefVersionsQuery.refetch()}
                      size='sm'
                      type='button'
                      variant='outline'
                    >
                      Retry
                    </MainButton>
                  </div>
                </InlineNotice>
              ) : (
                <BriefPageBody eventId={eventId} versions={briefVersions} />
              )}
            </TabsContent>
          </Tabs>
        </PageContainer>
      </>
    </DesignShell>
  )
}
