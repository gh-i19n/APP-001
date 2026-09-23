'use client'

import { EmptyState } from '@eventorch/ui/components/empty-state'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@eventorch/ui/components/alert'
import { NumericText } from '@eventorch/ui/components/numeric-text'
import { PageHeader } from '@eventorch/ui/components/page-header'
import { Skeleton } from '@eventorch/ui/components/skeleton'
import { MainButton } from '@eventorch/ui/lib/button'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { cn } from '@eventorch/ui/lib/utils'
import { useParams } from 'next/navigation'
import { useMemo, useState } from 'react'
import {
  useAcceptPackageDeliverableMutation,
  useAssignPackageDeliverableOwnerMutation,
  useAwardRfpProposalMutation,
  useCoordinationCommercialWorkspace,
  useCreateProcurementRfpMutation,
  useUpdateProcurementRfpMutation,
  useExtendProcurementRfpDeadlineMutation,
  useIssueProcurementRfpMutation,
  useInviteRfpCandidateMutation,
  useRevokeRfpCandidateInvitationMutation,
  useProcurementWorkspace,
  useRecommendRfpProposalMutation,
  useRecordRfpProposalMutation,
  useRequestPackageDeliverableChangesMutation,
  useShortlistRfpVendorMutation,
  useSubmitPackageDeliverableMutation,
  useTransitionDeliveryPackageMutation,
  useTransitionPackageEngagementMutation,
  useWaivePackageDeliverableMutation,
} from '../../hooks/use-corporate-plan'
import {
  useEventAuthorization,
  useEventTeamMembers,
  useStageReadiness,
} from '../../hooks/use-planner-event'
import { useSession } from '@/lib/session'
import { canPackage, canSourceService } from '../../lib/event-authorization'
import { feedback } from '@/lib/tools/feedback'
import type {
  CommercialLedgerEntry,
  PackageDeliverable,
} from '../../types/coordination-commercial'
import { AcceptPackageFlow } from './accept-package-flow'
import {
  DeliverableReasonDialog,
  type DeliverableReasonKind,
} from './rfp-builder/deliverable-reason-dialog'
import type {
  DeliveryPackage,
  ServiceEngagement,
  ServiceEngagementStatus,
} from '../../types/coordination-commercial'
import type { RfpCandidate } from '../../types/procurement'
import { DesignShell } from '../dashboards/shared/design-shell'
import { ENGAGEMENT_STATUS_LABELS } from './planner-language'
import { CreateRfpDialog } from './rfp-builder/create-rfp-dialog'
import { ExtendRfpDeadlineDialog } from './rfp-builder/extend-rfp-deadline-dialog'
import { EditPackageDeliverableDialog } from './edit-package-deliverable-dialog'
import { EditProviderServiceDialog } from './edit-provider-service-dialog'
import { RecordRfpProposalDialog } from './rfp-builder/record-rfp-proposal-dialog'
import { RfpWorkingPanel } from './rfp-builder/rfp-working-panel'
import { ServiceDeliverablesPanel } from './rfp-builder/service-deliverables-panel'
import { ShortlistRfpVendorDialog } from './rfp-builder/shortlist-rfp-vendor-dialog'
import {
  ServiceLifecycleRail,
  type ServiceLifecycleStage,
  type ServiceLifecycleStageState,
} from './rfp-builder/service-lifecycle-rail'
import {
  packageExecutionOwners,
  packageServiceCoordinators,
} from './package-team-options'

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

const COMMERCIAL_ENTRY_LABELS: Readonly<Record<string, string>> = {
  SUPPLIER_QUOTE: 'Vendor quote',
  COMMITMENT: 'Approved commitment',
  INVOICE: 'Invoice',
  PAYMENT: 'Payment',
  CREDIT: 'Credit',
}

function commercialEntryLabel(entry: CommercialLedgerEntry): string {
  return COMMERCIAL_ENTRY_LABELS[entry.entryType] ?? entry.entryType
}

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
function currentStageIndex(
  engagement: ServiceEngagement,
  estimateComplete: boolean,
): number {
  const base = CURRENT_INDEX_BY_STATUS[engagement.lifecycleStatus]
  return estimateComplete ? Math.max(base, 2) : base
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
  const coordinationStage = useStageReadiness(eventId, 'COORDINATION')
  const coordinationComplete = coordinationStage.data?.status === 'COMPLETE'
  const actor = authorization.data
    ? {
        role: authorization.data.myEventRole,
        permissions: authorization.data.myPermissions,
      }
    : null
  const createRfp = useCreateProcurementRfpMutation(eventId)
  const updateRfp = useUpdateProcurementRfpMutation(eventId)
  const extendDeadline = useExtendProcurementRfpDeadlineMutation(eventId)
  const shortlistVendor = useShortlistRfpVendorMutation(eventId)
  const issueRfp = useIssueProcurementRfpMutation(eventId)
  const inviteRfpCandidate = useInviteRfpCandidateMutation(eventId)
  const revokeRfpCandidateInvitation = useRevokeRfpCandidateInvitationMutation(eventId)
  const recordProposal = useRecordRfpProposalMutation(eventId)
  const recommendProposal = useRecommendRfpProposalMutation(eventId)
  const awardProposal = useAwardRfpProposalMutation(eventId)
  const transitionEngagement = useTransitionPackageEngagementMutation(eventId)
  // Slice 2 deliverable lifecycle mutations, driven from the deliverables panel.
  const submitDeliverable = useSubmitPackageDeliverableMutation(eventId)
  const acceptDeliverable = useAcceptPackageDeliverableMutation(eventId)
  const assignDeliverableOwner =
    useAssignPackageDeliverableOwnerMutation(eventId)
  const requestChanges = useRequestPackageDeliverableChangesMutation(eventId)
  const waiveDeliverable = useWaivePackageDeliverableMutation(eventId)
  const acceptPackage = useTransitionDeliveryPackageMutation(eventId)
  const team = useEventTeamMembers(eventId ?? '')
  const { data: session } = useSession()

  const [createRfpOpen, setCreateRfpOpen] = useState(false)
  const [extendDeadlineOpen, setExtendDeadlineOpen] = useState(false)
  const [shortlistOpen, setShortlistOpen] = useState(false)
  const [proposalCandidate, setProposalCandidate] =
    useState<RfpCandidate | null>(null)
  // The reason-capturing decision (request changes / waive) currently open, and
  // which deliverable it applies to. Null closes the shared dialog.
  const [reasonKind, setReasonKind] = useState<DeliverableReasonKind | null>(
    null,
  )
  const [reasonTarget, setReasonTarget] = useState<PackageDeliverable | null>(
    null,
  )
  const [deliverableToEdit, setDeliverableToEdit] =
    useState<PackageDeliverable | null>(null)
  const [editServiceOpen, setEditServiceOpen] = useState(false)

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
  const commercialTrail = useMemo(
    () =>
      (commercial.data?.ledgerEntries ?? []).filter(
        (entry) => entry.serviceEngagementId === serviceId,
      ),
    [commercial.data?.ledgerEntries, serviceId],
  )

  // Package membership is the identity used by delivery responsibility. These
  // projections keep names current while preserving the scoped membership id
  // sent back to the server for reassignment.
  const deliverableOwnerOptions = useMemo(
    () =>
      resolved
        ? packageExecutionOwners(
            resolved.deliveryPackage.packageTeam,
            team.data ?? [],
          )
        : [],
    [resolved, team.data],
  )
  const serviceCoordinatorOptions = useMemo(
    () =>
      resolved
        ? packageServiceCoordinators(
            resolved.deliveryPackage.packageTeam,
            team.data ?? [],
          )
        : [],
    [resolved, team.data],
  )
  const packageMemberNameById = useMemo(
    () =>
      new Map(
        (resolved?.deliveryPackage.packageTeam ?? []).map((packageMember) => [
          packageMember.id,
          team.data?.find(
            (eventMember) => eventMember.id === packageMember.teamMemberId,
          )?.name ?? 'Former package member',
        ]),
      ),
    [resolved?.deliveryPackage.packageTeam, team.data],
  )

  // Deliverable actions use the finer package-scoped authorities (not the broad
  // GOVERN_COORDINATION gate that sourcing uses): recording a submission is
  // delivery work; accepting / requesting changes / waiving are acceptance
  // decisions. Both fall back to false without a resolved package.
  const currentTeamMemberId =
    team.data?.find((member) => member.userId === session?.user.id)?.id ?? null
  const currentPackageMemberId =
    resolved?.deliveryPackage.packageTeam.find(
      (member) => member.teamMemberId === currentTeamMemberId,
    )?.id ?? null
  const canManageDelivery = resolved
    ? canPackage(
        actor,
        resolved.deliveryPackage,
        currentTeamMemberId,
        'MANAGE_ASSIGNED_DELIVERY',
    )
    : false
  const canManageSourcing = resolved
    ? canSourceService(
        actor,
        resolved.deliveryPackage,
        resolved.engagement,
        currentTeamMemberId,
      )
    : false
  const canAcceptOutputs = resolved
    ? canPackage(
        actor,
        resolved.deliveryPackage,
        currentTeamMemberId,
        'ACCEPT_PACKAGE_OUTPUT',
      )
    : false
  const deliverablePending =
    submitDeliverable.isPending ||
    acceptDeliverable.isPending ||
    requestChanges.isPending ||
    waiveDeliverable.isPending ||
    assignDeliverableOwner.isPending

  /** Fires the open reason-decision (request changes / waive) with its reason. */
  const confirmReason = (reason: string) => {
    if (!resolved || !reasonKind || !reasonTarget) return
    const input = {
      packageId: resolved.deliveryPackage.id,
      deliverableId: reasonTarget.id,
      reason,
    }
    const onSettled = {
      onSuccess: () => {
        setReasonKind(null)
        setReasonTarget(null)
        feedback.success('Changes requested')
      },
      onError: (error: unknown) =>
        feedback.error(
          error,
          'Unable to record that decision. Please try again.',
        ),
    }
    if (reasonKind === 'request-changes')
      requestChanges.mutate(input, onSettled)
    else waiveDeliverable.mutate(input, onSettled)
  }

  /**
   * Walks a ready package to ACCEPTED. The backend transition guard only allows
   * one lifecycle stage at a time, and a package that is ready to accept may sit
   * at ACTIVE — one stage short of DELIVERED, two short of ACCEPTED. So we step
   * through DELIVERED first when needed, then ACCEPTED, awaiting each so the
   * guided flow only reports success once the package is truly signed off.
   */
  const acceptPackageToAccepted = async (pkg: DeliveryPackage) => {
    if (pkg.lifecycleStatus === 'ACTIVE') {
      await acceptPackage.mutateAsync({
        packageId: pkg.id,
        status: 'DELIVERED',
      })
    }
    await acceptPackage.mutateAsync({ packageId: pkg.id, status: 'ACCEPTED' })
  }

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
  const coordinatorName = engagement?.coordinatorPackageMemberId
    ? (packageMemberNameById.get(engagement.coordinatorPackageMemberId) ??
      'Former package member')
    : 'Not assigned'
  const isCancelled = engagement?.lifecycleStatus === 'CANCELLED'
  const allowsNoCost = deliveryPackage
    ? ['SPONSORED', 'IN_KIND', 'INTERNAL_RESOURCE'].includes(
        deliveryPackage.budgetTreatment,
      )
    : false
  const uncosted = Boolean(
    engagement &&
      (engagement.estimatedAmount === null ||
        (engagement.estimatedAmount <= 0 && !allowsNoCost)),
  )
  const targetDate = engagement
    ? formatDate(engagement.targetDeliveryDate)
    : null
  const currentIndex = engagement
    ? currentStageIndex(engagement, !uncosted)
    : 0
  const stages = engagement ? buildLifecycleStages(currentIndex) : []
  const stepLabel =
    currentIndex >= RAIL_STAGES.length
      ? 'Complete'
      : `Step ${currentIndex + 1} of ${RAIL_STAGES.length}`

  return (
    <DesignShell active="coordination">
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
                description="We could not load this service just now."
                eyebrow="Coordination · Service"
                title="Service workspace"
              />
              <Alert className={cn('mt-6')} variant="destructive">
                <Icon name="Warning2" size={16} />
                <AlertTitle>This service could not be loaded</AlertTitle>
                <AlertDescription>
                  <div className={cn('flex flex-wrap items-center gap-3')}>
                  <span>
                    We could not retrieve the workspace for this service.
                  </span>
                  <MainButton onClick={retry} size="sm" variant="outline">
                    Try again
                  </MainButton>
                  </div>
                </AlertDescription>
              </Alert>
            </>
          ) : !resolved || !engagement || !deliveryPackage ? (
            <EmptyState
              className={cn('mt-4 bg-surface border border-border')}
              icon={<Icon name="SearchNormal" size={20} />}
              title="Service not found"
              description="This service no longer exists, or it belongs to a different event. Head back to the Services register to pick another."
              actions={
                <MainButton href={servicesHref} variant="primary">
                  Back to Services
                </MainButton>
              }
            />
          ) : (
            <>
              <PageHeader
                description={engagement.brief}
                eyebrow="Coordination · Service"
                title={engagement.name}
              />

              {/* Facts panel: what this belongs to, what it costs, when it is
                  due, and where it stands — one quiet subtle surface, no borders,
                  the same grammar as Master Plan's commercial control. */}
              <section
                className={cn(
                  'mt-7 rounded-xl bg-surface-subtle px-5 py-5 border border-border lg:px-6',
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
                      Service coordinator
                    </p>
                    <p
                      className={cn(
                        'm-0 mt-2 text-sm font-semibold text-foreground',
                      )}
                    >
                      {coordinatorName}
                    </p>
                  </div>
                  <div>
                    <p className={cn('m-0 text-xs text-foreground-muted')}>
                      Supplier status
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
                  <Alert className={cn('mt-8')}>
                    <Icon name="Warning2" size={16} />
                    <AlertTitle>
                      This service engagement was cancelled
                    </AlertTitle>
                    <AlertDescription>
                      It is kept for reference. Sourcing and delivery actions
                      are no longer available for a cancelled engagement.
                    </AlertDescription>
                  </Alert>
                  <div className={cn('mt-10')}>
                    <ServiceDeliverablesPanel
                      canAcceptOutputs={false}
                      canManageDelivery={false}
                      deliverables={deliverables}
                      pending={deliverablePending}
                      onAccept={(deliverable) =>
                        acceptDeliverable.mutate({
                          packageId: deliveryPackage.id,
                          deliverableId: deliverable.id,
                        })
                      }
                      onEdit={
                        canManageDelivery ? setDeliverableToEdit : undefined
                      }
                      onRequestChanges={(deliverable) => {
                        setReasonTarget(deliverable)
                        setReasonKind('request-changes')
                      }}
                      onSubmit={(deliverable) =>
                        submitDeliverable.mutate({
                          packageId: deliveryPackage.id,
                          deliverableId: deliverable.id,
                        })
                      }
                      onWaive={(deliverable) => {
                        setReasonTarget(deliverable)
                        setReasonKind('waive')
                      }}
                    />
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
                    <div
                      className={cn(
                        'lg:col-span-2 bg-surface p-6 border border-border rounded-xl',
                      )}
                    >
                      <div className={cn('flex flex-wrap items-center justify-between gap-3')}>
                        <h2 className={cn('m-0 text-sm font-semibold text-foreground')}>
                          Sourcing
                        </h2>
                      </div>
                      <div className={cn('mt-4')}>
                        {uncosted ? (
                          <Alert>
                            <Icon name='WalletMoney' size={16} />
                            <AlertTitle>
                              Estimate the service before sourcing
                            </AlertTitle>
                            <AlertDescription>
                              <div className={cn('mt-1 flex flex-wrap items-center justify-between gap-3')}>
                              <span>
                                Record a realistic working estimate so supplier proposals can be assessed against the package budget.
                              </span>
                              {canManageSourcing ? (
                                <MainButton
                                  onClick={() => setEditServiceOpen(true)}
                                  size='sm'
                                  variant='outline'
                                >
                                  Add service estimate
                                </MainButton>
                              ) : null}
                              </div>
                            </AlertDescription>
                          </Alert>
                        ) : (
                          <RfpWorkingPanel
                          canManage={canManageSourcing}
                          currency={currency}
                          need={resolved}
                          pending={{
                            issue: issueRfp.isPending,
                            invite: inviteRfpCandidate.isPending,
                            revoke: revokeRfpCandidateInvitation.isPending,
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
                          onInviteCandidate={(candidate, recipientEmail) =>
                            inviteRfpCandidate.mutateAsync({
                              rfpId: rfp!.id,
                              candidateId: candidate.id,
                              recipientEmail,
                            }).then(() => undefined)
                          }
                          onRevokeCandidate={(candidate) =>
                            revokeRfpCandidateInvitation.mutateAsync({
                              rfpId: rfp!.id,
                              candidateId: candidate.id,
                            }).then(() => undefined)
                          }
                          onExtendDeadline={() => setExtendDeadlineOpen(true)}
                          onPrepareRfp={() => setCreateRfpOpen(true)}
                          onEditRfp={() => setCreateRfpOpen(true)}
                          onRecommend={(rfpId, proposalId) =>
                            recommendProposal.mutate({ rfpId, proposalId })
                          }
                          onRecordProposal={(candidate) =>
                            setProposalCandidate(candidate)
                          }
                          onShortlist={() => setShortlistOpen(true)}
                          rfp={rfp}
                          />
                        )}
                      </div>
                    </div>

                    <div
                      className={cn(
                        'lg:col-span-1 bg-surface p-6 border border-border rounded-xl',
                      )}
                    >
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

                  <section
                    aria-labelledby='service-commercial-trail'
                    className={cn(
                      'mt-8 rounded-xl border border-border bg-surface p-6',
                    )}
                  >
                    <div className={cn('flex flex-wrap items-start justify-between gap-4')}>
                      <div>
                        <h2
                          className={cn('m-0 text-sm font-semibold text-foreground')}
                          id='service-commercial-trail'
                        >
                          Commercial trail
                        </h2>
                        <p className={cn('m-0 mt-1 text-sm text-foreground-muted')}>
                          Follow this service from vendor quote and commitment through invoice and payment.
                        </p>
                      </div>
                      <MainButton
                        href={`/events/${eventId}/budget`}
                        size='sm'
                        variant='outline'
                      >
                        Open invoices and payments
                      </MainButton>
                    </div>
                    {commercialTrail.length === 0 ? (
                      <p className={cn('m-0 mt-4 text-sm text-foreground-muted')}>
                        No commercial records yet. Awarding a vendor records the quote and approved commitment here.
                      </p>
                    ) : (
                      <ol className={cn('m-0 mt-4 divide-y divide-border rounded-lg bg-surface-subtle px-4')}>
                        {commercialTrail.map((entry) => (
                          <li
                            className={cn('flex flex-wrap items-center justify-between gap-3 py-3')}
                            key={entry.id}
                          >
                            <div>
                              <p className={cn('m-0 text-sm font-medium text-foreground')}>
                                {commercialEntryLabel(entry)}
                              </p>
                              <p className={cn('m-0 mt-0.5 text-xs text-foreground-muted')}>
                                {entry.reference ?? 'No reference'} · {entry.status}
                              </p>
                            </div>
                            <p className={cn('m-0 text-sm font-semibold text-foreground')}>
                              <NumericText>{formatMoney(entry.amount, entry.currency)}</NumericText>
                            </p>
                          </li>
                        ))}
                      </ol>
                    )}
                  </section>

                  {/* Deliverables: what the provider must hand over. */}
                  <div
                    className={cn(
                      'mt-10 bg-surface p-6 border border-border rounded-xl',
                    )}
                  >
                    <ServiceDeliverablesPanel
                      canAcceptOutputs={coordinationComplete && canAcceptOutputs}
                      canManageDelivery={canManageDelivery}
                      currentPackageMemberId={
                        coordinationComplete ? currentPackageMemberId : null
                      }
                      deliverables={deliverables}
                      ownerNameById={packageMemberNameById}
                      ownerOptions={deliverableOwnerOptions}
                      pending={deliverablePending}
                      onAccept={(deliverable) =>
                        acceptDeliverable.mutate({
                          packageId: deliveryPackage.id,
                          deliverableId: deliverable.id,
                        })
                      }
                      onEdit={
                        canManageDelivery ? setDeliverableToEdit : undefined
                      }
                      onAssignOwner={(deliverable, ownerPackageMemberId) =>
                        assignDeliverableOwner.mutate(
                          {
                            packageId: deliveryPackage.id,
                            deliverableId: deliverable.id,
                            ownerPackageMemberId,
                          },
                          {
                            onSuccess: () =>
                              feedback.success('Deliverable owner updated'),
                            onError: (error) =>
                              feedback.error(
                                error,
                                'Unable to reassign the deliverable.',
                              ),
                          },
                        )
                      }
                      onRequestChanges={(deliverable) => {
                        setReasonTarget(deliverable)
                        setReasonKind('request-changes')
                      }}
                      onSubmit={(deliverable) =>
                        submitDeliverable.mutate({
                          packageId: deliveryPackage.id,
                          deliverableId: deliverable.id,
                        })
                      }
                      onWaive={(deliverable) => {
                        setReasonTarget(deliverable)
                        setReasonKind('waive')
                      }}
                    />

                    {/*
                      The guided package sign-off appears only once the backend
                      says the package is ready (every engagement accepted, every
                      output accepted or waived) and the viewer can accept
                      outputs. The backend never auto-advances the package — this
                      human action is the last word.
                    */}
                    {coordinationComplete && canAcceptOutputs ? (
                      <div className={cn('mt-6 flex justify-end')}>
                        <AcceptPackageFlow
                          deliveryPackage={deliveryPackage}
                          ready={
                            deliveryPackage.readyToAccept &&
                            deliveryPackage.lifecycleStatus !== 'ACCEPTED' &&
                            deliveryPackage.lifecycleStatus !== 'CLOSED'
                          }
                          onAccept={() =>
                            acceptPackageToAccepted(deliveryPackage)
                          }
                        />
                      </div>
                    ) : null}
                  </div>
                </>
              )}

              {/* Shared reason capture for request-changes / waive decisions. */}
              <DeliverableReasonDialog
                deliverableName={reasonTarget?.name ?? null}
                kind={reasonKind}
                pending={requestChanges.isPending || waiveDeliverable.isPending}
                onConfirm={confirmReason}
                onOpenChange={(open) => {
                  if (!open) {
                    setReasonKind(null)
                    setReasonTarget(null)
                  }
                }}
              />
              <EditPackageDeliverableDialog
                deliverable={deliverableToEdit}
                eventId={eventId ?? ''}
                ownerOptions={deliverableOwnerOptions}
                packageId={deliveryPackage.id}
                serviceEngagements={deliveryPackage.serviceEngagements}
                onOpenChange={(open) => {
                  if (!open) setDeliverableToEdit(null)
                }}
              />
              <EditProviderServiceDialog
                coordinators={serviceCoordinatorOptions}
                engagement={editServiceOpen ? engagement : null}
                eventId={eventId ?? ''}
                packageId={deliveryPackage.id}
                onOpenChange={setEditServiceOpen}
              />

              {!isCancelled ? (
                <CreateRfpDialog
                  isPending={rfp ? updateRfp.isPending : createRfp.isPending}
                  open={createRfpOpen}
                  rfp={rfp?.status === 'DRAFT' ? rfp : null}
                  serviceBrief={engagement.brief}
                  serviceName={engagement.name}
                  onOpenChange={setCreateRfpOpen}
                  onSubmit={(input) => {
                    if (rfp?.status === 'DRAFT') {
                      updateRfp.mutate(
                        { rfpId: rfp.id, ...input },
                        { onSuccess: () => setCreateRfpOpen(false) },
                      )
                      return
                    }
                    createRfp.mutate(
                      {
                        packageId: deliveryPackage.id,
                        engagementId: engagement.id,
                        ...input,
                      },
                      { onSuccess: () => setCreateRfpOpen(false) },
                    )
                  }}
                />
              ) : null}

              {rfp ? (
                <ShortlistRfpVendorDialog
                  isPending={shortlistVendor.isPending}
                  open={shortlistOpen}
                  serviceName={engagement.name}
                  shortlistedProviderIds={rfp.candidates.map(
                    (candidate) => candidate.providerId,
                  )}
                  onOpenChange={setShortlistOpen}
                  onShortlist={(providerId) =>
                    shortlistVendor.mutate({ rfpId: rfp.id, providerId })
                  }
                />
              ) : null}

              {rfp ? (
                <ExtendRfpDeadlineDialog
                  open={extendDeadlineOpen}
                  pending={extendDeadline.isPending}
                  rfp={rfp}
                  onOpenChange={setExtendDeadlineOpen}
                  onSubmit={(responseDeadline) =>
                    extendDeadline.mutate(
                      { rfpId: rfp.id, responseDeadline },
                      { onSuccess: () => setExtendDeadlineOpen(false) },
                    )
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
