'use client'

import { cn, formatCurrency } from '@eventorch/ui/lib/utils'
import { AppDialog } from '@eventorch/ui/components/app-dialog'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@eventorch/ui/components/accordion'
import {
  Alert,
  AlertTitle,
  AlertDescription,
} from '@eventorch/ui/components/alert'
import { InlineNotice } from '@eventorch/ui/components/inline-notice'
import { Badge } from '@eventorch/ui/components/badge'
import { Button } from '@eventorch/ui/components/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@eventorch/ui/components/dialog'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@eventorch/ui/components/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@eventorch/ui/components/dropdown-menu'
import { Field, FieldGroup, FieldLabel } from '@eventorch/ui/components/field'
import { Label } from '@eventorch/ui/components/label'
import { NumericText } from '@eventorch/ui/components/numeric-text'
import { Textarea } from '@eventorch/ui/components/textarea'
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
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useSession } from '@/lib/session'
import { feedback } from '@/lib/tools/feedback'
import {
  useEventAuthorization,
  useStageReadiness,
} from '../../hooks/use-planner-event'
import { useUpdateTask } from '../../hooks/use-collaboration'
import { canEventAction, canPackage } from '../../lib/event-authorization'
import {
  useAddPackageTeamMemberMutation,
  useAcceptPackageDeliverableMutation,
  useAssignPackageEngagementCoordinatorMutation,
  useCoordinationCommercialWorkspace,
  useCreatePackageDependencyMutation,
  useCreateServiceDependencyMutation,
  useAssignPackageDeliverableOwnerMutation,
  useRequestPackageDeliverableChangesMutation,
  useSetDeliveryPackageHealthMutation,
  useSetPackageDependencyStatusMutation,
  useSetServiceDependencyStatusMutation,
  useUpdateDeliveryPackageSetupMutation,
  useSubmitPackageDeliverableMutation,
  useTransitionDeliveryPackageMutation,
  useScheduleDeliveryPackageMutation,
  useWaivePackageDeliverableMutation,
} from '../../hooks/use-corporate-plan'
import type { EventTeamMemberResponse } from '../../types/corporate-planning'
import type {
  DeliveryPackage,
  DeliveryStrategy,
  PackageBudgetTreatment,
  PackageDeliverable,
  PackageTask,
  PackageHealth,
  PackageScheduleWindow,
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
  DELIVERY_STRATEGY_LABELS,
  PACKAGE_HEALTH_LABELS,
  PACKAGE_SCHEDULE_WINDOW_LABELS,
  PACKAGE_STATUS_LABELS,
} from './planner-language'
import { CancelProviderServiceDialog } from './cancel-provider-service-dialog'
import { EditPackageBudgetDialog } from './edit-package-budget-dialog'
import { EditProviderServiceDialog } from './edit-provider-service-dialog'
import { RemoveDeliveryPackageDialog } from './remove-delivery-package-dialog'
import { PackageTeamPanel } from './package-team-panel'
import { EditPackageTaskDialog } from './edit-package-task-dialog'
import { EditPackageDeliverableDialog } from './edit-package-deliverable-dialog'
import {
  packageExecutionOwners,
  packageServiceCoordinators,
} from './package-team-options'
import {
  formatEventWindowDate,
  readinessActionCopy,
  needsCommercialAgreement,
  type PackageReadinessCheck,
  type PackageReadinessCode,
} from './package-readiness-action'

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

function formatTaskDueDate(value: string | null | undefined): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

type PackageWorkspaceTab =
  | 'overview'
  | 'budget'
  | 'delivery'
  | 'outputs'
  | 'dependencies'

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
  const controlledAllocation = deliveryPackage.allocations
    .filter((item) => item.fundingTreatment === 'CONTROLLED_BUDGET')
    .reduce((total, item) => total + item.amount, 0)
  const supplierEstimates = deliveryPackage.serviceEngagements.reduce(
    (total, item) => total + (item.estimatedAmount ?? 0),
    0,
  )
  const budgetShortfall =
    deliveryPackage.budgetTreatment === 'CONTROLLED_BUDGET' &&
    controlledAllocation < supplierEstimates
  return [
    {
      code: 'OWNER',
      label: 'Package Lead',
      complete: deliveryPackage.packageTeam.some(
        (item) => item.role === 'ACCOUNTABLE',
      ),
      detail:
        'Choose the person accountable for preparing and coordinating this package.',
    },
    {
      code: 'DELIVERY_APPROACH',
      label: 'Who will deliver it',
      complete: deliveryPackage.deliveryStrategy !== 'UNDECIDED',
      detail: 'Choose who will carry out the work for this package.',
    },
    {
      code: 'BUDGET_TREATMENT',
      label: 'How it will be paid for',
      complete: deliveryPackage.budgetTreatment !== 'TO_BE_ESTIMATED',
      detail: 'Choose the source that will cover this package’s cost.',
    },
    {
      code: 'TARGET_DATE',
      label: 'Set the working dates',
      complete: Boolean(
        deliveryPackage.targetStartDate && deliveryPackage.targetEndDate,
      ),
      detail:
        'Set when preparation starts and when this package must be ready.',
    },
    {
      code: 'OUTPUT',
      label: 'What must be delivered and who will prepare it',
      complete:
        deliveryPackage.deliverables.length > 0 &&
        deliveryPackage.deliverables.every(
          (deliverable) =>
            Boolean(deliverable.ownerPackageMemberId) &&
            Boolean(deliverable.dueDate) &&
            Boolean(deliverable.acceptanceCriteria.trim()),
        ),
      detail:
        'Define acceptance criteria, a preparation owner, and a due date for every output.',
    },
    {
      code: 'PROVIDER' as const,
      label: requiresService
        ? 'External services and coordinators'
        : 'Work to be done',
      complete: requiresService
        ? deliveryPackage.serviceEngagements.length > 0 &&
          deliveryPackage.serviceEngagements.every(
            (engagement) =>
              Boolean(engagement.coordinatorPackageMemberId) &&
              Boolean(engagement.targetDeliveryDate),
          )
        : deliveryPackage.tasks.length > 0,
      detail: requiresService
        ? 'Add the outside services needed and assign a coordinator for each.'
        : 'Add a task the team must complete to deliver this package.',
    },
    {
      code: 'TASK_PLAN',
      label: 'Tasks have owners and due dates',
      complete: deliveryPackage.tasks.every(
        (task) =>
          Boolean(task.assignedPackageMemberId) && Boolean(task.dueDate),
      ),
      detail:
        'Open tasks may continue into Control, but each one needs an owner and a due date.',
    },
    {
      code: 'ALLOCATION',
      label: budgetShortfall
        ? 'Package budget covers estimated services'
        : 'Agree the package budget',
      actionLabel: budgetShortfall
        ? 'Review package budget'
        : 'Agree the package budget',
      complete:
        deliveryPackage.budgetTreatment !== 'TO_BE_ESTIMATED' &&
        (deliveryPackage.budgetTreatment !== 'CONTROLLED_BUDGET' ||
          (deliveryPackage.allocations.some(
            (item) =>
              item.fundingTreatment === 'CONTROLLED_BUDGET' && item.amount > 0,
          ) &&
            deliveryPackage.allocations
              .filter((item) => item.fundingTreatment === 'CONTROLLED_BUDGET')
              .reduce((sum, item) => sum + item.amount, 0) >=
              deliveryPackage.serviceEngagements.reduce(
                (sum, item) => sum + (item.estimatedAmount ?? 0),
                0,
              ))),
      detail: budgetShortfall
        ? 'The package allocation is lower than the known supplier estimates. Increase the allocation or revise the planned requirements.'
        : 'Set the package spending limit before estimating supplier requirements. If later estimates exceed it, revise the budget.',
    },
    {
      code: 'COST_ESTIMATES',
      label: 'Estimate each supplier requirement',
      complete: deliveryPackage.serviceEngagements.every(
        (item) =>
          item.estimatedAmount !== null &&
          (item.estimatedAmount > 0 ||
            ['SPONSORED', 'IN_KIND', 'INTERNAL_RESOURCE'].includes(
              deliveryPackage.budgetTreatment,
            )),
      ),
      detail:
        'Estimate every service within the agreed package budget. Use a sponsored, in-kind or internal funding arrangement for no-cost work.',
    },
    {
      code: 'DECISIONS',
      label: 'Planning decisions resolved',
      complete: deliveryPackage.decisions.every(
        (decision) => decision.status !== 'OPEN',
      ),
      detail:
        'Resolve or waive planning decisions before approving the baseline.',
    },
    {
      code: 'BLOCKERS',
      label: 'Critical work status',
      actionLabel: 'Review blocked work',
      complete:
        deliveryPackage.health !== 'BLOCKED' &&
        deliveryPackage.tasks.every((task) => task.status !== 'BLOCKED'),
      detail:
        'One or more critical tasks are blocked. Review the tasks and resolve or escalate the issue before approval.',
    },
  ]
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
  const router = useRouter()
  const addTeamMember = useAddPackageTeamMemberMutation(eventId)
  const workspace = useCoordinationCommercialWorkspace(eventId)
  const createPackageDependency = useCreatePackageDependencyMutation(eventId)
  const createServiceDependency = useCreateServiceDependencyMutation(eventId)
  const setPackageDependencyStatus =
    useSetPackageDependencyStatusMutation(eventId)
  const setServiceDependencyStatus =
    useSetServiceDependencyStatusMutation(eventId)
  const updateTask = useUpdateTask(eventId)
  const transition = useTransitionDeliveryPackageMutation(eventId)
  const schedule = useScheduleDeliveryPackageMutation(eventId)
  const setHealth = useSetDeliveryPackageHealthMutation(eventId)
  const updateSetup = useUpdateDeliveryPackageSetupMutation(eventId)
  const acceptDeliverable = useAcceptPackageDeliverableMutation(eventId)
  const assignDeliverableOwner =
    useAssignPackageDeliverableOwnerMutation(eventId)
  const assignEngagementCoordinator =
    useAssignPackageEngagementCoordinatorMutation(eventId)
  const submitDeliverable = useSubmitPackageDeliverableMutation(eventId)
  const requestChanges = useRequestPackageDeliverableChangesMutation(eventId)
  const waiveDeliverable = useWaivePackageDeliverableMutation(eventId)
  const { data: session } = useSession()
  const authorization = useEventAuthorization(eventId)
  const coordinationStage = useStageReadiness(eventId, 'COORDINATION')
  const [recordKind, setRecordKind] = useState<PackageRecordKind | null>(null)
  const [taskToEdit, setTaskToEdit] = useState<string | null>(null)
  const [taskToBlock, setTaskToBlock] = useState<PackageTask | null>(null)
  const [blockedReason, setBlockedReason] = useState('')
  const [deliverableToEdit, setDeliverableToEdit] = useState<string | null>(
    null,
  )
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
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [riskOpen, setRiskOpen] = useState(false)
  const [teamOpen, setTeamOpen] = useState(false)
  const [targetDatesOpen, setTargetDatesOpen] = useState(false)
  const [reviewChangesOpen, setReviewChangesOpen] = useState(false)
  const [reviewNote, setReviewNote] = useState('')
  const [riskDraft, setRiskDraft] = useState<PackageHealth>(
    deliveryPackage.health,
  )
  const [riskReason, setRiskReason] = useState(
    deliveryPackage.healthReason ?? '',
  )
  const [readinessAction, setReadinessAction] =
    useState<PackageReadinessCode | null>(null)
  const [readinessOwnerId, setReadinessOwnerId] = useState('')
  const [readinessDeliveryStrategy, setReadinessDeliveryStrategy] =
    useState<DeliveryStrategy>(deliveryPackage.deliveryStrategy)
  const [readinessBudgetTreatment, setReadinessBudgetTreatment] =
    useState<PackageBudgetTreatment>(deliveryPackage.budgetTreatment)
  const [setupDeliveryStrategy, setSetupDeliveryStrategy] =
    useState<DeliveryStrategy>(deliveryPackage.deliveryStrategy)
  const [setupBudgetTreatment, setSetupBudgetTreatment] =
    useState<PackageBudgetTreatment>(deliveryPackage.budgetTreatment)
  const [activeTab, setActiveTab] = useState<PackageWorkspaceTab>('overview')
  const [dependencyPredecessorId, setDependencyPredecessorId] = useState('')
  const [dependencyReason, setDependencyReason] = useState('')
  const [servicePredecessorId, setServicePredecessorId] = useState('')
  const [serviceSuccessorId, setServiceSuccessorId] = useState('')
  const [serviceDependencyReason, setServiceDependencyReason] = useState('')
  const [targetStartDate, setTargetStartDate] = useState(
    deliveryPackage.targetStartDate ?? '',
  )
  const [targetEndDate, setTargetEndDate] = useState(
    deliveryPackage.targetEndDate ?? '',
  )
  const [scheduleWindow, setScheduleWindow] = useState<PackageScheduleWindow>(
    deliveryPackage.scheduleWindow,
  )

  useEffect(() => {
    const requestedTab = new URLSearchParams(window.location.search).get('tab')
    if (
      requestedTab === 'overview' ||
      requestedTab === 'budget' ||
      requestedTab === 'delivery' ||
      requestedTab === 'outputs' ||
      requestedTab === 'decisions'
    ) {
      setActiveTab(requestedTab === 'decisions' ? 'dependencies' : requestedTab)
    }
  }, [])
  const packageAllocationAmount = deliveryPackage.allocations.reduce(
    (total, item) => total + item.amount,
    0,
  )
  const packageBudgetAllocation =
    deliveryPackage.allocations.find(
      (item) => item.label === 'Package budget',
    ) ??
    deliveryPackage.allocations[0] ??
    null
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
      item.packageTeam.map(
        (member) =>
          [member.id, memberName(teamMembers, member.teamMemberId)] as const,
      ),
    ),
  )
  const packageBudgetHeadroom = packageAllocationAmount - serviceEstimateTotal
  const currency =
    workspace.data?.budget?.currency ??
    workspace.data?.guardrail?.currency ??
    'GBP'
  const hasUnsavedTargetDates =
    targetStartDate !== (deliveryPackage.targetStartDate ?? '') ||
    targetEndDate !== (deliveryPackage.targetEndDate ?? '') ||
    scheduleWindow !== deliveryPackage.scheduleWindow
  const hasUnsavedSetup =
    setupDeliveryStrategy !== deliveryPackage.deliveryStrategy ||
    setupBudgetTreatment !== deliveryPackage.budgetTreatment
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
  const currentTeamMemberId =
    teamMembers.find((member) => member.userId === session?.user.id)?.id ?? null
  const currentPackageMemberId =
    deliveryPackage.packageTeam.find(
      (member) => member.teamMemberId === currentTeamMemberId,
    )?.id ?? null
  const isCurrentPackageLead = accountable?.teamMemberId === currentTeamMemberId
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
  const canManageDependencies =
    canEventAction(authorizationSnapshot, 'MANAGE_DEPENDENCIES') ||
    canManagePackage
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
  const canManageDelivery = canPackage(
    authorizationSnapshot,
    deliveryPackage,
    currentTeamMemberId,
    'MANAGE_ASSIGNED_DELIVERY',
  )
  const canSubmitPackageForReview = canPackage(
    authorizationSnapshot,
    deliveryPackage,
    currentTeamMemberId,
    'SUBMIT_PACKAGE_FOR_REVIEW',
  )
  const canConfirmPackagePlan = canEventAction(
    authorizationSnapshot,
    'CONFIRM_PACKAGE_PLAN',
  )
  const canAcceptOutputs = canPackage(
    authorizationSnapshot,
    deliveryPackage,
    currentTeamMemberId,
    'ACCEPT_PACKAGE_OUTPUT',
  )
  // True while any deliverable lifecycle mutation is in flight, to lock the
  // panel's per-row actions against double submission.
  const deliverablePending =
    submitDeliverable.isPending ||
    acceptDeliverable.isPending ||
    requestChanges.isPending ||
    waiveDeliverable.isPending ||
    assignDeliverableOwner.isPending
  const coordinationComplete = coordinationStage.data?.status === 'COMPLETE'
  const packageLeadName = accountable
    ? memberName(teamMembers, accountable.teamMemberId)
    : 'the Package Lead'
  const awaitingPackageLeadSubmission =
    !coordinationComplete &&
    deliveryPackage.lifecycleStatus === 'DRAFT' &&
    readyForDelivery &&
    authorizationSnapshot?.role === 'LEAD_PLANNER' &&
    !isCurrentPackageLead
  // The spending limit needs Lead Planner or financial authority, so while it
  // is open the Package Lead is blocked on them — not the other way round.
  const blockedOnCommercialAgreement = needsCommercialAgreement(
    readinessChecks,
    deliveryPackage.lifecycleStatus,
  )
  const packageReadinessLabel = coordinationComplete
    ? 'Baseline captured'
    : awaitingPackageLeadSubmission
      ? 'Awaiting submission'
      : deliveryPackage.lifecycleStatus === 'READY'
        ? 'Confirmed'
        : deliveryPackage.lifecycleStatus === 'PLANNED'
          ? 'In review'
          : readyForDelivery
            ? 'Ready for review'
            : 'Planning gaps to resolve'
  const hasReviewFeedback = Boolean(deliveryPackage.reviewFeedback?.trim())
  const planningSteps: { title: string; codes: PackageReadinessCode[] }[] = [
    {
      title: 'Define requirements & dates',
      codes: ['DELIVERY_APPROACH', 'TARGET_DATE', 'OUTPUT', 'PROVIDER'],
    },
    { title: 'Assign people & organise work', codes: ['OWNER', 'TASK_PLAN'] },
    {
      title: 'Plan costs & funding',
      codes: ['BUDGET_TREATMENT', 'ALLOCATION', 'COST_ESTIMATES'],
    },
    {
      title: 'Resolve planning risks',
      codes: ['DECISIONS', 'BLOCKERS'],
    },
  ]
  const orderedChecks = planningSteps.flatMap((step) =>
    step.codes.flatMap((code) =>
      readinessChecks.filter((check) => check.code === code),
    ),
  )
  const planningPackages = (
    workspace.data?.packages ?? [deliveryPackage]
  ).filter((item) => item.lifecycleStatus !== 'CANCELLED')
  const serviceDependencies = workspace.data?.serviceDependencies ?? []
  const packageDependencies = deliveryPackage.dependencies.filter(
    (dependency) =>
      dependency.predecessorPackageId === deliveryPackage.id ||
      dependency.successorPackageId === deliveryPackage.id,
  )
  const packageServices = deliveryPackage.serviceEngagements
  const packageServiceDependencies = serviceDependencies.filter(
    (dependency) =>
      packageServices.some(
        (service) => service.id === dependency.predecessorServiceId,
      ) &&
      packageServices.some(
        (service) => service.id === dependency.successorServiceId,
      ),
  )
  const nextReadinessCheck = orderedChecks.find((check) => !check.complete)
  const nextReadinessAction = nextReadinessCheck
    ? readinessActionCopy(nextReadinessCheck, canManageCommercials)
    : null
  const currentPlanningStep = planningSteps.find((step) =>
    step.codes.some((code) =>
      readinessChecks.some((check) => check.code === code && !check.complete),
    ),
  )
  const missingEstimateCount = deliveryPackage.serviceEngagements.filter(
    (item) =>
      item.estimatedAmount === null ||
      (item.estimatedAmount === 0 &&
        !['SPONSORED', 'IN_KIND', 'INTERNAL_RESOURCE'].includes(
          deliveryPackage.budgetTreatment,
        )),
  ).length
  const supplierEstimateActionLabel = `Estimate supplier requirement${missingEstimateCount === 1 ? '' : 's'} · ${missingEstimateCount} remaining`
  const hasBudgetShortfall =
    deliveryPackage.budgetTreatment === 'CONTROLLED_BUDGET' &&
    missingEstimateCount === 0 &&
    packageBudgetHeadroom < 0
  const budgetShortfallAmount = Math.abs(packageBudgetHeadroom)
  const hasBlockedTask = deliveryPackage.tasks.some(
    (task) => task.status === 'BLOCKED',
  )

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

  function updateTaskStatus(
    task: PackageTask,
    status: string,
    reason: string | null = null,
  ) {
    updateTask.mutate(
      {
        taskId: task.id,
        expectedVersion: task.version,
        status,
        blockedReason: status === 'BLOCKED' ? reason : null,
      },
      {
        onSuccess: () => {
          setTaskToBlock(null)
          setBlockedReason('')
          feedback.success('Task status updated')
        },
        onError: (error) =>
          feedback.error(error, 'Unable to update task status.'),
      },
    )
  }

  function openReadinessCheck(code: PackageReadinessCode) {
    if (code === 'COST_ESTIMATES') {
      const service = deliveryPackage.serviceEngagements.find(
        (item) =>
          item.estimatedAmount === null ||
          (item.estimatedAmount === 0 &&
            !['SPONSORED', 'IN_KIND', 'INTERNAL_RESOURCE'].includes(
              deliveryPackage.budgetTreatment,
            )),
      )
      if (service && canManageDelivery) setServiceToEdit(service.id)
      else setActiveTab('delivery')
      return
    }
    if (code === 'ALLOCATION') {
      setActiveTab('budget')
      if (canManageCommercials) {
        if (packageBudgetAllocation) setBudgetToEdit(packageBudgetAllocation.id)
        else setRecordKind('allocation')
      }
      return
    }

    if (code === 'TARGET_DATE') {
      setTargetDatesOpen(true)
      return
    }
    if (code === 'OUTPUT' || code === 'OUTPUT_DEFINED') {
      if (deliveryPackage.deliverables.length === 0)
        setRecordKind('deliverable')
      else setActiveTab('outputs')
      return
    }
    if (code === 'PROVIDER') {
      const requiresService =
        deliveryPackage.deliveryStrategy === 'EXTERNAL' ||
        deliveryPackage.deliveryStrategy === 'HYBRID'
      if (requiresService) {
        if (deliveryPackage.serviceEngagements.length === 0) {
          setRecordKind('engagement')
        } else {
          setActiveTab('delivery')
        }
      } else {
        setRecordKind('task')
      }
      return
    }
    if (code === 'PROVIDER_SERVICE') {
      setRecordKind('engagement')
      return
    }
    if (code === 'DELIVERY_WORK') {
      setRecordKind('task')
      return
    }
    if (code === 'TASK_PLAN') {
      if (deliveryPackage.tasks.length === 0) setRecordKind('task')
      else setActiveTab('outputs')
      return
    }
    if (code === 'BLOCKERS') {
      setActiveTab('outputs')
      return
    }
    if (code === 'DECISIONS' || code === 'DEPENDENCIES') {
      setActiveTab('dependencies')
      return
    }
    setReadinessOwnerId(accountable?.teamMemberId ?? '')
    setReadinessDeliveryStrategy(deliveryPackage.deliveryStrategy)
    setReadinessBudgetTreatment(deliveryPackage.budgetTreatment)
    setReadinessAction(code)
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
  useEffect(() => {
    setTargetStartDate(deliveryPackage.targetStartDate ?? '')
    setTargetEndDate(deliveryPackage.targetEndDate ?? '')
  }, [deliveryPackage.targetEndDate, deliveryPackage.targetStartDate])
  useEffect(() => {
    setRiskDraft(deliveryPackage.health)
    setRiskReason(deliveryPackage.healthReason ?? '')
  }, [deliveryPackage.health, deliveryPackage.healthReason])
  useEffect(() => {
    setSetupDeliveryStrategy(deliveryPackage.deliveryStrategy)
    setSetupBudgetTreatment(deliveryPackage.budgetTreatment)
  }, [deliveryPackage.budgetTreatment, deliveryPackage.deliveryStrategy])
  return (
    <>
      <AppDialog
        className={cn(page ? 'w-full bg-transparent' : 'sm:max-w-5xl')}
        open={open}
        presentation={page ? 'page' : 'dialog'}
        title={`${deliveryPackage.packageCode} · ${deliveryPackage.name}`}
        onOpenChange={onOpenChange}
      >
        <div className={cn('space-y-14')}>
          <Card className={cn('gap-0 border-0 bg-transparent p-0 py-0 shadow-none')}>
            <CardHeader className={cn('px-0 py-0')}>
              <CardTitle className={cn('flex items-center gap-2')}>
                <Icon name="Briefcase" size={16} />
                Package summary
              </CardTitle>
              <CardDescription className={cn('max-w-3xl text-xs')}>
                {deliveryPackage.scope}
              </CardDescription>
              <CardAction className={cn('flex items-center gap-2')}>
                <Badge
                  variant={
                    deliveryPackage.health === 'ON_TRACK'
                      ? readyForDelivery
                        ? 'success'
                        : 'outline'
                      : deliveryPackage.health === 'AT_RISK'
                        ? 'warning'
                        : 'danger'
                  }
                >
                  {!readyForDelivery && deliveryPackage.health === 'ON_TRACK'
                    ? 'Planning incomplete'
                    : PACKAGE_HEALTH_LABELS[deliveryPackage.health]}
                </Badge>
                {canManagePackage ||
                canManageCommercials ||
                canRemovePackage ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <MainButton
                        aria-label="Package actions"
                        icon={<Icon name="MoreHorizontal" size={16} />}
                        isIconOnly
                        size="icon"
                        title="Package actions"
                        variant="ghost"
                      />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {canManagePackage || canManageCommercials ? (
                        <DropdownMenuItem
                          onSelect={() => {
                            setSetupDeliveryStrategy(
                              deliveryPackage.deliveryStrategy,
                            )
                            setSetupBudgetTreatment(
                              deliveryPackage.budgetTreatment,
                            )
                            setDetailsOpen(true)
                          }}
                        >
                          <Icon name="Edit" size={14} />
                          Delivery setup
                        </DropdownMenuItem>
                      ) : null}
                      {canManagePackage ? (
                        <DropdownMenuItem onSelect={() => setRiskOpen(true)}>
                          <Icon name="Warning2" size={14} />
                          Update delivery risk
                        </DropdownMenuItem>
                      ) : null}
                      <DropdownMenuItem onSelect={() => setTeamOpen(true)}>
                        <Icon name="People" size={14} />
                        Delivery team
                      </DropdownMenuItem>
                      {canManagePackage ? (
                        <DropdownMenuItem
                          onSelect={() => setTargetDatesOpen(true)}
                        >
                          <Icon name="Calendar" size={14} />
                          Package schedule
                        </DropdownMenuItem>
                      ) : null}
                      {canRemovePackage ? (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => setRemovalOpen(true)}
                          >
                            <Icon name="Trash" size={14} />
                            {canPermanentlyDelete
                              ? 'Delete draft'
                              : 'Cancel package'}
                          </DropdownMenuItem>
                        </>
                      ) : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </CardAction>
            </CardHeader>
            <CardContent className={cn('px-0 pt-5')}>
              <div
                className={cn(
                  'grid gap-4 sm:grid-cols-2 lg:grid-cols-4',
                )}
              >
                <dl
                  className={cn(
                    'flex min-w-0 flex-col rounded-lg border border-border bg-surface p-5',
                  )}
                >
                  <div className={cn('flex items-center gap-3')}>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'grid size-8 shrink-0 place-items-center rounded-md bg-surface-subtle text-foreground-muted',
                      )}
                    >
                      <Icon name="User" size={16} />
                    </span>
                    <dt className={cn('min-w-0 text-sm text-foreground-muted')}>
                      Package Lead
                    </dt>
                  </div>
                  <dd
                    className={cn(
                      'mt-6 wrap-break-word text-base font-semibold tracking-tight text-foreground',
                    )}
                  >
                    {accountable
                      ? memberName(teamMembers, accountable.teamMemberId)
                      : 'Package Lead needed'}
                  </dd>
                </dl>
                <dl
                  className={cn(
                    'flex min-w-0 flex-col rounded-lg border border-border bg-surface p-5',
                  )}
                >
                  <div className={cn('flex items-center gap-3')}>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'grid size-8 shrink-0 place-items-center rounded-md bg-surface-subtle text-foreground-muted',
                      )}
                    >
                      <Icon name="People" size={16} />
                    </span>
                    <dt className={cn('min-w-0 text-sm text-foreground-muted')}>
                      Team
                    </dt>
                  </div>
                  <dd className={cn('mt-6 text-base font-semibold tracking-tight')}>
                    {deliveryPackage.packageTeam.length}{' '}
                    {deliveryPackage.packageTeam.length === 1
                      ? 'member'
                      : 'members'}
                    <PackageTeamPanel
                      packageTeam={deliveryPackage.packageTeam}
                      canManage={canManagePackageTeam}
                      hideTrigger
                      open={teamOpen}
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
                      onOpenChange={setTeamOpen}
                    />
                  </dd>
                </dl>
                <dl
                  className={cn(
                    'flex min-w-0 flex-col rounded-lg border border-border bg-surface p-5',
                  )}
                >
                  <div className={cn('flex items-center gap-3')}>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'grid size-8 shrink-0 place-items-center rounded-md bg-surface-subtle text-foreground-muted',
                      )}
                    >
                      <Icon name="Calendar" size={16} />
                    </span>
                    <dt className={cn('min-w-0 text-sm text-foreground-muted')}>
                      Target window
                    </dt>
                  </div>
                  <dd
                    className={cn(
                      'mt-6 wrap-break-word text-base font-semibold tracking-tight text-foreground',
                    )}
                  >
                    {deliveryPackage.targetStartDate ||
                    deliveryPackage.targetEndDate
                      ? `${deliveryPackage.targetStartDate ? formatEventWindowDate(deliveryPackage.targetStartDate) : 'Not set'} – ${deliveryPackage.targetEndDate ? formatEventWindowDate(deliveryPackage.targetEndDate) : 'Not set'}`
                      : 'Not scheduled'}
                  </dd>
                </dl>
                <dl
                  className={cn(
                    'flex min-w-0 flex-col rounded-lg border border-border bg-surface p-5',
                  )}
                >
                  <div className={cn('flex items-center gap-3')}>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'grid size-8 shrink-0 place-items-center rounded-md bg-surface-subtle text-foreground-muted',
                      )}
                    >
                      <Icon name="Clock" size={16} />
                    </span>
                    <dt className={cn('min-w-0 text-sm text-foreground-muted')}>
                      Schedule
                    </dt>
                  </div>
                  <dd
                    className={cn(
                      'mt-6 wrap-break-word text-base font-semibold tracking-tight text-foreground',
                    )}
                  >
                    {
                      PACKAGE_SCHEDULE_WINDOW_LABELS[
                        deliveryPackage.scheduleWindow
                      ]
                    }
                  </dd>
                </dl>
              </div>
            </CardContent>
          </Card>

          <Tabs
            value={activeTab}
            onValueChange={(value) =>
              setActiveTab(value as PackageWorkspaceTab)
            }
          >
            <TabsList
              className={cn('mb-5 max-w-full overflow-x-auto')}
              variant="pill"
            >
              <TabsTrigger value="overview">
                {coordinationComplete ? 'Package overview' : 'Planning guide'}
              </TabsTrigger>
              <TabsTrigger value="budget">Costs & funding</TabsTrigger>
              <TabsTrigger value="delivery">Suppliers</TabsTrigger>
              <TabsTrigger value="outputs">Work & outputs</TabsTrigger>
              <TabsTrigger value="dependencies">Dependencies</TabsTrigger>
            </TabsList>
            <TabsContent value="overview">
              {coordinationComplete ? (
                <section
                  aria-labelledby="control-package-heading"
                  className="space-y-5"
                >
                  <Alert role="status">
                    <Icon name="InfoCircle" size={16} />
                    <AlertTitle>This package is managed in Control</AlertTitle>
                    <AlertDescription>
                      The package plan is part of the approved baseline. Use the
                      package tabs to update live work, then review material
                      changes and supplier risks in Control.
                    </AlertDescription>
                  </Alert>
                  <Card className="gap-4">
                    <CardHeader className="p-0">
                      <CardTitle id="control-package-heading">
                        Current delivery status
                      </CardTitle>
                      <CardDescription>
                        {deliveryPackage.health === 'ON_TRACK'
                          ? 'Delivery is on track against the approved plan.'
                          : deliveryPackage.health === 'AT_RISK'
                            ? 'This package needs attention. Review the affected work and supplier records.'
                            : 'This package is blocked. Review blocked work and record the recovery action.'}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 p-0">
                      {deliveryPackage.healthReason ? (
                        <p className="m-0 rounded-md border border-danger/30 bg-danger-subtle px-3 py-2 text-sm text-foreground">
                          {deliveryPackage.healthReason}
                        </p>
                      ) : null}
                      <div className="flex flex-wrap gap-2">
                        <MainButton
                          href={`/events/${eventId}/control/centre`}
                          icon={<Icon name="ArrowRight2" size={14} />}
                          isRightIconVisible
                          variant="primary"
                        >
                          Open Control Centre
                        </MainButton>
                        <MainButton
                          onClick={() => setActiveTab('delivery')}
                          variant="outline"
                        >
                          Review suppliers
                        </MainButton>
                        {deliveryPackage.health === 'BLOCKED' ? (
                          <MainButton
                            onClick={() => setActiveTab('outputs')}
                            variant="outline"
                          >
                            Review blocked work
                          </MainButton>
                        ) : null}
                      </div>
                    </CardContent>
                  </Card>
                </section>
              ) : (
                <>
                  {deliveryPackage.lifecycleStatus === 'DRAFT' &&
                  isCurrentPackageLead ? (
                    <Alert className="mb-5">
                      <Icon name="Briefcase" size={16} />
                      <AlertTitle>You own this package setup</AlertTitle>
                      <AlertDescription>
                        Complete the planning requirements below, coordinate the
                        assigned team, then submit the package to the Lead
                        Planner.
                      </AlertDescription>
                    </Alert>
                  ) : null}
                  {deliveryPackage.lifecycleStatus === 'DRAFT' &&
                  hasReviewFeedback ? (
                    <Alert className="mb-5 border-warning/30 bg-warning/8">
                      <Icon name="MessageNotif" size={16} />
                      <AlertTitle>
                        {isCurrentPackageLead
                          ? 'Changes requested by the Lead Planner'
                          : `Changes requested from ${packageLeadName}`}
                      </AlertTitle>
                      <AlertDescription>
                        <span className="block">
                          {deliveryPackage.reviewFeedback}
                        </span>
                        <span className="mt-2 block">
                          {isCurrentPackageLead
                            ? 'Update the package, then submit it for review again.'
                            : `${packageLeadName} has been asked to update the package and submit it again.`}
                        </span>
                      </AlertDescription>
                    </Alert>
                  ) : null}
                  {deliveryPackage.lifecycleStatus === 'DRAFT' &&
                  authorizationSnapshot?.role === 'LEAD_PLANNER' &&
                  !isCurrentPackageLead ? (
                    <InlineNotice
                      className="mb-5"
                      icon={
                        <Icon
                          name={
                            blockedOnCommercialAgreement ? 'Wallet' : 'Clock'
                          }
                          size={16}
                        />
                      }
                      title={
                        hasReviewFeedback
                          ? `Waiting for ${accountable ? memberName(teamMembers, accountable.teamMemberId) : 'a Package Lead'}`
                          : blockedOnCommercialAgreement
                            ? 'Action needed: agree the package budget'
                            : `Waiting for ${accountable ? memberName(teamMembers, accountable.teamMemberId) : 'a Package Lead'}`
                      }
                      tone={
                        hasReviewFeedback || blockedOnCommercialAgreement
                          ? 'warn'
                          : 'neutral'
                      }
                    >
                      <span className="text-sm text-foreground-muted">
                        {hasReviewFeedback
                          ? `${packageLeadName} is updating the requested changes. You will be notified when the package is submitted again.`
                          : blockedOnCommercialAgreement
                            ? `${packageLeadName} cannot submit this package until its spending limit is agreed, and only a Lead Planner or financial owner can set it. Agree the package budget below to unblock the submission.`
                            : 'The Package Lead is preparing this package. You will be notified when it is submitted for review.'}
                      </span>
                    </InlineNotice>
                  ) : null}
                  <section
                    aria-labelledby="package-readiness-heading"
                    className={cn('space-y-5')}
                  >
                    <div
                      className={cn(
                        'flex flex-wrap items-start justify-between gap-3',
                      )}
                    >
                      <div>
                        <h2
                          className={cn(
                            'text-lg font-semibold text-foreground',
                          )}
                          id="package-readiness-heading"
                        >
                          {awaitingPackageLeadSubmission
                            ? 'Package review'
                            : 'Prepare this package'}
                        </h2>
                        <p className={cn('mt-1 text-sm text-foreground-muted')}>
                          {coordinationComplete
                            ? 'Resolve the working plan gaps below and review material changes in Control.'
                            : awaitingPackageLeadSubmission
                              ? `${packageLeadName} must submit this package before you can review it.`
                              : deliveryPackage.lifecycleStatus === 'READY'
                                ? 'The Lead Planner has confirmed this package.'
                                : deliveryPackage.lifecycleStatus === 'PLANNED'
                                  ? 'Review the complete plan, then confirm it for the event baseline.'
                                  : 'Complete the next requirement, then submit this package to the Lead Planner.'}
                        </p>
                      </div>
                      <Badge
                        variant={
                          readyForDelivery && !awaitingPackageLeadSubmission
                            ? 'success'
                            : 'outline'
                        }
                      >
                        <NumericText>{packageReadinessLabel}</NumericText>
                      </Badge>
                    </div>
                    {!awaitingPackageLeadSubmission ? (
                      <div
                        className={cn(
                          'flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-5',
                        )}
                      >
                        <div className={cn('max-w-2xl')}>
                          <p
                            className={cn(
                              'm-0 text-xs font-semibold text-primary',
                            )}
                          >
                            {nextReadinessCheck
                              ? 'Recommended next step'
                              : awaitingPackageLeadSubmission
                                ? 'Awaiting Package Lead'
                                : 'Planning requirements complete'}
                          </p>
                          <p
                            className={cn(
                              'm-0 mt-1 text-sm font-semibold text-foreground',
                            )}
                          >
                            {nextReadinessAction?.actionLabel ??
                              nextReadinessAction?.label ??
                              (awaitingPackageLeadSubmission
                                ? 'Package setup is ready to submit'
                                : hasReviewFeedback
                                  ? 'Address the requested changes'
                                  : 'All planning requirements are complete')}
                          </p>
                          <p
                            className={cn(
                              'm-0 mt-1 text-xs text-foreground-muted',
                            )}
                          >
                            {nextReadinessAction?.detail ??
                              (coordinationComplete
                                ? 'The working package is complete. Review this post-baseline change in Control.'
                                : deliveryPackage.lifecycleStatus === 'READY'
                                  ? 'The Lead Planner has confirmed this package for the event baseline.'
                                  : deliveryPackage.lifecycleStatus ===
                                      'PLANNED'
                                    ? 'The Package Lead has submitted this plan for Lead Planner review.'
                                    : hasReviewFeedback
                                      ? 'Review the requested changes above, then submit the package again.'
                                      : awaitingPackageLeadSubmission
                                        ? `${packageLeadName} must submit this package before you can review and confirm it.`
                                        : 'Submit the package so the Lead Planner can review it.')}
                          </p>
                        </div>
                        {nextReadinessCheck ? (
                          <MainButton
                            icon={<Icon name="ArrowRight2" size={14} />}
                            isLeftIconVisible
                            onClick={() =>
                              openReadinessCheck(nextReadinessCheck.code)
                            }
                            variant="outline"
                          >
                            {nextReadinessCheck.code === 'COST_ESTIMATES'
                              ? supplierEstimateActionLabel
                              : (nextReadinessAction?.actionLabel ??
                                nextReadinessAction?.label)}
                          </MainButton>
                        ) : coordinationComplete ? (
                          <MainButton
                            href={`/events/${eventId}/control/centre`}
                            variant="outline"
                          >
                            Open Control Centre
                          </MainButton>
                        ) : !coordinationComplete &&
                          deliveryPackage.lifecycleStatus === 'DRAFT' &&
                          canSubmitPackageForReview ? (
                          <MainButton
                            icon={<Icon name="Send2" size={14} />}
                            isLeftIconVisible
                            isLoading={transition.isPending}
                            onClick={() =>
                              transition.mutate(
                                {
                                  packageId: deliveryPackage.id,
                                  status: 'PLANNED',
                                },
                                {
                                  onSuccess: () =>
                                    feedback.success(
                                      'Package submitted for review',
                                    ),
                                  onError: (error) =>
                                    feedback.error(
                                      error,
                                      'Unable to submit the package for review.',
                                    ),
                                },
                              )
                            }
                          >
                            Submit package for review
                          </MainButton>
                        ) : !coordinationComplete &&
                          deliveryPackage.lifecycleStatus === 'PLANNED' &&
                          canConfirmPackagePlan ? (
                          <div className="flex flex-wrap gap-2">
                            <MainButton
                              onClick={() => setReviewChangesOpen(true)}
                              variant="outline"
                            >
                              Return for changes
                            </MainButton>
                            <MainButton
                              icon={<Icon name="TickCircle" size={14} />}
                              isLeftIconVisible
                              isLoading={transition.isPending}
                              onClick={() =>
                                transition.mutate(
                                  {
                                    packageId: deliveryPackage.id,
                                    status: 'READY',
                                  },
                                  {
                                    onSuccess: () =>
                                      feedback.success(
                                        'Package confirmed for the event plan',
                                      ),
                                    onError: (error) =>
                                      feedback.error(
                                        error,
                                        'Unable to confirm the package plan.',
                                      ),
                                  },
                                )
                              }
                            >
                              Confirm package plan
                            </MainButton>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                    <Accordion
                      collapsible
                      type="single"
                      defaultValue={currentPlanningStep?.title}
                      className="rounded-lg border border-border bg-surface px-5"
                    >
                      {planningSteps.map((step, index) => {
                        const checks = orderedChecks.filter((check) =>
                          step.codes.includes(check.code),
                        )
                        const pending = checks.filter(
                          (check) => !check.complete,
                        )
                        return (
                          <AccordionItem key={step.title} value={step.title}>
                            <AccordionTrigger>
                              <span className="flex items-center gap-3">
                                <Icon
                                  name={
                                    pending.length ? 'TaskSquare' : 'TickCircle'
                                  }
                                  size={16}
                                />
                                {index + 1}. {step.title}
                              </span>
                              <span className="ml-auto text-xs text-foreground-muted">
                                {pending.length
                                  ? `${pending.length} to resolve`
                                  : 'Complete'}
                              </span>
                            </AccordionTrigger>
                            <AccordionContent>
                              <ul className="divide-y divide-border">
                                {checks.map((check) => {
                                  const actionCopy = readinessActionCopy(
                                    check,
                                    canManageCommercials,
                                  )
                                  return (
                                    <li
                                      key={check.code}
                                      className="flex flex-wrap items-center justify-between gap-3 py-4"
                                    >
                                      <div className="max-w-xl">
                                        <p className="font-medium">
                                          {actionCopy.label}
                                        </p>
                                        <p className="mt-1 text-xs text-foreground-muted">
                                          {check.complete
                                            ? 'Recorded in this package.'
                                            : actionCopy.detail}
                                        </p>
                                      </div>
                                      {check.complete ? (
                                        <span className="flex items-center gap-1 text-xs">
                                          <Icon name="TickCircle" size={14} />
                                          Complete
                                        </span>
                                      ) : (
                                        <MainButton
                                          variant="outline"
                                          size="sm"
                                          onClick={() =>
                                            openReadinessCheck(check.code)
                                          }
                                        >
                                          {check.code === 'COST_ESTIMATES'
                                            ? supplierEstimateActionLabel
                                            : (actionCopy.actionLabel ??
                                              actionCopy.label)}
                                        </MainButton>
                                      )}
                                    </li>
                                  )
                                })}
                              </ul>
                            </AccordionContent>
                          </AccordionItem>
                        )
                      })}
                    </Accordion>
                  </section>
                </>
              )}
            </TabsContent>

            <TabsContent value="budget">
              <section className="bg-surface p-5 rounded-xl border">
                <div className={cn('flex items-center justify-between gap-3')}>
                  <div>
                    <h3 className={cn('text-sm font-semibold text-foreground')}>
                      Package budget
                    </h3>
                    <p className={cn('mt-1 text-xs')}>
                      <NumericText>
                        {`${formatCurrency(allocated, currency)} planned · ${BUDGET_TREATMENT_LABELS[deliveryPackage.budgetTreatment]}`}
                      </NumericText>
                    </p>
                  </div>
                  {canManageCommercials ? (
                    <div className={cn('flex flex-wrap gap-2')}>
                      <MainButton
                        size="sm"
                        variant="outline"
                        icon={<Icon name="Add" size={12} />}
                        isLeftIconVisible
                        onClick={() => {
                          if (packageBudgetAllocation)
                            setBudgetToEdit(packageBudgetAllocation.id)
                          else setRecordKind('allocation')
                        }}
                      >
                        {packageBudgetAllocation
                          ? 'Edit package budget'
                          : 'Set package budget'}
                      </MainButton>
                    </div>
                  ) : null}
                </div>
                {!canManageCommercials ? (
                  <p
                    className={cn(
                      'mt-3 rounded-md border border-border bg-surface-subtle/40 px-3 py-2 text-xs',
                    )}
                  >
                    You can review this package budget. Allocation and cost
                    changes require Lead Planner or organization commercial
                    authority.
                  </p>
                ) : null}
                {hasBudgetShortfall ? (
                  <Alert className="mt-4 border-danger/30 bg-danger-subtle">
                    <Icon name="Danger" size={16} />
                    <AlertTitle>Package budget is short</AlertTitle>
                    <AlertDescription>
                      <span className="block">
                        Supplier estimates exceed this package’s allocation by{' '}
                        <NumericText>
                          {formatCurrency(budgetShortfallAmount, currency)}
                        </NumericText>
                        .
                      </span>
                      <span className="mt-2 block">
                        {canManageCommercials
                          ? 'Increase the allocation or revise the supplier requirements before continuing procurement.'
                          : 'Ask the Lead Planner or commercial owner to increase the allocation or revise the supplier requirements.'}
                      </span>
                      {canManageCommercials ? (
                        <MainButton
                          className="mt-3"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (packageBudgetAllocation)
                              setBudgetToEdit(packageBudgetAllocation.id)
                            else setRecordKind('allocation')
                          }}
                        >
                          Increase allocation
                        </MainButton>
                      ) : null}
                    </AlertDescription>
                  </Alert>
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
                          {formatCurrency(packageAllocationAmount, currency)}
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
                          {missingEstimateCount
                            ? `${formatCurrency(serviceEstimateTotal, currency)} known · ${missingEstimateCount} estimates missing`
                            : formatCurrency(serviceEstimateTotal, currency)}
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
                          {missingEstimateCount
                            ? 'Awaiting complete estimates'
                            : formatCurrency(packageBudgetHeadroom, currency)}
                        </NumericText>
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            </TabsContent>

            <TabsContent value="delivery">
              <div className={cn('space-y-5 bg-surface p-5 rounded-xl border')}>
                <section className="mt-10">
                  <div
                    className={cn('flex items-center justify-between gap-3')}
                  >
                    <div>
                      <h3
                        className={cn('text-sm font-semibold text-foreground')}
                      >
                        Provider services
                      </h3>
                      <p className={cn('mt-1 text-xs')}>
                        Define each external requirement, estimate its cost,
                        compare suppliers and record the selected agreement.
                      </p>
                    </div>
                    {canManageDelivery ? (
                      <MainButton
                        size="sm"
                        variant="primary"
                        icon={<Icon name="Add" size={12} />}
                        isLeftIconVisible
                        onClick={() => setRecordKind('engagement')}
                      >
                        Add required service
                      </MainButton>
                    ) : null}
                  </div>
                  <div className={cn('mt-4 space-y-3')}>
                    {deliveryPackage.serviceEngagements.map((item) => (
                      <Card className={cn('p-5')} key={item.id}>
                        <div
                          className={cn(
                            'grid gap-5 lg:grid-cols-[minmax(18rem,1fr)_minmax(9rem,0.35fr)_minmax(12rem,0.45fr)_auto] lg:items-center',
                          )}
                        >
                          <div className={cn('flex min-w-0 items-start gap-3')}>
                            <Icon
                              className={cn('mt-0.5 text-foreground-muted')}
                              name="Briefcase"
                              size={18}
                            />
                            <div className={cn('min-w-0')}>
                              <p
                                className={cn(
                                  'text-sm font-semibold text-foreground',
                                )}
                              >
                                {item.name}
                              </p>
                              <p
                                className={cn(
                                  'mt-1 text-xs max-w-sm text-foreground-muted font-light',
                                )}
                              >
                                {item.brief}
                              </p>
                            </div>
                          </div>
                          <div>
                            <p className={cn('text-xs text-foreground-muted')}>
                              Estimated cost
                            </p>
                            <p
                              className={cn(
                                'mt-1 text-sm font-medium text-foreground',
                              )}
                            >
                              <NumericText>
                                {item.estimatedAmount === null
                                  ? 'Not estimated'
                                  : formatCurrency(
                                      item.estimatedAmount,
                                      currency,
                                    )}
                              </NumericText>
                            </p>
                          </div>
                          <div>
                            <p className={cn('text-xs text-foreground-muted')}>
                              Coordinator
                            </p>
                            <p
                              className={cn(
                                'mt-1 truncate text-sm font-medium text-foreground',
                              )}
                            >
                              {item.coordinatorPackageMemberId
                                ? (packageMemberNameById.get(
                                    item.coordinatorPackageMemberId,
                                  ) ?? 'Former package member')
                                : 'Not assigned'}
                            </p>
                          </div>
                          <div className={cn('flex items-center gap-2')}>
                            <MainButton
                              href={`/events/${eventId}/coordination/services/${item.id}`}
                              icon={<Icon name="ArrowRight2" size={14} />}
                              isRightIconVisible
                              size="sm"
                              variant="outline"
                            >
                              Open supplier plan
                            </MainButton>
                            {item.lifecycleStatus !== 'CLOSED' &&
                            item.lifecycleStatus !== 'CANCELLED' &&
                            (canManageDelivery || canCancelProviderService) ? (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <MainButton
                                    aria-label={`Actions for ${item.name}`}
                                    icon={
                                      <Icon name="MoreHorizontal" size={16} />
                                    }
                                    isIconOnly
                                    size="icon"
                                    title={`Actions for ${item.name}`}
                                    variant="ghost"
                                  />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  {canManageDelivery ? (
                                    <DropdownMenuItem
                                      onSelect={() => setServiceToEdit(item.id)}
                                    >
                                      <Icon name="Edit" size={14} />
                                      Edit service
                                    </DropdownMenuItem>
                                  ) : null}
                                  {canManageDelivery &&
                                  canCancelProviderService ? (
                                    <DropdownMenuSeparator />
                                  ) : null}
                                  {canCancelProviderService ? (
                                    <DropdownMenuItem
                                      variant="destructive"
                                      onSelect={() =>
                                        setServiceToCancel(item.id)
                                      }
                                    >
                                      <Icon name="Trash" size={14} />
                                      Cancel service
                                    </DropdownMenuItem>
                                  ) : null}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            ) : null}
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                </section>
              </div>
            </TabsContent>

            <TabsContent value="outputs">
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
                        size="sm"
                        variant="primary"
                        icon={<Icon name="Add" size={12} />}
                        isLeftIconVisible
                        onClick={() => setRecordKind('task')}
                      >
                        Add task
                      </MainButton>
                    ) : null}
                  </div>
                  <div className={cn('mt-3 space-y-2')}>
                    {deliveryPackage.tasks.map((task) => (
                      <Card className={cn('gap-0 px-4 py-3')} key={task.id}>
                        <div className={cn('flex items-start gap-3')}>
                          <p
                            className={cn(
                              'min-w-0 flex-1 text-sm font-medium leading-5 text-foreground',
                            )}
                          >
                            {task.title}
                          </p>
                          <div
                            className={cn('flex shrink-0 items-center gap-2')}
                          >
                            {canManagePackage ? (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <MainButton
                                    aria-label={`Actions for ${task.title}`}
                                    size="icon"
                                    title={`Actions for ${task.title}`}
                                    variant="ghost"
                                    className="size-7"
                                  >
                                    <Icon name="MoreHorizontal" size={14} />
                                  </MainButton>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                  className="p-0"
                                  align="end"
                                >
                                  <DropdownMenuItem
                                    className="text-xs"
                                    onSelect={() => setTaskToEdit(task.id)}
                                  >
                                    <Icon name="Edit" className="size-3" />
                                    Edit task
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            ) : null}
                          </div>
                        </div>
                        <div className={cn('mt-2')}>
                          {canManagePackage ||
                          task.assignedTo === session?.user.id ||
                          task.assignedPackageMemberId ===
                            currentPackageMemberId ? (
                            <Select
                              disabled={updateTask.isPending}
                              value={task.status}
                              onValueChange={(status) => {
                                if (status === 'BLOCKED') {
                                  setTaskToBlock(task)
                                  setBlockedReason(task.blockedReason ?? '')
                                  return
                                }
                                updateTaskStatus(task, status)
                              }}
                            >
                              <SelectTrigger
                                className={cn('h-8! w-40 px-2 text-xs')}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="OPEN">Open</SelectItem>
                                <SelectItem value="IN_PROGRESS">
                                  In progress
                                </SelectItem>
                                <SelectItem value="BLOCKED">Blocked</SelectItem>
                                <SelectItem value="DONE">Complete</SelectItem>
                              </SelectContent>
                            </Select>
                          ) : (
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
                          )}
                        </div>
                        <div
                          className={cn(
                            'mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-foreground-muted',
                          )}
                        >
                          <span
                            className={cn('inline-flex items-center gap-1.5')}
                          >
                            <Icon name="Profile" size={13} />
                            <span>
                              {memberName(teamMembers, task.assignedTo)}
                            </span>
                          </span>
                          <span
                            className={cn('inline-flex items-center gap-1.5')}
                          >
                            <Icon name="Calendar" size={13} />
                            <span>
                              {formatTaskDueDate(task.dueDate) ?? 'No due date'}
                            </span>
                          </span>
                        </div>
                        {task.status === 'BLOCKED' && task.blockedReason ? (
                          <p className={cn('mt-2 text-xs text-danger')}>
                            Blocked: {task.blockedReason}
                          </p>
                        ) : null}
                      </Card>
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
                  canAcceptOutputs={coordinationComplete && canAcceptOutputs}
                  canManageDelivery={canManageDelivery}
                  currentPackageMemberId={
                    coordinationComplete ? currentPackageMemberId : null
                  }
                  deliverables={deliveryPackage.deliverables}
                  engagementNameById={engagementNameById}
                  heading="Expected deliverables"
                  ownerNameById={packageMemberNameById}
                  ownerOptions={taskAssigneeOptions}
                  pending={deliverablePending}
                  headerAction={
                    canManageDelivery ? (
                      <MainButton
                        size="sm"
                        variant="primary"
                        icon={<Icon name="Add" size={12} />}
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
                  onEdit={(deliverable) => setDeliverableToEdit(deliverable.id)}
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
                  Guided package sign-off. The flow itself stays mounted (so its
                  terminal success modal survives the accept, which flips
                  readiness off); its `ready` prop decides whether the trigger
                  shows — only when the backend marks the package ready and it is
                  not already terminal.
                */}
                {coordinationComplete && canAcceptOutputs ? (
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
            <TabsContent value="dependencies">
              <div className={cn('space-y-5')}>
                <InlineNotice
                  icon={<Icon name="Diagram" size={16} />}
                  title="Configure dependencies for this package"
                  tone="neutral"
                >
                  Use this tab to define package handoffs and service order. The
                  dependency and timeline view is reference-only.
                </InlineNotice>

                <Card>
                  <CardHeader>
                    <CardTitle>Package dependencies</CardTitle>
                    <CardDescription>
                      Link this package to the package that must be ready first.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className={cn('space-y-5')}>
                    {packageDependencies.length ? (
                      <div className={cn('space-y-2')}>
                        {packageDependencies.map((dependency) => {
                          const outgoing =
                            dependency.predecessorPackageId ===
                            deliveryPackage.id
                          const otherPackage = planningPackages.find(
                            (item) =>
                              item.id ===
                              (outgoing
                                ? dependency.successorPackageId
                                : dependency.predecessorPackageId),
                          )
                          return (
                            <div
                              className={cn(
                                'flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3',
                              )}
                              key={dependency.id}
                            >
                              <div className={cn('min-w-0')}>
                                <div
                                  className={cn(
                                    'flex min-w-0 items-center gap-2 text-sm font-medium',
                                  )}
                                >
                                  <span className={cn('truncate')}>
                                    {outgoing
                                      ? deliveryPackage.name
                                      : (otherPackage?.name ??
                                        'Unknown package')}
                                  </span>
                                  <Icon
                                    aria-hidden="true"
                                    className={cn(
                                      'shrink-0 text-foreground-muted',
                                    )}
                                    name="ArrowRight"
                                    size={16}
                                  />
                                  <span className={cn('truncate')}>
                                    {outgoing
                                      ? (otherPackage?.name ??
                                        'Unknown package')
                                      : deliveryPackage.name}
                                  </span>
                                </div>
                                <p
                                  className={cn(
                                    'mt-1 text-xs text-foreground-muted',
                                  )}
                                >
                                  {outgoing
                                    ? 'This package enables the package shown on the right.'
                                    : 'This package waits for the package shown on the left.'}
                                </p>
                                <p
                                  className={cn(
                                    'mt-1 text-xs text-foreground-muted',
                                  )}
                                >
                                  {dependency.reason ||
                                    'No handoff description recorded.'}
                                </p>
                              </div>
                              <div className={cn('flex items-center gap-2')}>
                                <Badge
                                  variant={
                                    dependency.status === 'SATISFIED'
                                      ? 'success'
                                      : 'outline'
                                  }
                                >
                                  {dependency.status === 'SATISFIED'
                                    ? 'fulfilled'
                                    : dependency.status.toLowerCase()}
                                </Badge>
                                {dependency.status === 'ACTIVE' &&
                                canManageDependencies ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={
                                      setPackageDependencyStatus.isPending
                                    }
                                    onClick={() =>
                                      setPackageDependencyStatus.mutate({
                                        dependencyId: dependency.id,
                                        status: 'SATISFIED',
                                      })
                                    }
                                  >
                                    Mark fulfilled
                                  </Button>
                                ) : null}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <p className={cn('text-sm text-foreground-muted')}>
                        No package dependency is configured. This package can
                        still be on track without a dependency.
                      </p>
                    )}
                    <p className={cn('text-xs text-foreground-muted')}>
                      Fulfilled means the prerequisite handoff is complete. It
                      does not set or determine this package’s health or
                      readiness.
                    </p>
                    {canManageDependencies ? (
                      <div className={cn('border-t border-border pt-4')}>
                        <div className={cn('mb-3')}>
                          <p className={cn('text-sm font-medium')}>
                            Add package dependency
                          </p>
                          <p
                            className={cn('mt-1 text-xs text-foreground-muted')}
                          >
                            Choose the prerequisite package. This package is the
                            dependent item.
                          </p>
                        </div>
                        <div className={cn('grid gap-3 md:grid-cols-2')}>
                          <div className={cn('space-y-1.5')}>
                            <Label htmlFor="package-dependency-predecessor">
                              Ready first
                            </Label>
                            <Select
                              value={dependencyPredecessorId}
                              onValueChange={setDependencyPredecessorId}
                            >
                              <SelectTrigger id="package-dependency-predecessor">
                                <SelectValue placeholder="Choose a package" />
                              </SelectTrigger>
                              <SelectContent>
                                {planningPackages
                                  .filter(
                                    (item) => item.id !== deliveryPackage.id,
                                  )
                                  .map((item) => (
                                    <SelectItem key={item.id} value={item.id}>
                                      {item.name}
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className={cn('space-y-1.5')}>
                            <Label htmlFor="package-dependency-successor">
                              Waiting on it
                            </Label>
                            <Select disabled value={deliveryPackage.id}>
                              <SelectTrigger id="package-dependency-successor">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value={deliveryPackage.id}>
                                  {deliveryPackage.name}
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className={cn('space-y-1.5 md:col-span-2')}>
                            <Label htmlFor="package-dependency-reason">
                              Handoff note{' '}
                              <span className={cn('text-foreground-muted')}>
                                (optional)
                              </span>
                            </Label>
                            <Textarea
                              className={cn('min-h-20')}
                              id="package-dependency-reason"
                              placeholder="What must be handed over or confirmed?"
                              value={dependencyReason}
                              onChange={(event) =>
                                setDependencyReason(event.target.value)
                              }
                            />
                          </div>
                          <Button
                            className={cn('md:col-span-2')}
                            disabled={
                              !dependencyPredecessorId ||
                              createPackageDependency.isPending
                            }
                            onClick={() =>
                              createPackageDependency.mutate(
                                {
                                  predecessorPackageId: dependencyPredecessorId,
                                  successorPackageId: deliveryPackage.id,
                                  dependencyType: 'FS',
                                  blocking: true,
                                  criticality: 'HIGH',
                                  reason: dependencyReason || undefined,
                                },
                                {
                                  onSuccess: () => {
                                    setDependencyPredecessorId('')
                                    setDependencyReason('')
                                  },
                                },
                              )
                            }
                          >
                            <Icon aria-hidden="true" name="Plus" size={16} />
                            Add dependency
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Service dependencies</CardTitle>
                    <CardDescription>
                      Link services in the order they must be ready. Vendors do
                      not configure dependencies here.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className={cn('space-y-5')}>
                    {packageServiceDependencies.length ? (
                      <div className={cn('space-y-2')}>
                        {packageServiceDependencies.map((dependency) => {
                          const predecessor = packageServices.find(
                            (service) =>
                              service.id === dependency.predecessorServiceId,
                          )
                          const successor = packageServices.find(
                            (service) =>
                              service.id === dependency.successorServiceId,
                          )
                          return (
                            <div
                              className={cn(
                                'flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3',
                              )}
                              key={dependency.id}
                            >
                              <div className={cn('min-w-0')}>
                                <div
                                  className={cn(
                                    'flex min-w-0 items-center gap-2 text-sm font-medium',
                                  )}
                                >
                                  <span className={cn('truncate')}>
                                    {predecessor?.name ?? 'Unknown service'}
                                  </span>
                                  <Icon
                                    aria-hidden="true"
                                    className={cn(
                                      'shrink-0 text-foreground-muted',
                                    )}
                                    name="ArrowRight"
                                    size={16}
                                  />
                                  <span className={cn('truncate')}>
                                    {successor?.name ?? 'Unknown service'}
                                  </span>
                                </div>
                                <p
                                  className={cn(
                                    'mt-1 text-xs text-foreground-muted',
                                  )}
                                >
                                  {dependency.reason ||
                                    'No handoff description recorded.'}
                                </p>
                              </div>
                              <div className={cn('flex items-center gap-2')}>
                                <Badge
                                  variant={
                                    dependency.status === 'SATISFIED'
                                      ? 'success'
                                      : 'outline'
                                  }
                                >
                                  {dependency.status === 'SATISFIED'
                                    ? 'fulfilled'
                                    : dependency.status.toLowerCase()}
                                </Badge>
                                {dependency.status === 'ACTIVE' &&
                                canManageDependencies ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={
                                      setServiceDependencyStatus.isPending
                                    }
                                    onClick={() =>
                                      setServiceDependencyStatus.mutate({
                                        dependencyId: dependency.id,
                                        status: 'SATISFIED',
                                      })
                                    }
                                  >
                                    Mark fulfilled
                                  </Button>
                                ) : null}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <p className={cn('text-sm text-foreground-muted')}>
                        No service dependency is configured. Services can still
                        progress independently.
                      </p>
                    )}
                    {canManageDependencies && packageServices.length > 1 ? (
                      <div className={cn('border-t border-border pt-4')}>
                        <div className={cn('mb-3')}>
                          <p className={cn('text-sm font-medium')}>
                            Add service dependency
                          </p>
                          <p
                            className={cn('mt-1 text-xs text-foreground-muted')}
                          >
                            Choose the service that must be ready first and the
                            service waiting on it.
                          </p>
                        </div>
                        <div className={cn('grid gap-3 md:grid-cols-2')}>
                          <div className={cn('space-y-1.5')}>
                            <Label htmlFor="service-dependency-predecessor">
                              Ready first
                            </Label>
                            <Select
                              value={servicePredecessorId}
                              onValueChange={setServicePredecessorId}
                            >
                              <SelectTrigger id="service-dependency-predecessor">
                                <SelectValue placeholder="Choose a service" />
                              </SelectTrigger>
                              <SelectContent>
                                {packageServices
                                  .filter(
                                    (service) =>
                                      service.id !== serviceSuccessorId,
                                  )
                                  .map((service) => (
                                    <SelectItem
                                      key={service.id}
                                      value={service.id}
                                    >
                                      {service.name}
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className={cn('space-y-1.5')}>
                            <Label htmlFor="service-dependency-successor">
                              Waiting on it
                            </Label>
                            <Select
                              value={serviceSuccessorId}
                              onValueChange={setServiceSuccessorId}
                            >
                              <SelectTrigger id="service-dependency-successor">
                                <SelectValue placeholder="Choose a service" />
                              </SelectTrigger>
                              <SelectContent>
                                {packageServices
                                  .filter(
                                    (service) =>
                                      service.id !== servicePredecessorId,
                                  )
                                  .map((service) => (
                                    <SelectItem
                                      key={service.id}
                                      value={service.id}
                                    >
                                      {service.name}
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className={cn('space-y-1.5 md:col-span-2')}>
                            <Label htmlFor="service-dependency-reason">
                              Handoff note{' '}
                              <span className={cn('text-foreground-muted')}>
                                (optional)
                              </span>
                            </Label>
                            <Textarea
                              className={cn('min-h-20')}
                              id="service-dependency-reason"
                              placeholder="What must be handed over or confirmed?"
                              value={serviceDependencyReason}
                              onChange={(event) =>
                                setServiceDependencyReason(event.target.value)
                              }
                            />
                          </div>
                          <Button
                            className={cn('md:col-span-2')}
                            disabled={
                              !servicePredecessorId ||
                              !serviceSuccessorId ||
                              createServiceDependency.isPending
                            }
                            onClick={() =>
                              createServiceDependency.mutate(
                                {
                                  predecessorServiceId: servicePredecessorId,
                                  successorServiceId: serviceSuccessorId,
                                  successorPackageId: deliveryPackage.id,
                                  reason: serviceDependencyReason || undefined,
                                },
                                {
                                  onSuccess: () => {
                                    setServicePredecessorId('')
                                    setServiceSuccessorId('')
                                    setServiceDependencyReason('')
                                  },
                                },
                              )
                            }
                          >
                            <Icon aria-hidden="true" name="Plus" size={16} />
                            Add dependency
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </AppDialog>

      <AppDialog
        description="Set how this package will be delivered and funded. Package status is managed separately."
        footer={
          <div className={cn('flex justify-end gap-2')}>
            <MainButton
              variant="ghost"
              onClick={() => {
                setSetupDeliveryStrategy(deliveryPackage.deliveryStrategy)
                setSetupBudgetTreatment(deliveryPackage.budgetTreatment)
                setDetailsOpen(false)
              }}
            >
              Cancel
            </MainButton>
            {(canManagePackage || canManageCommercials) ? (
              <MainButton
                isDisabled={!hasUnsavedSetup || updateSetup.isPending}
                isLoading={updateSetup.isPending}
                onClick={() =>
                  updateSetup.mutate(
                    {
                      packageId: deliveryPackage.id,
                      deliveryStrategy: setupDeliveryStrategy,
                      budgetTreatment: setupBudgetTreatment,
                    },
                    {
                      onSuccess: () => {
                        setDetailsOpen(false)
                        feedback.success('Delivery setup saved')
                      },
                      onError: (error) =>
                        feedback.error(
                          error,
                          'Unable to save delivery setup.',
                        ),
                    },
                  )
                }
              >
                Save changes
              </MainButton>
            ) : null}
          </div>
        }
        open={detailsOpen}
        title="Delivery setup"
        onOpenChange={(next) => {
          setDetailsOpen(next)
          if (!next) {
            setSetupDeliveryStrategy(deliveryPackage.deliveryStrategy)
            setSetupBudgetTreatment(deliveryPackage.budgetTreatment)
          }
        }}
      >
        <FieldGroup>
          <Field>
            <FieldLabel>Delivery approach</FieldLabel>
            <Select
              disabled={!canManagePackage || updateSetup.isPending}
              value={setupDeliveryStrategy}
              onValueChange={(deliveryStrategy) =>
                setSetupDeliveryStrategy(deliveryStrategy as DeliveryStrategy)
              }
            >
              <SelectTrigger className={cn('w-full')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(DELIVERY_STRATEGY_LABELS).map(
                  ([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel>Funding source</FieldLabel>
            <Select
              disabled={!canManageCommercials || updateSetup.isPending}
              value={setupBudgetTreatment}
              onValueChange={(budgetTreatment) =>
                setSetupBudgetTreatment(
                  budgetTreatment as PackageBudgetTreatment,
                )
              }
            >
              <SelectTrigger className={cn('w-full')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(BUDGET_TREATMENT_LABELS).map(
                  ([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </Field>
        </FieldGroup>
      </AppDialog>

      <AppDialog
        className={cn('sm:max-w-md')}
        description="Record the current delivery condition. This does not change the package plan or stage."
        footer={
          <div className={cn('flex justify-end gap-2')}>
            <MainButton variant="ghost" onClick={() => setRiskOpen(false)}>
              Cancel
            </MainButton>
            <MainButton
              isDisabled={
                setHealth.isPending ||
                (riskDraft !== 'ON_TRACK' && !riskReason.trim())
              }
              isLoading={setHealth.isPending}
              onClick={() =>
                setHealth.mutate(
                  {
                    packageId: deliveryPackage.id,
                    health: riskDraft,
                    reason:
                      riskDraft === 'ON_TRACK' ? null : riskReason.trim(),
                  },
                  {
                    onSuccess: () => {
                      setRiskOpen(false)
                      feedback.success('Delivery risk updated')
                    },
                    onError: (error) =>
                      feedback.error(
                        error,
                        'Unable to update delivery risk.',
                      ),
                  },
                )
              }
            >
              Save risk update
            </MainButton>
          </div>
        }
        open={riskOpen}
        title="Update delivery risk"
        onOpenChange={setRiskOpen}
      >
        <FieldGroup>
          {hasBlockedTask ? (
            <Alert>
              <Icon name="Warning2" size={16} />
              <AlertTitle>Blocked work still needs resolution</AlertTitle>
              <AlertDescription>
                This package remains blocked while a task is blocked. Update the
                task status in Work &amp; outputs after the issue is resolved.
              </AlertDescription>
            </Alert>
          ) : null}
          <Field>
            <FieldLabel>Delivery risk</FieldLabel>
            <Select
              value={riskDraft}
              onValueChange={(health) => setRiskDraft(health as PackageHealth)}
            >
              <SelectTrigger className={cn('w-full')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ON_TRACK">On track</SelectItem>
                <SelectItem value="AT_RISK">Needs attention</SelectItem>
                <SelectItem value="BLOCKED">Blocked</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          {riskDraft !== 'ON_TRACK' ? (
            <Field>
              <FieldLabel htmlFor="package-risk-reason">
                {riskDraft === 'BLOCKED'
                  ? 'Why is this package blocked?'
                  : 'Why does this package need attention?'}
              </FieldLabel>
              <Textarea
                id="package-risk-reason"
                maxLength={1000}
                placeholder="Describe the issue, its impact, and the next recovery step."
                value={riskReason}
                onChange={(event) => setRiskReason(event.target.value)}
              />
              <p className="text-xs text-foreground-muted">
                This explanation is visible to the delivery team and in Control.
              </p>
            </Field>
          ) : null}
        </FieldGroup>
      </AppDialog>

      <AppDialog
        className="sm:max-w-md"
        description={
          readinessAction === 'OWNER'
            ? 'Choose the planner accountable for this package. The previous owner stays on the delivery team and keeps their assigned tasks, services, and outputs.'
            : readinessAction === 'DELIVERY_APPROACH'
              ? 'Choose how this package will be delivered.'
              : 'Choose how this package will be funded.'
        }
        footer={
          <div className={cn('flex justify-end gap-2')}>
            <MainButton
              variant="ghost"
              onClick={() => setReadinessAction(null)}
            >
              Cancel
            </MainButton>
            {readinessAction === 'OWNER' && canManagePackageTeam ? (
              <MainButton
                isDisabled={!readinessOwnerId || addTeamMember.isPending}
                isLoading={addTeamMember.isPending}
                onClick={() =>
                  addTeamMember.mutate(
                    {
                      packageId: deliveryPackage.id,
                      teamMemberId: readinessOwnerId,
                      role: 'ACCOUNTABLE',
                      responsibility: 'Accountable for the package outcome',
                    },
                    {
                      onSuccess: () => {
                        setReadinessAction(null)
                        feedback.success('Package Lead assigned')
                      },
                      onError: (error) =>
                        feedback.error(error, 'Unable to assign the owner.'),
                    },
                  )
                }
              >
                {addTeamMember.isPending ? 'Saving…' : 'Save owner'}
              </MainButton>
            ) : null}
            {(readinessAction === 'DELIVERY_APPROACH' ||
              readinessAction === 'BUDGET_TREATMENT') &&
            canManagePackage ? (
              <MainButton
                isDisabled={updateSetup.isPending}
                isLoading={updateSetup.isPending}
                onClick={() =>
                  updateSetup.mutate(
                    {
                      packageId: deliveryPackage.id,
                      deliveryStrategy: readinessDeliveryStrategy,
                      budgetTreatment: readinessBudgetTreatment,
                    },
                    {
                      onSuccess: () => {
                        setReadinessAction(null)
                        feedback.success(
                          readinessAction === 'DELIVERY_APPROACH'
                            ? 'Delivery approach updated'
                            : 'Budget treatment updated',
                        )
                      },
                      onError: (error) =>
                        feedback.error(
                          error,
                          'Unable to update the package setup.',
                        ),
                    },
                  )
                }
              >
                {updateSetup.isPending ? 'Saving…' : 'Save'}
              </MainButton>
            ) : null}
          </div>
        }
        open={
          readinessAction === 'OWNER' ||
          readinessAction === 'DELIVERY_APPROACH' ||
          readinessAction === 'BUDGET_TREATMENT'
        }
        title={
          readinessAction === 'OWNER'
            ? 'Assign Package Lead'
            : readinessAction === 'DELIVERY_APPROACH'
              ? 'Confirm delivery approach'
              : 'Confirm budget treatment'
        }
        onOpenChange={(next) => {
          if (!next) setReadinessAction(null)
        }}
      >
        {readinessAction === 'OWNER' ? (
          <Field>
            <FieldLabel>Package Lead</FieldLabel>
            <Select
              disabled={!canManagePackageTeam || addTeamMember.isPending}
              value={readinessOwnerId}
              onValueChange={setReadinessOwnerId}
            >
              <SelectTrigger className={cn('w-full')}>
                <SelectValue placeholder="Choose from the event team" />
              </SelectTrigger>
              <SelectContent>
                {teamMembers.map((member) => (
                  <SelectItem key={member.id} value={member.id}>
                    {member.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : readinessAction === 'DELIVERY_APPROACH' ? (
          <Field>
            <FieldLabel>Delivery approach</FieldLabel>
            <Select
              disabled={!canManagePackage || updateSetup.isPending}
              value={readinessDeliveryStrategy}
              onValueChange={(value) =>
                setReadinessDeliveryStrategy(value as DeliveryStrategy)
              }
            >
              <SelectTrigger className={cn('w-full')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(DELIVERY_STRATEGY_LABELS).map(
                  ([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </Field>
        ) : (
          <Field>
            <FieldLabel>Budget treatment</FieldLabel>
            <Select
              disabled={!canManagePackage || updateSetup.isPending}
              value={readinessBudgetTreatment}
              onValueChange={(value) =>
                setReadinessBudgetTreatment(value as PackageBudgetTreatment)
              }
            >
              <SelectTrigger className={cn('w-full')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(BUDGET_TREATMENT_LABELS).map(
                  ([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </Field>
        )}
      </AppDialog>

      <AppDialog
        className="sm:max-w-lg"
        description="Choose who will prepare each accepted output."
        footer={
          <div className={cn('flex justify-end')}>
            <MainButton onClick={() => setReadinessAction(null)}>
              Done
            </MainButton>
          </div>
        }
        open={readinessAction === 'OUTPUT_OWNER'}
        title="Assign output preparation"
        onOpenChange={(next) => {
          if (!next) setReadinessAction(null)
        }}
      >
        {deliveryPackage.deliverables.length ? (
          <FieldGroup>
            {deliveryPackage.deliverables.map((deliverable) => {
              const terminal =
                deliverable.status === 'ACCEPTED' ||
                deliverable.status === 'WAIVED'
              return (
                <Field key={deliverable.id}>
                  <FieldLabel>{deliverable.name}</FieldLabel>
                  <Select
                    disabled={
                      !canManageDelivery ||
                      terminal ||
                      assignDeliverableOwner.isPending
                    }
                    value={deliverable.ownerPackageMemberId ?? undefined}
                    onValueChange={(ownerPackageMemberId) =>
                      assignDeliverableOwner.mutate(
                        {
                          packageId: deliveryPackage.id,
                          deliverableId: deliverable.id,
                          ownerPackageMemberId,
                        },
                        {
                          onSuccess: () =>
                            feedback.success('Output owner updated'),
                          onError: (error) =>
                            feedback.error(
                              error,
                              'Unable to assign the output owner.',
                            ),
                        },
                      )
                    }
                  >
                    <SelectTrigger className={cn('w-full')}>
                      <SelectValue placeholder="Select a package member" />
                    </SelectTrigger>
                    <SelectContent>
                      {taskAssigneeOptions.map((option) => (
                        <SelectItem
                          key={option.packageMemberId}
                          value={option.packageMemberId}
                        >
                          {option.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )
            })}
          </FieldGroup>
        ) : (
          <div className={cn('space-y-4')}>
            <p className={cn('text-sm text-foreground-muted')}>
              Define an accepted output before assigning its preparation.
            </p>
            {canManageDelivery ? (
              <MainButton
                onClick={() => {
                  setReadinessAction(null)
                  setRecordKind('deliverable')
                }}
              >
                Add deliverable
              </MainButton>
            ) : null}
          </div>
        )}
      </AppDialog>

      <AppDialog
        className="sm:max-w-lg"
        description="Choose the package lead responsible for each provider service."
        footer={
          <div className={cn('flex justify-end')}>
            <MainButton onClick={() => setReadinessAction(null)}>
              Done
            </MainButton>
          </div>
        }
        open={readinessAction === 'PROVIDER_COORDINATION'}
        title="Assign provider coordination"
        onOpenChange={(next) => {
          if (!next) setReadinessAction(null)
        }}
      >
        {deliveryPackage.serviceEngagements.length ? (
          <FieldGroup>
            {deliveryPackage.serviceEngagements.map((engagement) => (
              <Field key={engagement.id}>
                <FieldLabel>{engagement.name}</FieldLabel>
                <Select
                  disabled={
                    !canManageDelivery ||
                    engagement.lifecycleStatus === 'CLOSED' ||
                    engagement.lifecycleStatus === 'CANCELLED' ||
                    assignEngagementCoordinator.isPending
                  }
                  value={engagement.coordinatorPackageMemberId ?? undefined}
                  onValueChange={(coordinatorPackageMemberId) =>
                    assignEngagementCoordinator.mutate(
                      {
                        packageId: deliveryPackage.id,
                        engagementId: engagement.id,
                        coordinatorPackageMemberId,
                      },
                      {
                        onSuccess: () =>
                          feedback.success('Service coordinator updated'),
                        onError: (error) =>
                          feedback.error(
                            error,
                            'Unable to assign the service coordinator.',
                          ),
                      },
                    )
                  }
                >
                  <SelectTrigger className={cn('w-full')}>
                    <SelectValue placeholder="Select a coordinator" />
                  </SelectTrigger>
                  <SelectContent>
                    {serviceCoordinatorOptions.map((option) => (
                      <SelectItem
                        key={option.packageMemberId}
                        value={option.packageMemberId}
                      >
                        {option.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ))}
          </FieldGroup>
        ) : (
          <div className={cn('space-y-4')}>
            <p className={cn('text-sm text-foreground-muted')}>
              Add a provider service before assigning its coordinator.
            </p>
            {canManageDelivery ? (
              <MainButton
                onClick={() => {
                  setReadinessAction(null)
                  setRecordKind('engagement')
                }}
              >
                Add required service
              </MainButton>
            ) : null}
          </div>
        )}
      </AppDialog>

      <AppDialog
        description="Set the package delivery window."
        footer={
          <div className={cn('flex justify-end gap-2')}>
            <MainButton
              variant="ghost"
              onClick={() => {
                setTargetStartDate(deliveryPackage.targetStartDate ?? '')
                setTargetEndDate(deliveryPackage.targetEndDate ?? '')
                setScheduleWindow(deliveryPackage.scheduleWindow)
                setTargetDatesOpen(false)
              }}
            >
              {canManagePackage ? 'Cancel' : 'Done'}
            </MainButton>
            {canManagePackage ? (
              <MainButton
                isDisabled={
                  !hasUnsavedTargetDates ||
                  schedule.isPending ||
                  (!!targetStartDate &&
                    !!targetEndDate &&
                    targetEndDate < targetStartDate)
                }
                isLoading={schedule.isPending}
                onClick={() =>
                  schedule.mutate(
                    {
                      packageId: deliveryPackage.id,
                      targetStartDate: targetStartDate || undefined,
                      targetEndDate: targetEndDate || undefined,
                      scheduleWindow,
                    },
                    {
                      onSuccess: () => {
                        setTargetDatesOpen(false)
                        feedback.success('Package schedule updated')
                      },
                      onError: (error) =>
                        feedback.error(
                          error,
                          'Unable to save package schedule.',
                        ),
                    },
                  )
                }
              >
                {schedule.isPending ? 'Saving schedule…' : 'Save schedule'}
              </MainButton>
            ) : null}
          </div>
        }
        open={targetDatesOpen}
        title="Package schedule"
        onOpenChange={(next) => {
          setTargetDatesOpen(next)
          if (!next) {
            setTargetStartDate(deliveryPackage.targetStartDate ?? '')
            setTargetEndDate(deliveryPackage.targetEndDate ?? '')
            setScheduleWindow(deliveryPackage.scheduleWindow)
          }
        }}
      >
        <FieldGroup className={cn('gap-4')}>
          <Field>
            <FieldLabel>Start date</FieldLabel>
            <DatePicker
              className={cn('w-full border-border bg-surface')}
              disabled={!canManagePackage}
              onChange={setTargetStartDate}
              placeholder="Select start date"
              value={targetStartDate}
            />
          </Field>
          <Field>
            <FieldLabel>End date</FieldLabel>
            <DatePicker
              className={cn('w-full border-border bg-surface')}
              disabled={!canManagePackage}
              onChange={setTargetEndDate}
              placeholder="Select end date"
              value={targetEndDate}
            />
          </Field>
          <Field>
            <FieldLabel>Schedule placement</FieldLabel>
            <Select
              disabled={!canManagePackage}
              value={scheduleWindow}
              onValueChange={(value) =>
                setScheduleWindow(value as PackageScheduleWindow)
              }
            >
              <SelectTrigger className={cn('w-full')}>
                <SelectValue placeholder="Choose schedule placement" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(PACKAGE_SCHEDULE_WINDOW_LABELS).map(
                  ([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
            <p className={cn('text-xs text-foreground-muted')}>
              Choose when this package operates: before the event, on the event
              day, both, or after the event.
            </p>
          </Field>
        </FieldGroup>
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
        budgetTreatment={deliveryPackage.budgetTreatment}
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
        task={
          deliveryPackage.tasks.find((task) => task.id === taskToEdit) ?? null
        }
        taskAssignees={taskAssigneeOptions}
      />
      <AppDialog
        className="sm:max-w-lg"
        footer={
          <div className="flex justify-end gap-2">
            <MainButton
              variant="ghost"
              onClick={() => {
                setTaskToBlock(null)
                setBlockedReason('')
              }}
            >
              Cancel
            </MainButton>
            <MainButton
              isDisabled={updateTask.isPending || !blockedReason.trim()}
              isLoading={updateTask.isPending}
              variant="primary"
              onClick={() => {
                if (taskToBlock && blockedReason.trim()) {
                  updateTaskStatus(taskToBlock, 'BLOCKED', blockedReason.trim())
                }
              }}
            >
              {updateTask.isPending ? 'Saving…' : 'Block task'}
            </MainButton>
          </div>
        }
        open={taskToBlock !== null}
        title="Why is this task blocked?"
        onOpenChange={(next) => {
          if (!next) {
            setTaskToBlock(null)
            setBlockedReason('')
          }
        }}
      >
        <div className="space-y-2">
          <p className="text-sm text-foreground-muted">
            Explain what is stopping delivery and what decision is needed.
          </p>
          <Label htmlFor="package-task-blocked-reason">Blocking reason</Label>
          <Textarea
            id="package-task-blocked-reason"
            placeholder="Describe the blocker and the next action needed."
            value={blockedReason}
            onChange={(event) => setBlockedReason(event.target.value)}
          />
        </div>
      </AppDialog>
      <EditPackageDeliverableDialog
        deliverable={
          deliveryPackage.deliverables.find(
            (item) => item.id === deliverableToEdit,
          ) ?? null
        }
        eventId={eventId}
        ownerOptions={taskAssigneeOptions}
        packageId={deliveryPackage.id}
        serviceEngagements={deliveryPackage.serviceEngagements}
        onOpenChange={(next) => {
          if (!next) setDeliverableToEdit(null)
        }}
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
      <Dialog open={reviewChangesOpen} onOpenChange={setReviewChangesOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Return package for changes</DialogTitle>
            <DialogDescription>
              Tell the Package Lead exactly what must change before they submit
              the package again.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="package-review-note">Required changes</Label>
            <Textarea
              id="package-review-note"
              autoFocus
              maxLength={2000}
              placeholder="Example: Confirm the venue access date and update the supplier estimate."
              value={reviewNote}
              onChange={(event) => setReviewNote(event.target.value)}
            />
            <p className="m-0 text-xs text-foreground-muted">
              The Package Lead will receive this message with a direct link to
              the package.
            </p>
          </div>
          <DialogFooter>
            <MainButton
              onClick={() => setReviewChangesOpen(false)}
              variant="ghost"
            >
              Cancel
            </MainButton>
            <MainButton
              isDisabled={!reviewNote.trim() || transition.isPending}
              isLoading={transition.isPending}
              onClick={() =>
                transition.mutate(
                  {
                    packageId: deliveryPackage.id,
                    status: 'DRAFT',
                    note: reviewNote.trim(),
                  },
                  {
                    onSuccess: () => {
                      setReviewChangesOpen(false)
                      setReviewNote('')
                      feedback.success('Changes sent to the Package Lead')
                    },
                    onError: (error) =>
                      feedback.error(error, 'Unable to return the package.'),
                  },
                )
              }
            >
              Send required changes
            </MainButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {canManageCommercials ? (
        <EditPackageBudgetDialog
          allocation={
            budgetToEdit === packageBudgetAllocation?.id
              ? packageBudgetAllocation
              : null
          }
          budgetTreatment={deliveryPackage.budgetTreatment}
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
