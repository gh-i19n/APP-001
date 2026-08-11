'use client'

import { cn } from '@eventorch/ui/lib/utils'
import { AppDialog } from '@eventorch/ui/components/app-dialog'
import { Badge } from '@eventorch/ui/components/badge'
import { NumericText } from '@eventorch/ui/components/numeric-text'
import { MainButton } from '@eventorch/ui/lib/button/index'
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@eventorch/ui/components/tabs'
import { DatePicker } from '@eventorch/ui/lib/inputs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@eventorch/ui/components/select'
import { Icon } from '@eventorch/ui/lib/icons/icon'
import { useEffect, useState } from 'react'
import { useSession } from '@/lib/session'
import { feedback } from '@/lib/tools/feedback'
import { useEventAuthorization } from '../../hooks/use-planner-event'
import { canEventAction, canPackage } from '../../lib/event-authorization'
import {
  useAddPackageTeamMemberMutation,
  useAcceptPackageDeliverableMutation,
  useCoordinationCommercialWorkspace,
  useAssignPackageDeliverableOwnerMutation,
  useRequestPackageDeliverableChangesMutation,
  useSetDeliveryPackageHealthMutation,
  useSubmitPackageDeliverableMutation,
  useTransitionDeliveryPackageMutation,
  useScheduleDeliveryPackageMutation,
  useWaivePackageDeliverableMutation,
} from '../../hooks/use-corporate-plan'
import { useUpdateTask } from '../../hooks/use-collaboration'
import type { EventTeamMemberResponse } from '../../types/corporate-planning'
import type {
  DeliveryPackage,
  DeliveryPackageStatus,
  PackageDeliverable,
  PackageHealth,
} from '../../types/coordination-commercial'
import { AcceptPackageFlow } from './accept-package-flow'
import {
  AddPackageRecordDialog,
  type PackageRecordKind,
} from './add-package-record-dialog'
import {
  DeliverableReasonDialog,
  type DeliverableReasonKind,
} from './rfp-builder/deliverable-reason-dialog'
import { ServiceDeliverablesPanel } from './rfp-builder/service-deliverables-panel'
import {
  BUDGET_TREATMENT_LABELS,
  PACKAGE_HEALTH_LABELS,
  PACKAGE_STATUS_LABELS,
} from './planner-language'
import { CancelProviderServiceDialog } from './cancel-provider-service-dialog'
import { EditPackageBudgetDialog } from './edit-package-budget-dialog'
import { EditProviderServiceDialog } from './edit-provider-service-dialog'
import { RemoveDeliveryPackageDialog } from './remove-delivery-package-dialog'
import { PackageTeamPanel } from './package-team-panel'
import { PackageAttentionPanel } from './package-attention-panel'
import { EditPackageTaskDialog } from './edit-package-task-dialog'
import {
  packageExecutionOwners,
  packageServiceCoordinators,
} from './package-team-options'
import { PackageDecisionsDependenciesPanel } from './package-decisions-dependencies-panel'
import { PackageCollaborationPanel } from './package-collaboration-panel'

interface DeliveryPackageWorkspaceDialogProps {
  readonly eventId: string
  readonly deliveryPackage: DeliveryPackage
  readonly teamMembers: readonly EventTeamMemberResponse[]
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly onPackageRemoved?: (
    action: 'deleted' | 'cancelled',
    packageName: string,
  ) => void
  readonly page?: boolean
}

/** Returns the team member name used throughout the package workspace. */
function memberName(
  teamMembers: readonly EventTeamMemberResponse[],
  memberId: string | null | undefined,
): string {
  return (
    teamMembers.find(
      (member) => member.id === memberId || member.userId === memberId,
    )?.name ?? 'Unassigned'
  )
}

interface PackageReadinessCheck {
  readonly label: string
  readonly complete: boolean
  readonly detail: string
}

/**
 * Turns the package's existing records into the short checklist an accountable
 * planner needs before moving from planning into delivery.
 */
function packageReadinessChecks(
  deliveryPackage: DeliveryPackage,
): readonly PackageReadinessCheck[] {
  const requiresService =
    deliveryPackage.deliveryStrategy === 'EXTERNAL' ||
    deliveryPackage.deliveryStrategy === 'HYBRID'
  return [
    {
      label: 'Owner assigned',
      complete: deliveryPackage.packageTeam.some(
        (item) => item.role === 'ACCOUNTABLE',
      ),
      detail: 'One accountable planner owns the package outcome.',
    },
    {
      label: 'Delivery approach confirmed',
      complete: deliveryPackage.deliveryStrategy !== 'UNDECIDED',
      detail: 'Choose who will deliver the package and how.',
    },
    {
      label: 'Budget treatment confirmed',
      complete: deliveryPackage.budgetTreatment !== 'TO_BE_ESTIMATED',
      detail: 'Connect the package to an approved funding approach.',
    },
    {
      label: 'Target date set',
      complete: Boolean(deliveryPackage.targetEndDate),
      detail: 'Set the date by which the outcome must be ready.',
    },
    {
      label: 'Accepted output defined',
      complete: deliveryPackage.deliverables.length > 0,
      detail: 'Describe what the client or lead planner will accept.',
    },
    {
      label: 'Output preparation owned',
      complete:
        deliveryPackage.deliverables.length > 0 &&
        deliveryPackage.deliverables.every(
          (deliverable) => Boolean(deliverable.ownerPackageMemberId),
        ),
      detail: 'Assign every deliverable to a package team member who will prepare it.',
    },
    {
      label: requiresService
        ? 'Provider service engaged'
        : 'Delivery work defined',
      complete: requiresService
        ? deliveryPackage.serviceEngagements.length > 0
        : deliveryPackage.tasks.length > 0,
      detail: requiresService
        ? 'Create at least one service engagement for external delivery.'
        : 'Add the first task that turns the outcome into accountable work.',
    },
    ...(requiresService
      ? [
          {
            label: 'Provider coordination owned',
            complete:
              deliveryPackage.serviceEngagements.length > 0 &&
              deliveryPackage.serviceEngagements.every((engagement) =>
                Boolean(engagement.coordinatorPackageMemberId),
              ),
            detail:
              'Name the package lead or responsible coordinator for every provider service.',
          },
        ]
      : []),
  ]
}

/** Identifies the first missing decision so the owner always has a clear next action. */
function nextPackageAction(checks: readonly PackageReadinessCheck[]): string {
  const next = checks.find((check) => !check.complete)
  return (
    next?.detail ??
    'All setup decisions are complete. This package can enter delivery.'
  )
}

/**
 * Converges people, money, provider work, tasks, and accepted outputs around
 * one outcome so planners no longer jump between detached management lists.
 */
export function DeliveryPackageWorkspaceDialog({
  eventId,
  deliveryPackage,
  teamMembers,
  open,
  onOpenChange,
  onPackageRemoved,
  page = false,
}: DeliveryPackageWorkspaceDialogProps) {
  const addTeamMember = useAddPackageTeamMemberMutation(eventId)
  const workspace = useCoordinationCommercialWorkspace(eventId)
  const updateTask = useUpdateTask(eventId)
  const transition = useTransitionDeliveryPackageMutation(eventId)
  const schedule = useScheduleDeliveryPackageMutation(eventId)
  const setHealth = useSetDeliveryPackageHealthMutation(eventId)
  const acceptDeliverable = useAcceptPackageDeliverableMutation(eventId)
  const assignDeliverableOwner = useAssignPackageDeliverableOwnerMutation(eventId)
  const submitDeliverable = useSubmitPackageDeliverableMutation(eventId)
  const requestChanges = useRequestPackageDeliverableChangesMutation(eventId)
  const waiveDeliverable = useWaivePackageDeliverableMutation(eventId)
  const { data: session } = useSession()
  const authorization = useEventAuthorization(eventId)
  const [recordKind, setRecordKind] = useState<PackageRecordKind | null>(null)
  const [taskToEdit, setTaskToEdit] = useState<string | null>(null)
  // The reason-capturing decision (request changes / waive) currently open, and
  // which deliverable it targets. Null closes the shared reason dialog.
  const [reasonKind, setReasonKind] = useState<DeliverableReasonKind | null>(
    null,
  )
  const [reasonTarget, setReasonTarget] = useState<PackageDeliverable | null>(
    null,
  )
  const [budgetToEdit, setBudgetToEdit] = useState<string | null>(null)
  const [serviceToCancel, setServiceToCancel] = useState<string | null>(null)
  const [serviceToEdit, setServiceToEdit] = useState<string | null>(null)
  const [removalOpen, setRemovalOpen] = useState(false)
  const [targetStartDate, setTargetStartDate] = useState(
    deliveryPackage.targetStartDate ?? '',
  )
  const [targetEndDate, setTargetEndDate] = useState(
    deliveryPackage.targetEndDate ?? '',
  )
  const packageAllocationAmount = deliveryPackage.allocations.reduce(
    (total, item) => total + item.amount,
    0,
  )
  const serviceEstimateTotal = deliveryPackage.serviceEngagements.reduce(
    (total, item) => total + (item.estimatedAmount ?? 0),
    0,
  )
  // Resolves a deliverable's serviceEngagementId to the provider name, so each
  // output row can say which service it belongs to (or read as package-level).
  const engagementNameById = new Map(
    deliveryPackage.serviceEngagements.map((item) => [item.id, item.name]),
  )
  const packageMemberNameById = new Map(
    (workspace.data?.packages ?? [deliveryPackage]).flatMap((item) =>
      item.packageTeam.map((member) => [
        member.id,
        memberName(teamMembers, member.teamMemberId),
      ] as const),
    ),
  )
  const packageNameById = new Map(
    (workspace.data?.packages ?? [deliveryPackage]).map((item) => [
      item.id,
      item.name,
    ]),
  )
  const packageBudgetHeadroom = packageAllocationAmount - serviceEstimateTotal
  const hasUnsavedTargetDates =
    targetStartDate !== (deliveryPackage.targetStartDate ?? '') ||
    targetEndDate !== (deliveryPackage.targetEndDate ?? '')
  const accountable = deliveryPackage.packageTeam.find(
    (item) => item.role === 'ACCOUNTABLE',
  )
  const taskAssigneeOptions = packageExecutionOwners(
    deliveryPackage.packageTeam,
    teamMembers,
  )
  const serviceCoordinatorOptions = packageServiceCoordinators(
    deliveryPackage.packageTeam,
    teamMembers,
  )
  const allocated = deliveryPackage.allocations.reduce(
    (total, item) => total + item.amount,
    0,
  )
  const readinessChecks = packageReadinessChecks(deliveryPackage)
  const readyForDelivery = readinessChecks.every((check) => check.complete)
  const nextAction = nextPackageAction(readinessChecks)
  const canEnterReadyStage = deliveryPackage.lifecycleStatus === 'PLANNED'
  const currentTeamMemberId =
    teamMembers.find((member) => member.userId === session?.user.id)?.id ?? null
  const authorizationSnapshot = authorization.data
    ? {
        role: authorization.data.myEventRole,
        permissions: authorization.data.myPermissions,
      }
    : null
  const canManagePackage = canPackage(
    authorizationSnapshot,
    deliveryPackage,
    currentTeamMemberId,
    'MANAGE_ASSIGNED_PACKAGE',
  )
  const canManagePackageTeam = canPackage(
    authorizationSnapshot,
    deliveryPackage,
    currentTeamMemberId,
    'MANAGE_PACKAGE_TEAM',
  )
  const canGovernPackageLifecycle = canEventAction(
    authorizationSnapshot,
    'GOVERN_COORDINATION',
  )
  const canManageCommercials = canEventAction(
    authorizationSnapshot,
    'MANAGE_COMMERCIALS',
  )
  const canManageDependencies = canEventAction(
    authorizationSnapshot,
    'MANAGE_DEPENDENCIES',
  )
  const canManageDelivery = canPackage(
    authorizationSnapshot,
    deliveryPackage,
    currentTeamMemberId,
    'MANAGE_ASSIGNED_DELIVERY',
  )
  const canAcceptOutputs = canPackage(
    authorizationSnapshot,
    deliveryPackage,
    currentTeamMemberId,
    'ACCEPT_PACKAGE_OUTPUT',
  )
  const canPostToPackage = canPackage(
    authorizationSnapshot,
    deliveryPackage,
    currentTeamMemberId,
    'POST_TO_FEED',
  )
  // True while any deliverable lifecycle mutation is in flight, to lock the
  // panel's per-row actions against double submission.
  const deliverablePending =
    submitDeliverable.isPending ||
    acceptDeliverable.isPending ||
    requestChanges.isPending ||
    waiveDeliverable.isPending ||
    assignDeliverableOwner.isPending

  /** Fires the open reason-decision (request changes / waive) with its reason. */
  function confirmDeliverableReason(reason: string) {
    if (!reasonKind || !reasonTarget) return
    const input = {
      packageId: deliveryPackage.id,
      deliverableId: reasonTarget.id,
      reason,
    }
    const onSettled = {
      onSuccess: () => {
        setReasonKind(null)
        setReasonTarget(null)
      },
      onError: (error: unknown) =>
        feedback.error(
          error,
          'Unable to record that decision. Please try again.',
        ),
    }
    if (reasonKind === 'request-changes') requestChanges.mutate(input, onSettled)
    else waiveDeliverable.mutate(input, onSettled)
  }

  /**
   * Walks a ready package to ACCEPTED. The backend transition guard allows only
   * one lifecycle stage per call, and a ready package may still sit at ACTIVE
   * (one stage short of DELIVERED, two short of ACCEPTED), so step through
   * DELIVERED first when needed. Awaiting each keeps the guided flow's success
   * state honest.
   */
  const acceptPackageToAccepted = async () => {
    if (deliveryPackage.lifecycleStatus === 'ACTIVE') {
      await transition.mutateAsync({
        packageId: deliveryPackage.id,
        status: 'DELIVERED',
      })
    }
    await transition.mutateAsync({
      packageId: deliveryPackage.id,
      status: 'ACCEPTED',
    })
  }

  const canCancelProviderService = canManageDelivery
  const canPermanentlyDelete = deliveryPackage.deletable
  const canRemovePackage =
    canGovernPackageLifecycle &&
    deliveryPackage.lifecycleStatus !== 'CANCELLED' &&
    deliveryPackage.lifecycleStatus !== 'CLOSED'
  const nextStatuses: readonly DeliveryPackageStatus[] =
    deliveryPackage.lifecycleStatus === 'DRAFT'
      ? ['PLANNED']
      : deliveryPackage.lifecycleStatus === 'PLANNED'
        ? ['READY']
        : deliveryPackage.lifecycleStatus === 'READY'
          ? ['ACTIVE']
          : deliveryPackage.lifecycleStatus === 'ACTIVE'
            ? ['DELIVERED']
            : deliveryPackage.lifecycleStatus === 'DELIVERED'
              ? ['ACCEPTED']
              : deliveryPackage.lifecycleStatus === 'ACCEPTED'
                ? ['CLOSED']
                : []
  const previousStatus: DeliveryPackageStatus | null =
    deliveryPackage.lifecycleStatus === 'PLANNED'
      ? 'DRAFT'
      : deliveryPackage.lifecycleStatus === 'READY'
        ? 'PLANNED'
        : deliveryPackage.lifecycleStatus === 'ACTIVE'
          ? 'READY'
          : deliveryPackage.lifecycleStatus === 'DELIVERED'
            ? 'ACTIVE'
            : deliveryPackage.lifecycleStatus === 'ACCEPTED'
              ? 'DELIVERED'
              : deliveryPackage.lifecycleStatus === 'CANCELLED'
                ? 'PLANNED'
                : null
  useEffect(() => {
    setTargetStartDate(deliveryPackage.targetStartDate ?? '')
    setTargetEndDate(deliveryPackage.targetEndDate ?? '')
  }, [deliveryPackage.targetEndDate, deliveryPackage.targetStartDate])
  const stageOptions = [
    deliveryPackage.lifecycleStatus,
    previousStatus,
    ...nextStatuses,
  ].filter(
    (status, index, statuses): status is DeliveryPackageStatus =>
      Boolean(status) && statuses.indexOf(status) === index,
  )

  return (
    <>
      <AppDialog
        className={cn(page ? 'w-full' : 'sm:max-w-5xl')}
        open={open}
        presentation={page ? 'page' : 'dialog'}
        title={`${deliveryPackage.packageCode} · ${deliveryPackage.name}`}
        onOpenChange={onOpenChange}
      >
        <div className={cn('space-y-4')}>
          <div
            className={cn(
              'flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between',
            )}
          >
            <div className={cn('max-w-2xl')}>
              {/* System eyebrow signature: capitalize + wide tracking in the
                  primary colour, matching every PageHeader/section eyebrow
                  across the lifecycle pages (was an all-caps literal). */}
              <p
                className={cn(
                  'text-xs font-semibold capitalize tracking-widest text-primary',
                )}
              >
                Outcome
              </p>
              {/* The outcome statement deliberately overrides the muted `p`
                  default to full-strength foreground — it is the package's
                  headline promise. */}
              {/* <p className={cn('mt-2 text-base text-foreground')}>
                {deliveryPackage.outcome}
              </p> */}
              {/* Supporting scope sits at the muted `p` default (no explicit
                  token needed) in the lighter description weight. */}
              <p className={cn('mt-3 text-sm font-light')}>
                {deliveryPackage.scope}
              </p>
            </div>
            <div className={cn('flex flex-wrap gap-2')}>
              <Badge
                variant={
                  deliveryPackage.health === 'ON_TRACK'
                    ? 'success'
                    : deliveryPackage.health === 'AT_RISK'
                      ? 'warning'
                      : 'danger'
                }
              >
                {PACKAGE_HEALTH_LABELS[deliveryPackage.health]}
              </Badge>
              {canRemovePackage ? (
                <MainButton
                  size='sm'
                  variant='destructiveOutline'
                  icon={<Icon name='Trash2' size={13} />}
                  isLeftIconVisible
                  onClick={() => setRemovalOpen(true)}
                >
                  {canPermanentlyDelete ? 'Delete draft' : 'Cancel package'}
                </MainButton>
              ) : null}
            </div>
          </div>

          <div
            className={cn(
              'grid gap-4 border-y border-border py-3 sm:grid-cols-3',
            )}
          >
            <div className={cn('space-y-2')}>
              <p className={cn('text-xs')}>Package owner</p>
              <p className={cn('text-sm font-medium text-foreground')}>
                {accountable
                  ? memberName(teamMembers, accountable.teamMemberId)
                  : 'Owner needed'}
              </p>
              <p className={cn('text-xs text-foreground-muted')}>
                Managed with the package delivery team below.
              </p>
            </div>
            <div className={cn('space-y-2')}>
              <p className={cn('text-xs')}>Current stage</p>
              {canGovernPackageLifecycle ? (
                <Select
                  value={deliveryPackage.lifecycleStatus}
                  onValueChange={(status) =>
                    transition.mutate(
                      {
                        packageId: deliveryPackage.id,
                        status: status as DeliveryPackageStatus,
                      },
                      {
                        onSuccess: () =>
                          feedback.success('Package stage updated'),
                        onError: (error) =>
                          feedback.error(
                            error,
                            'Unable to change the package stage.',
                          ),
                      },
                    )
                  }
                >
                  <SelectTrigger className={cn('w-full')}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {stageOptions.map((status) => (
                      <SelectItem
                        disabled={status === deliveryPackage.lifecycleStatus}
                        key={status}
                        value={status}
                      >
                        {PACKAGE_STATUS_LABELS[status as DeliveryPackageStatus]}
                        {status === deliveryPackage.lifecycleStatus
                          ? ' (current)'
                          : status === previousStatus
                            ? deliveryPackage.lifecycleStatus === 'CANCELLED'
                              ? ' (restore)'
                              : ' (move back)'
                            : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className={cn('text-sm font-medium text-foreground')}>
                  {PACKAGE_STATUS_LABELS[deliveryPackage.lifecycleStatus]}
                </p>
              )}
            </div>
            <div className={cn('space-y-2')}>
              <p className={cn('text-xs')}>Delivery confidence</p>
              <Select
                disabled={!canManagePackage}
                value={deliveryPackage.health}
                onValueChange={(health) =>
                  setHealth.mutate(
                    {
                      packageId: deliveryPackage.id,
                      health: health as PackageHealth,
                    },
                    {
                      onSuccess: () =>
                        feedback.success('Delivery confidence updated'),
                      onError: (error) =>
                        feedback.error(
                          error,
                          'Unable to update delivery confidence.',
                        ),
                    },
                  )
                }
              >
                <SelectTrigger className={cn('w-full')}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='ON_TRACK'>On track</SelectItem>
                  <SelectItem value='AT_RISK'>Needs attention</SelectItem>
                  <SelectItem value='BLOCKED'>Cannot proceed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <PackageTeamPanel
            packageTeam={deliveryPackage.packageTeam}
            canManage={canManagePackageTeam}
            onSave={async (teamMemberId, role, responsibility) => {
              try {
                await addTeamMember.mutateAsync({
                  packageId: deliveryPackage.id,
                  teamMemberId,
                  role,
                  responsibility,
                })
                feedback.success('Package responsibility saved')
              } catch (error) {
                feedback.error(
                  error,
                  'Unable to change this package responsibility.',
                )
                throw error
              }
            }}
            pending={addTeamMember.isPending}
            eventTeam={teamMembers}
          />
          <PackageAttentionPanel
            attention={deliveryPackage.attention}
            canReviewTasks={canManagePackage}
            tasks={deliveryPackage.tasks}
            teamMembers={teamMembers}
            onReviewTask={(attentionTask) => {
              if (deliveryPackage.tasks.some((task) => task.id === attentionTask.id)) {
                setTaskToEdit(attentionTask.id)
              }
            }}
          />
          <Tabs defaultValue='overview'>
            <TabsList className={cn('mb-6 max-w-full overflow-x-auto')} variant='pill'>
              <TabsTrigger value='overview'>Overview</TabsTrigger>
              <TabsTrigger value='budget'>Budget</TabsTrigger>
              <TabsTrigger value='delivery'>Delivery</TabsTrigger>
              <TabsTrigger value='outputs'>Tasks & outputs</TabsTrigger>
              <TabsTrigger value='decisions'>Decisions & dependencies</TabsTrigger>
              <TabsTrigger value='activity'>Activity & discussion</TabsTrigger>
            </TabsList>
            <TabsContent value='overview'>
              <div
                className={cn(
                  'flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end',
                )}
              >
                <div className={cn('space-y-1.5')}>
                  <p className={cn('text-xs')}>Target start date</p>
                  <DatePicker
                    className={cn(
                      'h-8 w-44 border-border bg-surface px-2.5 text-xs',
                    )}
                    disabled={!canManagePackage}
                    onChange={setTargetStartDate}
                    placeholder='Select start date'
                    value={targetStartDate}
                  />
                </div>
                <div className={cn('space-y-1.5')}>
                  <p className={cn('text-xs')}>Target end date</p>
                  <DatePicker
                    className={cn(
                      'h-8 w-44 border-border bg-surface px-2.5 text-xs',
                    )}
                    disabled={!canManagePackage}
                    onChange={setTargetEndDate}
                    placeholder='Select end date'
                    value={targetEndDate}
                  />
                </div>
                <MainButton
                  className={cn('h-8')}
                  isDisabled={
                    !canManagePackage ||
                    !hasUnsavedTargetDates ||
                    schedule.isPending ||
                    (!!targetStartDate &&
                      !!targetEndDate &&
                      targetEndDate < targetStartDate)
                  }
                  onClick={() =>
                    schedule.mutate({
                      packageId: deliveryPackage.id,
                      targetStartDate: targetStartDate || undefined,
                      targetEndDate: targetEndDate || undefined,
                      scheduleWindow: deliveryPackage.scheduleWindow,
                    })
                  }
                  variant='outline'
                >
                  {schedule.isPending
                    ? 'Saving dates…'
                    : hasUnsavedTargetDates
                      ? 'Save target dates'
                      : 'Dates saved'}
                </MainButton>
              </div>

              <section className={cn('pt-4')}>
                <div
                  className={cn(
                    'flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between',
                  )}
                >
                  <div>
                    <h3 className={cn('text-sm font-semibold text-foreground')}>
                      Package readiness
                    </h3>
                    <p className={cn('mt-1 max-w-2xl text-xs font-light')}>
                      Complete these decisions before the package owner moves it
                      from planning into delivery.
                    </p>
                  </div>
                  {/* Readiness ratio is data, so the digits render as tabular
                      mono via NumericText while "complete" stays sans. */}
                  <Badge variant={readyForDelivery ? 'success' : 'outline'}>
                    <NumericText>
                      {`${readinessChecks.filter((check) => check.complete).length}/${readinessChecks.length} complete`}
                    </NumericText>
                  </Badge>
                </div>
                <div className={cn('mt-3 grid gap-1.5 sm:grid-cols-2')}>
                  {readinessChecks.map((check) => (
                    <div
                      className={cn(
                        'flex min-h-0 items-center gap-2 border-b border-border px-1 py-2',
                      )}
                      key={check.label}
                    >
                      <Icon
                        className={cn(
                          check.complete
                            ? 'text-success'
                            : 'text-foreground-muted',
                        )}
                        name={check.complete ? 'CheckCircle' : 'Circle'}
                        size={15}
                      />
                      <div className={cn('min-w-0')}>
                        <p
                          className={cn('text-xs font-medium text-foreground')}
                        >
                          {check.label}
                        </p>
                        <p className={cn('mt-0.5 line-clamp-1 text-xs')}>
                          {check.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
                {/* NOTE (flagged): this "Next action" line hand-rolls a
                    left-accent notice (border-l-2 border-primary). The house
                    rule prefers the shared InlineNotice for status notices, but
                    InlineNotice always carries a tinted background, which would
                    change this row's look — left as a typography-only cleanup
                    here and surfaced for a follow-up decision. */}
                <p
                  className={cn(
                    'mt-3 border-l-2 border-primary px-3 py-1.5 text-xs',
                  )}
                >
                  <span className={cn('font-semibold text-foreground')}>
                    Next action:{' '}
                  </span>
                  {nextAction}
                </p>
                {canEnterReadyStage && canGovernPackageLifecycle ? (
                  <div className={cn('mt-4 flex flex-wrap items-center gap-3')}>
                    <MainButton
                      isDisabled={
                        !canGovernPackageLifecycle ||
                        !readyForDelivery ||
                        transition.isPending
                      }
                      onClick={() => {
                        transition.mutate(
                          {
                            packageId: deliveryPackage.id,
                            status: 'READY',
                          },
                          {
                            onSuccess: () =>
                              feedback.success('Package marked ready'),
                            onError: (error) =>
                              feedback.error(
                                error,
                                'Unable to mark the package ready.',
                              ),
                          },
                        )
                      }}
                    >
                      <Icon name='CheckCircle' size={15} />
                      {transition.isPending
                        ? 'Marking package ready…'
                        : 'Mark package ready'}
                    </MainButton>
                  </div>
                ) : (
                  // Explains why the "Mark package ready" action is not shown.
                  // Only a lifecycle governor (Lead Planner) can move a package's
                  // stage, so a package member without that authority must be told
                  // who progresses it rather than be instructed to move a stage
                  // selector they cannot see — a dead-end this branch avoids.
                  <p className={cn('mt-4 text-xs')}>
                    {!canGovernPackageLifecycle
                      ? 'Progressing this package between stages is a lead planner decision. Complete the outstanding readiness items above so the lead planner can move it into delivery.'
                      : deliveryPackage.lifecycleStatus === 'DRAFT'
                        ? 'Move this package to Plan details in progress before marking it ready.'
                        : deliveryPackage.lifecycleStatus === 'CANCELLED'
                          ? 'Restore this package to Plan details in progress from the stage selector before marking it ready.'
                          : 'This package has already moved beyond readiness.'}
                  </p>
                )}
              </section>
            </TabsContent>

            <TabsContent value='budget'>
              <section>
                <div className={cn('flex items-center justify-between gap-3')}>
                  <div>
                    <h3 className={cn('text-sm font-semibold text-foreground')}>
                      Package budget
                    </h3>
                    <p className={cn('mt-1 text-xs')}>
                      <NumericText>
                        {`${allocated.toLocaleString()} planned · ${BUDGET_TREATMENT_LABELS[deliveryPackage.budgetTreatment]}`}
                      </NumericText>
                    </p>
                  </div>
                  {canManageCommercials ? (
                    <div className={cn('flex flex-wrap gap-2')}>
                      <MainButton
                        size='sm'
                        variant='outline'
                        icon={<Icon name='Plus' size={12} />}
                        isLeftIconVisible
                        onClick={() => setRecordKind('allocation')}
                      >
                        Set aside budget
                      </MainButton>
                      <MainButton
                        size='sm'
                        variant='outline'
                        icon={<Icon name='Plus' size={12} />}
                        isLeftIconVisible
                        onClick={() => setRecordKind('ledger')}
                      >
                        Update cost estimate
                      </MainButton>
                    </div>
                  ) : null}
                </div>
                {!canManageCommercials ? (
                  <p
                    className={cn(
                      'mt-3 rounded-md border border-border-strong bg-surface-subtle/40 px-3 py-2 text-xs',
                    )}
                  >
                    You can review this package budget. Allocation and cost
                    changes require Lead Planner or organization commercial
                    authority.
                  </p>
                ) : null}
                <div className={cn('mt-3 space-y-2')}>
                  <div className={cn('grid gap-2 sm:grid-cols-3')}>
                    <div
                      className={cn(
                        'rounded-md border border-border bg-surface px-3 py-2',
                      )}
                    >
                      <p className={cn('text-xs')}>Package allocation</p>
                      <p className={cn('text-sm font-medium text-foreground')}>
                        <NumericText>
                          {packageAllocationAmount.toLocaleString()}
                        </NumericText>
                      </p>
                    </div>
                    <div
                      className={cn(
                        'rounded-md border border-border bg-surface px-3 py-2',
                      )}
                    >
                      <p className={cn('text-xs')}>Provider estimates</p>
                      <p className={cn('text-sm font-medium text-foreground')}>
                        <NumericText>
                          {serviceEstimateTotal.toLocaleString()}
                        </NumericText>
                      </p>
                    </div>
                    <div
                      className={cn(
                        'rounded-md border border-border bg-surface px-3 py-2',
                      )}
                    >
                      <p className={cn('text-xs')}>Unallocated headroom</p>
                      <p
                        className={cn(
                          'text-sm font-medium',
                          packageBudgetHeadroom < 0
                            ? 'text-danger'
                            : 'text-foreground',
                        )}
                      >
                        <NumericText>
                          {packageBudgetHeadroom.toLocaleString()}
                        </NumericText>
                      </p>
                    </div>
                  </div>
                  {deliveryPackage.allocations.map((item) => (
                    <div
                      className={cn(
                        'flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm',
                      )}
                      key={item.id}
                    >
                      <span className={cn('text-foreground')}>
                        {item.label}
                      </span>
                      <div className={cn('flex items-center gap-2')}>
                        <span className={cn('font-medium text-foreground')}>
                          <NumericText>
                            {item.amount.toLocaleString()}
                          </NumericText>
                        </span>
                        {canManageCommercials ? (
                          <MainButton
                            aria-label={`Edit ${item.label} budget`}
                            size='icon'
                            title={`Edit ${item.label} budget`}
                            variant='ghost'
                            icon={<Icon name='Pencil' size={14} />}
                            isIconOnly
                            onClick={() => setBudgetToEdit(item.id)}
                          />
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </TabsContent>

            <TabsContent value='delivery'>
              <section>
                <div className={cn('flex items-center justify-between gap-3')}>
                  <div>
                    <h3 className={cn('text-sm font-semibold text-foreground')}>
                      Provider services
                    </h3>
                    <p className={cn('mt-1 text-xs font-light')}>
                      Add the outside services this package needs, then procure
                      a vendor from the Vendors page.
                    </p>
                  </div>
                  {canManageDelivery ? (
                    <MainButton
                      size='sm'
                      variant='primary'
                      icon={<Icon name='Plus' size={12} />}
                      isLeftIconVisible
                      onClick={() => setRecordKind('engagement')}
                    >
                      Add required service
                    </MainButton>
                  ) : null}
                </div>
                <div className={cn('mt-3 space-y-2')}>
                  {deliveryPackage.serviceEngagements.map((item) => (
                    <div
                      className={cn(
                        'rounded-md border border-border px-3 py-2',
                      )}
                      key={item.id}
                    >
                      <div
                        className={cn(
                          'flex items-center justify-between gap-3',
                        )}
                      >
                        <p
                          className={cn('text-sm font-medium text-foreground')}
                        >
                          {item.name}
                        </p>
                      </div>
                      <p className={cn('mt-1 line-clamp-2 text-xs')}>
                        {item.brief}
                      </p>
                      <p className={cn('mt-2 text-xs')}>
                        <NumericText>
                          {`Estimated service cost: ${item.estimatedAmount?.toLocaleString() ?? 'Not estimated'}`}
                        </NumericText>
                      </p>
                      <p className={cn('mt-1 text-xs text-foreground-muted')}>
                        Coordinator:{' '}
                        {item.coordinatorPackageMemberId
                          ? packageMemberNameById.get(
                              item.coordinatorPackageMemberId,
                            ) ?? 'Former package member'
                          : 'Not assigned'}
                      </p>
                      {/*
                        Editing and cancelling are both refused once a service
                        reaches a terminal state — closed and cancelled records
                        are procurement history, which is never rewritten.
                      */}
                      {item.lifecycleStatus !== 'CLOSED' &&
                        item.lifecycleStatus !== 'CANCELLED' && (
                          <div className={cn('mt-2 flex flex-wrap gap-2')}>
                            {canCancelProviderService && (
                              <MainButton
                                size='sm'
                                variant='ghost'
                                className={cn('text-danger')}
                                onClick={() => setServiceToCancel(item.id)}
                              >
                                Cancel service
                              </MainButton>
                            )}
                            {canManageDelivery && (
                              <MainButton
                                size='sm'
                                variant='primaryOutline'
                                icon={<Icon name='Pencil' size={12} />}
                                isLeftIconVisible
                                onClick={() => setServiceToEdit(item.id)}
                              >
                                Edit service
                              </MainButton>
                            )}
                          </div>
                        )}
                    </div>
                  ))}
                </div>
              </section>
            </TabsContent>

            <TabsContent value='outputs'>
              <div className={cn('grid gap-6 lg:grid-cols-2')}>
                <section>
                  <div
                    className={cn('flex items-center justify-between gap-3')}
                  >
                    <h3 className={cn('text-sm font-semibold text-foreground')}>
                      Tasks
                    </h3>
                    {canManageDelivery ? (
                      <MainButton
                        size='sm'
                        variant='primary'
                        icon={<Icon name='Plus' size={12} />}
                        isLeftIconVisible
                        onClick={() => setRecordKind('task')}
                      >
                        Add task
                      </MainButton>
                    ) : null}
                  </div>
                  <div className={cn('mt-3 space-y-2')}>
                    {deliveryPackage.tasks.map((task) => (
                      <div
                        className={cn(
                          'rounded-md border border-border px-3 py-2',
                        )}
                        key={task.id}
                      >
                        <div className={cn('flex items-start justify-between gap-3')}>
                          <p
                            className={cn('text-sm font-medium text-foreground')}
                          >
                            {task.title}
                          </p>
                          <Badge
                            variant={
                              task.status === 'DONE'
                                ? 'successOutline'
                                : task.status === 'BLOCKED'
                                  ? 'dangerOutline'
                                  : 'warningOutline'
                            }
                          >
                            {task.status.replaceAll('_', ' ').toLowerCase()}
                          </Badge>
                          {canManagePackage ? (
                            <MainButton
                              aria-label={`Edit ${task.title}`}
                              icon={<Icon name='Pencil' size={13} />}
                              isIconOnly
                              onClick={() => setTaskToEdit(task.id)}
                              size='icon'
                              title={`Edit ${task.title}`}
                              variant='ghost'
                            />
                          ) : null}
                        </div>
                        <div className={cn('mt-2 flex items-center gap-2')}>
                          <Select
                            disabled={!canManagePackage || updateTask.isPending}
                            value={task.assignedPackageMemberId ?? '__none__'}
                            onValueChange={(value) => {
                              updateTask.mutate(
                                {
                                  taskId: task.id,
                                  expectedVersion: task.version,
                                  assignedPackageMemberId:
                                    value === '__none__' ? null : value,
                                  clearAssignedTo: value === '__none__',
                                },
                                {
                                  onSuccess: () => feedback.success('Task assignment updated'),
                                  onError: (error) => feedback.error(error, 'Unable to update task assignment.'),
                                },
                              )
                            }}
                          >
                            <SelectTrigger className={cn('h-7 w-full text-xs')}>
                              <SelectValue placeholder='Unassigned' />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value='__none__'>Unassigned</SelectItem>
                              {taskAssigneeOptions.map((assignee) => (
                                <SelectItem
                                  key={assignee.packageMemberId}
                                  value={assignee.packageMemberId}
                                >
                                  {assignee.name} — {assignee.responsibility}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        {/* Owner + due date on one muted line; NumericText sets
                            the due-date digits as tabular mono. */}
                        <p className={cn('mt-1 text-xs')}>
                          <NumericText>
                            {`${memberName(teamMembers, task.assignedTo)}${
                              task.dueDate
                                ? ` · due ${task.dueDate}`
                                : ' · no due date'
                            }`}
                          </NumericText>
                        </p>
                        {task.status === 'BLOCKED' && task.blockedReason ? (
                          <p className={cn('mt-2 text-xs text-danger')}>
                            Blocked: {task.blockedReason}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </section>

                {/*
                  The package's outputs, across every service, driven by the
                  same shared panel the single-service Service Workspace uses —
                  one source of truth for the deliverable UI. `engagementNameById`
                  turns on the per-row service label because this list spans
                  services; the header action carries "Add deliverable".
                */}
                <ServiceDeliverablesPanel
                  canAcceptOutputs={canAcceptOutputs}
                  canManageDelivery={canManageDelivery}
                  deliverables={deliveryPackage.deliverables}
                  engagementNameById={engagementNameById}
                  heading='Expected deliverables'
                  ownerNameById={packageMemberNameById}
                  ownerOptions={taskAssigneeOptions}
                  pending={deliverablePending}
                  headerAction={
                    canManageDelivery ? (
                      <MainButton
                        size='sm'
                        variant='primary'
                        icon={<Icon name='Plus' size={12} />}
                        isLeftIconVisible
                        onClick={() => setRecordKind('deliverable')}
                      >
                        Add deliverable
                      </MainButton>
                    ) : null
                  }
                  onAccept={(deliverable) =>
                    acceptDeliverable.mutate({
                      packageId: deliveryPackage.id,
                      deliverableId: deliverable.id,
                    })
                  }
                  onAssignOwner={(deliverable, ownerPackageMemberId) =>
                    assignDeliverableOwner.mutate(
                      {
                        packageId: deliveryPackage.id,
                        deliverableId: deliverable.id,
                        ownerPackageMemberId,
                      },
                      {
                        onSuccess: () => feedback.success('Deliverable owner updated'),
                        onError: (error) =>
                          feedback.error(error, 'Unable to reassign the deliverable.'),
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
                  Guided package sign-off. The flow itself stays mounted (so its
                  terminal success modal survives the accept, which flips
                  readiness off); its `ready` prop decides whether the trigger
                  shows — only when the backend marks the package ready and it is
                  not already terminal.
                */}
                {canAcceptOutputs ? (
                  <div className={cn('flex justify-end')}>
                    <AcceptPackageFlow
                      deliveryPackage={deliveryPackage}
                      ready={
                        deliveryPackage.readyToAccept &&
                        deliveryPackage.lifecycleStatus !== 'ACCEPTED' &&
                        deliveryPackage.lifecycleStatus !== 'CLOSED'
                      }
                      onAccept={acceptPackageToAccepted}
                    />
                  </div>
                ) : null}
              </div>
            </TabsContent>
            <TabsContent value='decisions'>
              <PackageDecisionsDependenciesPanel
                canManageDependencies={canManageDependencies}
                canManagePackage={canManagePackage}
                coordinators={serviceCoordinatorOptions}
                deliveryPackage={deliveryPackage}
                eventId={eventId}
                ownerNameById={packageMemberNameById}
                packageNameById={packageNameById}
              />
            </TabsContent>
            <TabsContent value='activity'>
              <PackageCollaborationPanel
                canPost={canPostToPackage}
                currentUserId={session?.user.id}
                deliveryPackage={deliveryPackage}
                eventId={eventId}
                eventTeam={teamMembers}
                packageNames={packageNameById}
              />
            </TabsContent>
          </Tabs>
        </div>
      </AppDialog>

      <AddPackageRecordDialog
        eventId={eventId}
        kind={
          recordKind === 'allocation' || recordKind === 'ledger'
            ? canManageCommercials
              ? recordKind
              : null
            : canManageDelivery
              ? recordKind
              : null
        }
        packageId={deliveryPackage.id}
        packageName={deliveryPackage.name}
        packageScope={deliveryPackage.scope}
        allocations={deliveryPackage.allocations}
        serviceEngagements={deliveryPackage.serviceEngagements}
        serviceCoordinators={serviceCoordinatorOptions}
        taskAssignees={taskAssigneeOptions}
        onChangeKind={setRecordKind}
        onOpenChange={(next) => {
          if (!next) setRecordKind(null)
        }}
      />
      <EditPackageTaskDialog
        eventId={eventId}
        open={Boolean(taskToEdit)}
        onOpenChange={(next) => {
          if (!next) setTaskToEdit(null)
        }}
        task={deliveryPackage.tasks.find((task) => task.id === taskToEdit) ?? null}
        taskAssignees={taskAssigneeOptions}
      />
      {/* Shared reason capture for the request-changes / waive decisions. */}
      <DeliverableReasonDialog
        deliverableName={reasonTarget?.name ?? null}
        kind={reasonKind}
        pending={requestChanges.isPending || waiveDeliverable.isPending}
        onConfirm={confirmDeliverableReason}
        onOpenChange={(open) => {
          if (!open) {
            setReasonKind(null)
            setReasonTarget(null)
          }
        }}
      />
      {canManageCommercials ? (
        <EditPackageBudgetDialog
          allocation={
            deliveryPackage.allocations.find(
              (item) => item.id === budgetToEdit,
            ) ?? null
          }
          eventId={eventId}
          packageId={deliveryPackage.id}
          onOpenChange={(next) => {
            if (!next) setBudgetToEdit(null)
          }}
        />
      ) : null}
      {canManageDelivery ? (
        <EditProviderServiceDialog
          coordinators={serviceCoordinatorOptions}
          engagement={
            deliveryPackage.serviceEngagements.find(
              (item) => item.id === serviceToEdit,
            ) ?? null
          }
          eventId={eventId}
          packageId={deliveryPackage.id}
          onOpenChange={(next) => {
            if (!next) setServiceToEdit(null)
          }}
        />
      ) : null}
      {serviceToCancel ? (
        <CancelProviderServiceDialog
          engagementId={serviceToCancel}
          eventId={eventId}
          open
          packageId={deliveryPackage.id}
          serviceName={
            deliveryPackage.serviceEngagements.find(
              (item) => item.id === serviceToCancel,
            )?.name ?? 'provider service'
          }
          onOpenChange={(next) => {
            if (!next) setServiceToCancel(null)
          }}
        />
      ) : null}
      {canRemovePackage ? (
        <RemoveDeliveryPackageDialog
          eventId={eventId}
          open={removalOpen}
          packageId={deliveryPackage.id}
          packageName={deliveryPackage.name}
          permanentDelete={canPermanentlyDelete}
          onRemoved={(action) => {
            onOpenChange(false)
            onPackageRemoved?.(action, deliveryPackage.name)
          }}
          onOpenChange={setRemovalOpen}
        />
      ) : null}
    </>
  )
}
