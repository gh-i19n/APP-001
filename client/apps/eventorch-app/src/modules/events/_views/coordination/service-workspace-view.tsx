'use client'

import { EmptyState } from '@eventorch/ui/components/empty-state'
import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import { NumericText } from '@eventorch/ui/components/numeric-text'
import { PageHeader } from '@eventorch/ui/components/page-header'
import { Skeleton } from '@eventorch/ui/components/skeleton'
import { MainButton } from '@eventorch/ui/lib/button'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { cn } from '@eventorch/ui/lib/utils'
import { useParams } from 'next/navigation'
import { useMemo, useState } from 'react'
import {
  useAwardRfpProposalMutation,
  useCoordinationCommercialWorkspace,
  useCreateProcurementRfpMutation,
  useIssueProcurementRfpMutation,
  useProcurementWorkspace,
  useRecommendRfpProposalMutation,
  useRecordRfpProposalMutation,
  useShortlistRfpVendorMutation,
  useTransitionPackageEngagementMutation,
} from '../../hooks/use-corporate-plan'
import { useEventAuthorization } from '../../hooks/use-planner-event'
import { canEventAction } from '../../lib/event-authorization'
import type {
  DeliveryPackage,
  ServiceEngagement,
  ServiceEngagementStatus,
} from '../../types/coordination-commercial'
import type { RfpCandidate } from '../../types/procurement'
import { DesignShell } from '../dashboards/shared/design-shell'
import { ENGAGEMENT_STATUS_LABELS } from './planner-language'
import { CreateRfpDialog } from './rfp-builder/create-rfp-dialog'
import { RecordRfpProposalDialog } from './rfp-builder/record-rfp-proposal-dialog'
import { RfpWorkingPanel } from './rfp-builder/rfp-working-panel'
import { ServiceDeliverablesPanel } from './rfp-builder/service-deliverables-panel'
import { ShortlistRfpVendorDialog } from './rfp-builder/shortlist-rfp-vendor-dialog'
import {
  ServiceLifecycleRail,
  type ServiceLifecycleStage,
  type ServiceLifecycleStageState,
} from './rfp-builder/service-lifecycle-rail'

/** Formats a commercial figure with the given currency, no decimals. */
function formatMoney(
  amount: number | null | undefined,
  currency: string,
): string {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount ?? 0)
}

/** Turns an ISO date into a short human month/day/year, or null if absent. */
function formatDate(iso: string | null): string | null {
  if (!iso) return null
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return null
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed)
}

// The seven planner-facing life stages, in order — the projection of the raw
// thirteen-state engagement lifecycle a planner actually reasons about.
const RAIL_STAGES = [
  { key: 'defined', label: 'Defined' },
  { key: 'estimated', label: 'Estimated' },
  { key: 'sourcing', label: 'Sourcing' },
  { key: 'awarded', label: 'Awarded' },
  { key: 'committed', label: 'Committed' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'accepted', label: 'Accepted' },
] as const

// The rail index of the *current* (in-progress) stage for each raw status.
// Everything before it is done, everything after is upcoming; 7 means complete.
const CURRENT_INDEX_BY_STATUS: Record<ServiceEngagementStatus, number> = {
  NEED_IDENTIFIED: 1,
  BRIEF_READY: 2,
  SOURCING: 2,
  QUOTES_RECEIVED: 2,
  RECOMMENDED: 3,
  AWARD_PENDING: 3,
  AWARDED: 4,
  CONTRACTED: 5,
  IN_DELIVERY: 5,
  DELIVERED: 6,
  ACCEPTED: 7,
  CLOSED: 7,
  CANCELLED: 0,
}

/**
 * The index of the service's current stage on the rail. An existing cost
 * estimate means "Estimated" is already behind us, so the current stage is at
 * least "Sourcing" even if the raw status has not formally advanced.
 */
function currentStageIndex(engagement: ServiceEngagement): number {
  const base = CURRENT_INDEX_BY_STATUS[engagement.lifecycleStatus]
  return engagement.estimatedAmount ? Math.max(base, 2) : base
}

/** Marks each rail stage done / current / upcoming from the current index. */
function buildLifecycleStages(currentIndex: number): ServiceLifecycleStage[] {
  return RAIL_STAGES.map((stage, index) => {
    const state: ServiceLifecycleStageState =
      index < currentIndex
        ? 'done'
        : index === currentIndex
          ? 'current'
          : 'upcoming'
    return { key: stage.key, label: stage.label, state }
  })
}

/**
 * The Service Workspace — one external service's whole life on one page, on the
 * same restrained shell the other Coordination pages use: a serif page header,
 * a quiet facts panel, a scannable lifecycle checklist, then the live sourcing
 * work and the service's deliverables. It re-composes existing data and reuses
 * existing sourcing mutations — it introduces no new mutable state of its own.
 */
export function ServiceWorkspaceView() {
  const params = useParams<{
    readonly eventId?: string
    readonly serviceId?: string
  }>()
  const eventId =
    typeof params.eventId === 'string' ? params.eventId : undefined
  const serviceId =
    typeof params.serviceId === 'string' ? params.serviceId : undefined

  const commercial = useCoordinationCommercialWorkspace(eventId)
  const procurement = useProcurementWorkspace(eventId)
  const authorization = useEventAuthorization(eventId)
  const actor = authorization.data
    ? {
        role: authorization.data.myEventRole,
        permissions: authorization.data.myPermissions,
      }
    : null
  // Sourcing commits money and issues obligations to vendors, so every mutation
  // is gated on coordination governance; a read-only viewer sees the whole story
  // but none of the action controls.
  const canManage = canEventAction(actor, 'GOVERN_COORDINATION')

  const createRfp = useCreateProcurementRfpMutation(eventId)
  const shortlistVendor = useShortlistRfpVendorMutation(eventId)
  const issueRfp = useIssueProcurementRfpMutation(eventId)
  const recordProposal = useRecordRfpProposalMutation(eventId)
  const recommendProposal = useRecommendRfpProposalMutation(eventId)
  const awardProposal = useAwardRfpProposalMutation(eventId)
  const transitionEngagement = useTransitionPackageEngagementMutation(eventId)

  const [createRfpOpen, setCreateRfpOpen] = useState(false)
  const [shortlistOpen, setShortlistOpen] = useState(false)
  const [proposalCandidate, setProposalCandidate] =
    useState<RfpCandidate | null>(null)

  const currency =
    commercial.data?.budget?.currency ??
    commercial.data?.guardrail?.currency ??
    'GBP'

  // Resolve the engagement and its owning package from the id in the URL. We
  // scan every package (not just active ones) so a link to a since-cancelled
  // service still resolves to a real record rather than a false "not found".
  const resolved = useMemo<{
    readonly deliveryPackage: DeliveryPackage
    readonly engagement: ServiceEngagement
  } | null>(() => {
    for (const deliveryPackage of commercial.data?.packages ?? []) {
      const engagement = deliveryPackage.serviceEngagements.find(
        (candidate) => candidate.id === serviceId,
      )
      if (engagement) return { deliveryPackage, engagement }
    }
    return null
  }, [commercial.data?.packages, serviceId])

  // The freshest RFP for this service, read straight from procurement data.
  const rfp =
    procurement.data?.rfps.find(
      (item) => item.serviceEngagementId === serviceId,
    ) ?? null

  // This service's deliverables — the package's deliverables scoped to it.
  const deliverables = useMemo(
    () =>
      (resolved?.deliveryPackage.deliverables ?? []).filter(
        (deliverable) => deliverable.serviceEngagementId === serviceId,
      ),
    [resolved?.deliveryPackage.deliverables, serviceId],
  )

  const loading = commercial.isLoading || procurement.isLoading
  const isError = commercial.isError || procurement.isError

  /** Refetches both queries behind the page after a transient error. */
  const retry = () => {
    void commercial.refetch()
    void procurement.refetch()
  }

  const servicesHref = eventId
    ? `/events/${eventId}/coordination/services`
    : '#'
  const masterPlanHref =
    eventId && resolved
      ? `/events/${eventId}/coordination/master-plan?packageId=${resolved.deliveryPackage.id}`
      : null

  const engagement = resolved?.engagement ?? null
  const deliveryPackage = resolved?.deliveryPackage ?? null
  const isCancelled = engagement?.lifecycleStatus === 'CANCELLED'
  const uncosted = !engagement?.estimatedAmount
  const targetDate = engagement
    ? formatDate(engagement.targetDeliveryDate)
    : null
  const currentIndex = engagement ? currentStageIndex(engagement) : 0
  const stages = engagement ? buildLifecycleStages(currentIndex) : []
  const stepLabel =
    currentIndex >= RAIL_STAGES.length
      ? 'Complete'
      : `Step ${currentIndex + 1} of ${RAIL_STAGES.length}`

  return (
    <DesignShell active='coordination'>
      {() => (
        <section
          className={cn(
            'mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-10',
          )}
        >
          {loading ? (
            <div className={cn('space-y-6')}>
              <Skeleton className={cn('h-10 w-2/3 rounded-lg')} />
              <Skeleton className={cn('h-5 w-full max-w-xl rounded-md')} />
              <Skeleton className={cn('mt-2 h-28 w-full rounded-xl')} />
              <Skeleton className={cn('mt-4 h-64 w-full rounded-xl')} />
            </div>
          ) : isError ? (
            <>
              <PageHeader
                display
                description='We could not load this service just now.'
                eyebrow='Coordination · Service'
                title='Service workspace'
              />
              <InlineNotice
                className={cn('mt-6')}
                icon={<Icon name='AlertCircle' size={16} />}
                title='This service could not be loaded'
                tone='risk'
              >
                <div
                  className={cn(
                    'mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted',
                  )}
                >
                  <span>
                    We could not retrieve the workspace for this service.
                  </span>
                  <MainButton onClick={retry} size='sm' variant='outline'>
                    Try again
                  </MainButton>
                </div>
              </InlineNotice>
            </>
          ) : !resolved || !engagement || !deliveryPackage ? (
            <EmptyState
              className={cn('mt-4 bg-surface shadow-xs')}
              icon={<Icon name='Search' size={20} />}
              title='Service not found'
              description='This service no longer exists, or it belongs to a different event. Head back to the Services register to pick another.'
              actions={
                <MainButton href={servicesHref} variant='primary'>
                  Back to Services
                </MainButton>
              }
            />
          ) : (
            <>
              <PageHeader
                display
                description={engagement.brief}
                eyebrow='Coordination · Service'
                title={engagement.name}
              />

              {/* Facts panel: what this belongs to, what it costs, when it is
                  due, and where it stands — one quiet subtle surface, no borders,
                  the same grammar as Master Plan's commercial control. */}
              <section
                className={cn(
                  'mt-7 rounded-xl bg-surface-subtle px-5 py-5 shadow-xs lg:px-6',
                )}
              >
                <div className={cn('grid grid-cols-2 gap-5 lg:grid-cols-4')}>
                  <div>
                    <p className={cn('m-0 text-xs text-foreground-muted')}>
                      Owning package
                    </p>
                    <p
                      className={cn('m-0 mt-2 truncate text-sm font-semibold')}
                    >
                      {masterPlanHref ? (
                        <a
                          className={cn(
                            'text-foreground no-underline hover:text-primary',
                          )}
                          href={masterPlanHref}
                        >
                          {deliveryPackage.name}
                        </a>
                      ) : (
                        <span className={cn('text-foreground')}>
                          {deliveryPackage.name}
                        </span>
                      )}
                    </p>
                  </div>
                  <div>
                    <p className={cn('m-0 text-xs text-foreground-muted')}>
                      Estimated value
                    </p>
                    <p
                      className={cn(
                        'm-0 mt-2 text-sm font-semibold',
                        uncosted ? 'text-danger' : 'text-foreground',
                      )}
                    >
                      <NumericText>
                        {uncosted
                          ? 'Needs estimate'
                          : formatMoney(engagement.estimatedAmount, currency)}
                      </NumericText>
                    </p>
                  </div>
                  <div>
                    <p className={cn('m-0 text-xs text-foreground-muted')}>
                      Target delivery
                    </p>
                    <p
                      className={cn(
                        'm-0 mt-2 text-sm font-semibold text-foreground',
                      )}
                    >
                      <NumericText>{targetDate ?? 'Not set'}</NumericText>
                    </p>
                  </div>
                  <div>
                    <p className={cn('m-0 text-xs text-foreground-muted')}>
                      Current stage
                    </p>
                    <p
                      className={cn(
                        'm-0 mt-2 text-sm font-semibold text-foreground',
                      )}
                    >
                      {ENGAGEMENT_STATUS_LABELS[engagement.lifecycleStatus]}
                    </p>
                  </div>
                </div>
              </section>

              {isCancelled ? (
                <>
                  <InlineNotice
                    className={cn('mt-8')}
                    icon={<Icon name='AlertCircle' size={16} />}
                    title='This service engagement was cancelled'
                    tone='neutral'
                  >
                    It is kept for reference. Sourcing and delivery actions are
                    no longer available for a cancelled engagement.
                  </InlineNotice>
                  <div className={cn('mt-10')}>
                    <ServiceDeliverablesPanel deliverables={deliverables} />
                  </div>
                </>
              ) : (
                <>
                  {/* Sourcing (the large chunk) beside the lifecycle checklist,
                      so the live work leads and the journey rides alongside it
                      as a slim reference. */}
                  <div
                    className={cn(
                      'mt-10 grid items-start gap-8 lg:grid-cols-3',
                    )}
                  >
                    <div className={cn('lg:col-span-2 bg-surface p-6 shadow-xs rounded-xl')}>
                      <h2
                        className={cn(
                          'm-0 text-sm font-semibold text-foreground',
                        )}
                      >
                        Sourcing
                      </h2>
                      <div className={cn('mt-4')}>
                        <RfpWorkingPanel
                          canManage={canManage}
                          currency={currency}
                          need={resolved}
                          pending={{
                            issue: issueRfp.isPending,
                            recommend: recommendProposal.isPending,
                            award: awardProposal.isPending,
                            contract: transitionEngagement.isPending,
                          }}
                          showIdentity={false}
                          showScope={false}
                          onAward={(rfpId, proposalId) =>
                            awardProposal.mutate({ rfpId, proposalId })
                          }
                          onConfirmContract={() =>
                            transitionEngagement.mutate({
                              packageId: deliveryPackage.id,
                              engagementId: engagement.id,
                              status: 'CONTRACTED',
                            })
                          }
                          onIssueRfp={(rfpId) => issueRfp.mutate(rfpId)}
                          onPrepareRfp={() => setCreateRfpOpen(true)}
                          onRecommend={(rfpId, proposalId) =>
                            recommendProposal.mutate({ rfpId, proposalId })
                          }
                          onRecordProposal={(candidate) =>
                            setProposalCandidate(candidate)
                          }
                          onShortlist={() => setShortlistOpen(true)}
                          rfp={rfp}
                        />
                      </div>
                    </div>

                    <div className={cn('lg:col-span-1 bg-surface p-6 shadow-xs rounded-xl')}>
                      <div
                        className={cn(
                          'flex items-baseline justify-between gap-3',
                        )}
                      >
                        <h2
                          className={cn(
                            'm-0 text-sm font-semibold text-foreground',
                          )}
                        >
                          Service lifecycle
                        </h2>
                        <span className={cn('text-xs text-foreground-muted')}>
                          <NumericText>{stepLabel}</NumericText>
                        </span>
                      </div>
                      <ServiceLifecycleRail
                        className={cn('mt-4 sm:grid-cols-1')}
                        stages={stages}
                      />
                    </div>
                  </div>

                  {/* Deliverables: what the provider must hand over. */}
                  <div className={cn('mt-10 bg-surface p-6 shadow-xs rounded-xl')}>
                    <ServiceDeliverablesPanel deliverables={deliverables} />
                  </div>
                </>
              )}

              {!isCancelled ? (
                <CreateRfpDialog
                  isPending={createRfp.isPending}
                  open={createRfpOpen}
                  serviceBrief={engagement.brief}
                  serviceName={engagement.name}
                  onOpenChange={setCreateRfpOpen}
                  onSubmit={(input) =>
                    createRfp.mutate(
                      {
                        packageId: deliveryPackage.id,
                        engagementId: engagement.id,
                        ...input,
                      },
                      { onSuccess: () => setCreateRfpOpen(false) },
                    )
                  }
                />
              ) : null}

              {rfp ? (
                <ShortlistRfpVendorDialog
                  isPending={shortlistVendor.isPending}
                  open={shortlistOpen}
                  shortlistedProviderIds={rfp.candidates.map(
                    (candidate) => candidate.providerId,
                  )}
                  onOpenChange={setShortlistOpen}
                  onShortlist={(providerId) =>
                    shortlistVendor.mutate({ rfpId: rfp.id, providerId })
                  }
                />
              ) : null}

              {rfp && proposalCandidate ? (
                <RecordRfpProposalDialog
                  defaultCurrency={currency}
                  isPending={recordProposal.isPending}
                  open
                  vendorName={proposalCandidate.providerName}
                  onOpenChange={(next) => {
                    if (!next) setProposalCandidate(null)
                  }}
                  onSubmit={(input) =>
                    recordProposal.mutate(
                      {
                        rfpId: rfp.id,
                        candidateId: proposalCandidate.id,
                        ...input,
                      },
                      { onSuccess: () => setProposalCandidate(null) },
                    )
                  }
                />
              ) : null}
            </>
          )}
        </section>
      )}
    </DesignShell>
  )
}
