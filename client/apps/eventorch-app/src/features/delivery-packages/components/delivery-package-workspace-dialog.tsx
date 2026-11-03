"use client";

import {
  useUpdateTask } from "@/features/collaboration/hooks/use-collaboration";
import { AcceptPackageFlow } from "@/features/delivery-packages/components/accept-package-flow";
import {
  AddPackageRecordDialog,
  type PackageRecordKind,
  } from "@/features/delivery-packages/components/add-package-record-dialog";
import { EditPackageBudgetDialog } from "@/features/delivery-packages/components/edit-package-budget-dialog";
import { EditPackageDeliverableDialog } from "@/features/delivery-packages/components/edit-package-deliverable-dialog";
import { EditPackageTaskDialog } from "@/features/delivery-packages/components/edit-package-task-dialog";
import { PackageDecisionsDependenciesPanel } from "@/features/delivery-packages/components/package-decisions-dependencies-panel";
import { PackageTeamPanel } from "@/features/delivery-packages/components/package-team-panel";
import { RemoveDeliveryPackageDialog } from "@/features/delivery-packages/components/remove-delivery-package-dialog";
import {
  useAcceptPackageDeliverableMutation,
  useAddPackageTeamMemberMutation,
  useAssignPackageDeliverableOwnerMutation,
  useCoordinationCommercialPackageWorkspace,
  useCoordinationCommercialWorkspace,
  useRemovePackageDeliverableMutation,
  useRequestPackageDeliverableChangesMutation,
  useScheduleDeliveryPackageMutation,
  useSetDeliveryPackageHealthMutation,
  useStartPackageDeliverableMutation,
  useSubmitPackageDeliverableMutation,
  useTransitionDeliveryPackageMutation,
  useUpdateDeliveryPackageSetupMutation,
  useWaivePackageDeliverableMutation,
  } from "@/features/delivery-packages/hooks/use-planning";
import {
  formatEventWindowDate,
  needsCommercialAgreement,
  readinessActionCopy,
  type PackageReadinessCheck,
  type PackageReadinessCode,
  } from "@/features/delivery-packages/utilities/package-readiness-action";
import {
  latestPackageReadyDate,
  packageEventCoverageLabel,
  } from "@/features/delivery-packages/utilities/package-schedule-phase";
import {
  packageExecutionOwners,
  packageServiceCoordinators,
  } from "@/features/delivery-packages/utilities/package-team-options";
import {
  BUDGET_TREATMENT_LABELS,
  DELIVERY_STRATEGY_LABELS,
  PACKAGE_HEALTH_LABELS,
  serviceStatusLabel,
  } from "@/features/delivery-packages/utilities/planner-language";
import {
  useEventAuthorization,
  useStageReadiness,
  } from "@/features/event-workspace/hooks/use-planner-event";
import {
  DeliverableReasonDialog,
  type DeliverableReasonKind,
  } from "@/features/procurement/components/rfp-builder/deliverable-reason-dialog";
import { ServiceDeliverablesPanel } from "@/features/procurement/components/rfp-builder/service-deliverables-panel";
import { CancelProviderServiceDialog } from "@/features/service-engagements/components/cancel-provider-service-dialog";
import { EditProviderServiceDialog } from "@/features/service-engagements/components/edit-provider-service-dialog";
import { useAssignPackageEngagementCoordinatorMutation } from "@/features/service-engagements/hooks/use-planning";
import { feedback } from "@/infrastructure/services/feedback";
import { useSession } from "@/infrastructure/session/index";
import {
  canEventAction,
  canPackage,
  } from "@eventorch/api/access/event-authorization";
import type {
  DeliveryPackage,
  DeliveryStrategy,
  PackageBudgetTreatment,
  PackageConditionSignal,
  PackageDeliverable,
  PackageHealth,
  PackageTask,
  } from "@eventorch/api/contracts/coordination-commercial";
import type { EventTeamMemberResponse } from "@eventorch/api/contracts/corporate-planning";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { ConfirmDialog } from "@eventorch/ui/components/confirm-dialog";
import {
  InlineNotice,
  InlineNoticeDescription,
  InlineNoticeTitle,
} from "@eventorch/ui/components/inline-notice";
import { AttentionNeededIllustration } from "@eventorch/ui/illustrations/attention-needed-illustration";
import { EmptyReviewQueueIllustration } from "@eventorch/ui/illustrations/empty-review-queue-illustration";
import { DatePicker } from "@eventorch/ui/components/inputs/index";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { cn,
  formatCurrency } from "@eventorch/ui/lib/utils";
import { formatViewerCalendarDate } from "@eventorch/ui/lib/utils/date-time";
import {
  DisclosureGroup,
  DisclosureContent,
  DisclosureItem,
  DisclosureTrigger,
  } from "@eventorch/ui/components/disclosure-group";

import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  ContentPanel,
  ContentPanelAction,
  ContentPanelBody,
  ContentPanelDescription,
  ContentPanelHeader,
  ContentPanelTitle,
  } from "@eventorch/ui/components/content-panel";
import {
  ActionMenuRoot,
  ActionMenuContent,
  ActionMenuItem,
  ActionMenuSeparator,
  ActionMenuTrigger,
  } from "@eventorch/ui/components/menu-composition";
import {
  FormControl,
  FormControlGroup,
  FormControlLabel,
  } from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
  } from "@eventorch/ui/components/select-control";
import {
  RecordTable,
  RecordTableCell,
  RecordTableHeading,
  RecordTableHeader,
} from "@eventorch/ui/components/record-table";
import {
  WorkspaceTabs,
  WorkspaceTabPanel,
  WorkspaceTabList,
  WorkspaceTab,
} from "@eventorch/ui/components/workspace-tabs";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

interface DeliveryPackageWorkspaceDialogProps {
  readonly eventId: string;
  readonly deliveryPackage: DeliveryPackage;
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onPackageRemoved?: (
    action: "deleted" | "cancelled",
    packageName: string,
  ) => void;
  readonly page?: boolean;
}

/** Returns the team member name used throughout the package workspace. */
function memberName(
  teamMembers: readonly EventTeamMemberResponse[],
  memberId: string | null | undefined,
): string {
  return (
    teamMembers.find(
      (member) => member.id === memberId || member.userId === memberId,
    )?.name ?? "Unassigned"
  );
}

function formatTaskDueDate(value: string | null | undefined): string | null {
  return formatViewerCalendarDate(value, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Shows each child record behind package condition and opens its workspace tab. */
function PackageConditionIssueList({
  signals,
  onReview,
}: {
  readonly signals: readonly PackageConditionSignal[];
  readonly onReview: (signal: PackageConditionSignal) => void;
}) {
  if (signals.length === 0) return null;

  return (
    <ul className="m-0 grid list-none gap-2 p-0">
      {signals.map((signal) => (
        <li
          className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-surface-muted p-3"
          key={`${signal.sourceType}-${signal.sourceId}`}
        >
          <div className="flex min-w-0 items-start gap-2">
            <Icon
              className={
                signal.severity === "BLOCKED"
                  ? "mt-0.5 text-danger"
                  : "mt-0.5 text-warning"
              }
              name={signal.severity === "BLOCKED" ? "Danger" : "Warning2"}
              size={14}
            />
            <div className="min-w-0">
              <p className="m-0 text-sm font-medium">{signal.title}</p>
              <p className="m-0 mt-1 text-xs text-foreground-muted">
                {signal.detail}
              </p>
            </div>
          </div>
          <ActionButton
            type="button"
            icon={<Icon name="ArrowRight2" size={14} />}
            isRightIconVisible
            onClick={() => onReview(signal)}
            size="sm"
            variant="ghost"
          >
            {signal.sourceType === "SERVICE"
              ? "Review service"
              : signal.sourceType === "DELIVERABLE"
                ? "Review output"
                : signal.sourceType === "DECISION"
                  ? "Review decision"
                  : "Review task"}
          </ActionButton>
        </li>
      ))}
    </ul>
  );
}

type PackageWorkspaceTab =
  | "overview"
  | "budget"
  | "delivery"
  | "outputs"
  | "decisions";

/**
 * Turns the package's existing records into the short checklist an accountable
 * planner needs before moving from planning into delivery.
 */
function packageReadinessChecks(
  deliveryPackage: DeliveryPackage,
): readonly PackageReadinessCheck[] {
  return (deliveryPackage.submissionReadiness?.checks ?? []).map((check) => ({
    code: check.code,
    label: check.label,
    complete: check.complete,
    detail: check.detail,
  }));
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
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const requestedServiceId = searchParams.get("serviceId");
  const initialTab: PackageWorkspaceTab =
    requestedTab === "decisions"
      ? "decisions"
      : requestedTab === "budget" ||
          requestedTab === "delivery" ||
          requestedTab === "outputs"
        ? requestedTab
        : "overview";
  const addTeamMember = useAddPackageTeamMemberMutation(eventId);
  const eventWorkspace = useCoordinationCommercialWorkspace(eventId, !page);
  const packageWorkspace = useCoordinationCommercialPackageWorkspace(
    eventId,
    deliveryPackage.id,
    page,
  );
  const workspace = page ? packageWorkspace : eventWorkspace;
  const updateTask = useUpdateTask(eventId);
  const transition = useTransitionDeliveryPackageMutation(eventId);
  const schedule = useScheduleDeliveryPackageMutation(eventId);
  const setHealth = useSetDeliveryPackageHealthMutation(eventId);
  const updateSetup = useUpdateDeliveryPackageSetupMutation(eventId);
  const acceptDeliverable = useAcceptPackageDeliverableMutation(eventId);
  const assignDeliverableOwner =
    useAssignPackageDeliverableOwnerMutation(eventId);
  const assignEngagementCoordinator =
    useAssignPackageEngagementCoordinatorMutation(eventId);
  const submitDeliverable = useSubmitPackageDeliverableMutation(eventId);
  const startDeliverable = useStartPackageDeliverableMutation(eventId);
  const requestChanges = useRequestPackageDeliverableChangesMutation(eventId);
  const waiveDeliverable = useWaivePackageDeliverableMutation(eventId);
  const removeDeliverable = useRemovePackageDeliverableMutation(eventId);
  const { data: session } = useSession();
  const authorization = useEventAuthorization(eventId);
  const coordinationStage = useStageReadiness(eventId, "COORDINATION");
  const coordinationComplete = coordinationStage.data?.status === "COMPLETE";
  const [recordKind, setRecordKind] = useState<PackageRecordKind | null>(null);
  const [initialDeliverableServiceId, setInitialDeliverableServiceId] =
    useState<string | undefined>(requestedServiceId ?? undefined);
  const [taskToEdit, setTaskToEdit] = useState<string | null>(null);
  const [tasksLayout, setTasksLayout] = useState<"cards" | "table">("table");
  const [taskToBlock, setTaskToBlock] = useState<PackageTask | null>(null);
  const [blockedReason, setBlockedReason] = useState("");
  const [deliverableToEdit, setDeliverableToEdit] = useState<string | null>(
    null,
  );
  const [deliverableToRemove, setDeliverableToRemove] =
    useState<PackageDeliverable | null>(null);
  // The reason-capturing decision (request changes / waive) currently open, and
  // which deliverable it targets. Null closes the shared reason dialog.
  const [reasonKind, setReasonKind] = useState<DeliverableReasonKind | null>(
    null,
  );
  const [reasonTarget, setReasonTarget] = useState<PackageDeliverable | null>(
    null,
  );
  const [budgetToEdit, setBudgetToEdit] = useState<string | null>(null);
  const [serviceToCancel, setServiceToCancel] = useState<string | null>(null);
  const [serviceToEdit, setServiceToEdit] = useState<string | null>(null);
  const [removalOpen, setRemovalOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [riskOpen, setRiskOpen] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);
  const [targetDatesOpen, setTargetDatesOpen] = useState(false);
  const [reopenPlanOpen, setReopenPlanOpen] = useState(false);
  const [reviewChangesOpen, setReviewChangesOpen] = useState(false);
  const [reviewNote, setReviewNote] = useState("");
  const [riskDraft, setRiskDraft] = useState<PackageHealth>(
    deliveryPackage.health,
  );
  const [riskReason, setRiskReason] = useState(
    deliveryPackage.healthReason ?? "",
  );
  const [readinessAction, setReadinessAction] =
    useState<PackageReadinessCode | null>(null);
  const [readinessOwnerId, setReadinessOwnerId] = useState("");
  const [readinessDeliveryStrategy, setReadinessDeliveryStrategy] =
    useState<DeliveryStrategy>(deliveryPackage.deliveryStrategy);
  const [readinessBudgetTreatment, setReadinessBudgetTreatment] =
    useState<PackageBudgetTreatment>(deliveryPackage.budgetTreatment);
  const [setupDeliveryStrategy, setSetupDeliveryStrategy] =
    useState<DeliveryStrategy>(deliveryPackage.deliveryStrategy);
  const [setupBudgetTreatment, setSetupBudgetTreatment] =
    useState<PackageBudgetTreatment>(deliveryPackage.budgetTreatment);
  const [activeTab, setActiveTab] = useState<PackageWorkspaceTab>(initialTab);
  const [targetStartDate, setTargetStartDate] = useState(
    deliveryPackage.targetStartDate ?? "",
  );
  const [targetEndDate, setTargetEndDate] = useState(
    deliveryPackage.targetEndDate ?? "",
  );
  const eventStart = authorization.data?.startDate ?? null;
  const latestReadyDate = latestPackageReadyDate(eventStart);
  const readinessWindowCrossesEvent = Boolean(
    eventStart && targetEndDate && targetEndDate >= eventStart,
  );

  useEffect(() => {
    const requestedTab = new URLSearchParams(window.location.search).get("tab");
    if (
      requestedTab === "overview" ||
      requestedTab === "budget" ||
      requestedTab === "delivery" ||
      requestedTab === "outputs" ||
      requestedTab === "decisions"
    ) {
      setActiveTab(requestedTab);
    } else if (page && requestedTab === "dependencies") {
      router.replace(`/events/${eventId}/coordination/timeline`);
    }
  }, [eventId, page, requestedTab, router]);
  const packageAllocationAmount = deliveryPackage.allocations.reduce(
    (total, item) => total + item.amount,
    0,
  );
  const packageBudgetAllocation =
    deliveryPackage.allocations.find(
      (item) => item.label === "Package budget",
    ) ??
    deliveryPackage.allocations[0] ??
    null;
  const serviceEstimateTotal = deliveryPackage.serviceEngagements.reduce(
    (total, item) => total + (item.estimatedAmount ?? 0),
    0,
  );
  // Resolves a deliverable's serviceEngagementId to the provider name, so each
  // output row can say which service it belongs to (or read as package-level).
  const engagementNameById = new Map(
    deliveryPackage.serviceEngagements.map((item) => [item.id, item.name]),
  );
  const packageMemberNameById = new Map(
    deliveryPackage.packageTeam.map(
      (member) =>
        [member.id, memberName(teamMembers, member.teamMemberId)] as const,
    ),
  );
  const packageBudgetHeadroom = packageAllocationAmount - serviceEstimateTotal;
  const currency =
    workspace.data?.budget?.currency ??
    workspace.data?.guardrail?.currency ??
    "GBP";
  const hasUnsavedTargetDates =
    targetStartDate !== (deliveryPackage.targetStartDate ?? "") ||
    targetEndDate !== (deliveryPackage.targetEndDate ?? "");
  const hasUnsavedSetup =
    setupDeliveryStrategy !== deliveryPackage.deliveryStrategy ||
    setupBudgetTreatment !== deliveryPackage.budgetTreatment;
  const accountable = deliveryPackage.packageTeam.find(
    (item) => item.role === "ACCOUNTABLE",
  );
  const taskAssigneeOptions = packageExecutionOwners(
    deliveryPackage.packageTeam,
    teamMembers,
  );
  const serviceCoordinatorOptions = packageServiceCoordinators(
    deliveryPackage.packageTeam,
    teamMembers,
  );
  const readinessChecks = packageReadinessChecks(deliveryPackage);
  const currentTeamMemberId =
    teamMembers.find((member) => member.userId === session?.user.id)?.id ??
    null;
  const currentPackageMemberId =
    deliveryPackage.packageTeam.find(
      (member) => member.teamMemberId === currentTeamMemberId,
    )?.id ?? null;
  const isCurrentPackageLead =
    accountable?.teamMemberId === currentTeamMemberId;
  const confirmedPlanLocked = deliveryPackage.lifecycleStatus === "READY";
  const approvedPlanNeedsReview =
    confirmedPlanLocked &&
    deliveryPackage.submissionReadiness?.readyToSubmit === false;
  const authorizationSnapshot = authorization.data
    ? {
        role: authorization.data.myEventRole,
        permissions: authorization.data.myPermissions,
        actions: authorization.data.myEventActions,
        packageActions: authorization.data.myPackageActions,
        serviceActions: authorization.data.myServiceActions,
      }
    : null;
  const canManagePackage =
    !confirmedPlanLocked &&
    canPackage(
      authorizationSnapshot,
      deliveryPackage,
      currentTeamMemberId,
      "MANAGE_ASSIGNED_PACKAGE",
    );
  const canManagePackageTeam =
    !confirmedPlanLocked &&
    canPackage(
      authorizationSnapshot,
      deliveryPackage,
      currentTeamMemberId,
      "MANAGE_PACKAGE_TEAM",
    );
  const canGovernPackageLifecycle = canEventAction(
    authorizationSnapshot,
    "GOVERN_COORDINATION",
  );
  const canManageCommercials = canEventAction(
    authorizationSnapshot,
    "MANAGE_COMMERCIALS",
  );
  const canEditPackageSetup =
    !confirmedPlanLocked && (canManagePackage || canManageCommercials);
  const canManageDelivery =
    !confirmedPlanLocked &&
    canPackage(
      authorizationSnapshot,
      deliveryPackage,
      currentTeamMemberId,
      "MANAGE_ASSIGNED_DELIVERY",
    );
  const canSubmitPackageForReview = canPackage(
    authorizationSnapshot,
    deliveryPackage,
    currentTeamMemberId,
    "SUBMIT_PACKAGE_FOR_REVIEW",
  );
  const canReopenApprovedPackage =
    isCurrentPackageLead && canSubmitPackageForReview;
  const reopenApprovedPackageAction = canReopenApprovedPackage ? (
    <ActionButton
      type="button"
      icon={<Icon name="Edit" size={14} />}
      isLeftIconVisible
      isDisabled={transition.isPending}
      onClick={() => setReopenPlanOpen(true)}
      variant="outline"
    >
      Reopen package for editing
    </ActionButton>
  ) : null;
  const canConfirmPackagePlan = canEventAction(
    authorizationSnapshot,
    "CONFIRM_PACKAGE_PLAN",
  );
  const taskWorkReleased = [
    "READY",
    "ACTIVE",
    "DELIVERED",
    "ACCEPTED",
  ].includes(deliveryPackage.lifecycleStatus);
  const canAcceptOutputs = canPackage(
    authorizationSnapshot,
    deliveryPackage,
    currentTeamMemberId,
    "ACCEPT_PACKAGE_OUTPUT",
  );
  // True while any deliverable lifecycle mutation is in flight, to lock the
  // panel's per-row actions against double submission.
  const deliverablePending =
    startDeliverable.isPending ||
    submitDeliverable.isPending ||
    acceptDeliverable.isPending ||
    requestChanges.isPending ||
    waiveDeliverable.isPending ||
    removeDeliverable.isPending ||
    assignDeliverableOwner.isPending;
  const packageLeadName = accountable
    ? memberName(teamMembers, accountable.teamMemberId)
    : "the Package Lead";
  // The spending limit needs Lead Planner or financial authority, so while it
  // is open the Package Lead is blocked on them — not the other way round.
  const blockedOnCommercialAgreement = needsCommercialAgreement(
    readinessChecks,
    deliveryPackage.lifecycleStatus,
  );
  const awaitingPackageLeadSubmission =
    !coordinationComplete &&
    deliveryPackage.lifecycleStatus === "DRAFT" &&
    authorizationSnapshot?.role === "LEAD_PLANNER" &&
    !isCurrentPackageLead &&
    !blockedOnCommercialAgreement;
  const hasReviewFeedback = Boolean(deliveryPackage.reviewFeedback?.trim());
  const planningSteps: { title: string; codes: PackageReadinessCode[] }[] = [
    {
      title: "Define requirements & dates",
      codes: [
        "DELIVERY_APPROACH",
        "TARGET_DATE",
        "OUTPUT",
        "PROVIDER",
        "SERVICE_COVERAGE",
      ],
    },
    {
      title: "Define service handoffs",
      codes: ["SERVICE_OUTPUTS"],
    },
    { title: "Assign people & organise work", codes: ["OWNER", "TASK_PLAN"] },
    {
      title: "Plan costs & funding",
      codes: ["BUDGET_TREATMENT", "ALLOCATION", "COST_ESTIMATES"],
    },
    {
      title: "Resolve planning risks",
      codes: ["DECISIONS"],
    },
  ];
  const orderedChecks = planningSteps.flatMap((step) =>
    step.codes.flatMap((code) =>
      readinessChecks.filter((check) => check.code === code),
    ),
  );
  const planningPackages = (
    workspace.data?.packages ?? [deliveryPackage]
  ).filter((item) => item.lifecycleStatus !== "CANCELLED");
  const nextReadinessCheck = orderedChecks.find((check) => !check.complete);
  const nextReadinessAction = nextReadinessCheck
    ? readinessActionCopy(nextReadinessCheck, canManageCommercials)
    : null;
  const currentPlanningStep = planningSteps.find((step) =>
    step.codes.some((code) =>
      readinessChecks.some((check) => check.code === code && !check.complete),
    ),
  );
  const missingEstimateServices = deliveryPackage.serviceEngagements.filter(
    (item) =>
      item.estimatedAmount === null ||
      (item.estimatedAmount === 0 &&
        !["SPONSORED", "IN_KIND", "INTERNAL_RESOURCE"].includes(
          deliveryPackage.budgetTreatment,
        )),
  );
  const missingEstimateCount = missingEstimateServices.length;
  const serviceEstimateActionLabel = `Estimate service costs · ${missingEstimateCount} ${missingEstimateCount === 1 ? "service" : "services"} left`;
  const hasBudgetShortfall =
    deliveryPackage.budgetTreatment === "CONTROLLED_BUDGET" &&
    missingEstimateCount === 0 &&
    packageBudgetHeadroom < 0;
  const budgetShortfallAmount = Math.abs(packageBudgetHeadroom);
  const hasBlockedTask = deliveryPackage.tasks.some(
    (task) => task.status === "BLOCKED",
  );
  const primaryConditionSignal = deliveryPackage.conditionSignals?.[0];
  const primaryConditionSource =
    primaryConditionSignal?.sourceType === "DELIVERABLE"
      ? "output"
      : primaryConditionSignal?.sourceType.toLowerCase();
  const hasChildConditionSignals = Boolean(
    deliveryPackage.conditionSignals?.length,
  );

  /** Fires the open reason-decision (request changes / waive) with its reason. */
  function confirmDeliverableReason(reason: string) {
    if (!reasonKind || !reasonTarget) return;
    const input = {
      packageId: deliveryPackage.id,
      deliverableId: reasonTarget.id,
      reason,
    };
    const onSettled = {
      onSuccess: () => {
        setReasonKind(null);
        setReasonTarget(null);
        feedback.success("Changes requested");
      },
      onError: (error: unknown) =>
        feedback.error(
          error,
          "Unable to record that decision. Please try again.",
        ),
    };
    if (reasonKind === "request-changes")
      requestChanges.mutate(input, onSettled);
    else waiveDeliverable.mutate(input, onSettled);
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
        blockedReason: status === "BLOCKED" ? reason : null,
      },
      {
        onSuccess: () => {
          setTaskToBlock(null);
          setBlockedReason("");
          feedback.success("Task status updated");
        },
        onError: (error) =>
          feedback.error(error, "Unable to update task status."),
      },
    );
  }

  function renderTaskStatus(task: PackageTask, inTable = false) {
    const canPrepareTask =
      canGovernPackageLifecycle || canSubmitPackageForReview;
    const canExecuteTask =
      canEventAction(authorizationSnapshot, "MANAGE_ASSIGNED_DELIVERY") ||
      canPackage(
        authorizationSnapshot,
        deliveryPackage,
        currentTeamMemberId,
        "MANAGE_ASSIGNED_PACKAGE",
      ) ||
      task.assignedTo === session?.user.id ||
      task.assignedPackageMemberId === currentPackageMemberId;
    if (
      (taskWorkReleased && canExecuteTask) ||
      (!taskWorkReleased && canPrepareTask)
    ) {
      return (
        <SelectControl
          disabled={updateTask.isPending}
          value={task.status}
          onValueChange={(status) => {
            if (status === "BLOCKED") {
              setTaskToBlock(task);
              setBlockedReason(task.blockedReason ?? "");
              return;
            }
            updateTaskStatus(task, status);
          }}
        >
          <SelectControlTrigger
            className={cn(
              "h-8! min-w-0 px-2 text-xs",
              inTable ? "w-full max-w-40" : "w-40",
            )}
          >
            <SelectControlValue />
          </SelectControlTrigger>
          <SelectControlContent>
            <SelectControlItem value="OPEN">Open</SelectControlItem>
            <SelectControlItem value="IN_PROGRESS">
              In progress
            </SelectControlItem>
            <SelectControlItem value="BLOCKED">Blocked</SelectControlItem>
            <SelectControlItem value="DONE">Complete</SelectControlItem>
          </SelectControlContent>
        </SelectControl>
      );
    }

    if (!taskWorkReleased) {
      return <StatusPill variant="info">Planned</StatusPill>;
    }

    return (
      <StatusPill
        variant={
          task.status === "DONE"
            ? "successOutline"
            : task.status === "BLOCKED"
              ? "dangerOutline"
              : "warningOutline"
        }
      >
        {task.status.replaceAll("_", " ").toLowerCase()}
      </StatusPill>
    );
  }

  function renderTaskActions(task: PackageTask) {
    if (!canManagePackage) return null;

    return (
      <ActionMenuRoot>
        <ActionMenuTrigger asChild>
          <ActionButton
            type="button"
            aria-label={`Actions for ${task.title}`}
            size="icon"
            title={`Actions for ${task.title}`}
            variant="ghost"
            className="size-7"
          >
            <Icon name="MoreHorizontal" size={14} />
          </ActionButton>
        </ActionMenuTrigger>
        <ActionMenuContent className="p-0" align="end">
          <ActionMenuItem
            className="text-xs"
            onSelect={() => setTaskToEdit(task.id)}
          >
            <Icon name="Edit" className="size-3" />
            Edit task
          </ActionMenuItem>
        </ActionMenuContent>
      </ActionMenuRoot>
    );
  }

  function reviewConditionSignal(signal: PackageConditionSignal) {
    setActiveTab(signal.tab);
    if (signal.sourceType === "SERVICE" && canManageDelivery) {
      setServiceToEdit(signal.sourceId);
    }
  }

  function openReadinessCheck(code: PackageReadinessCode) {
    if (code === "COST_ESTIMATES") {
      const service = deliveryPackage.serviceEngagements.find(
        (item) =>
          item.estimatedAmount === null ||
          (item.estimatedAmount === 0 &&
            !["SPONSORED", "IN_KIND", "INTERNAL_RESOURCE"].includes(
              deliveryPackage.budgetTreatment,
            )),
      );
      if (service && canManageDelivery) setServiceToEdit(service.id);
      else setActiveTab("delivery");
      return;
    }
    if (code === "ALLOCATION") {
      setActiveTab("budget");
      if (canManageCommercials) {
        if (packageBudgetAllocation)
          setBudgetToEdit(packageBudgetAllocation.id);
        else setRecordKind("allocation");
      }
      return;
    }

    if (code === "TARGET_DATE") {
      setTargetDatesOpen(true);
      return;
    }
    if (code === "SERVICE_COVERAGE") {
      const service = deliveryPackage.serviceEngagements.find(
        (item) => !item.scheduleWindow,
      );
      if (service && canManageDelivery) setServiceToEdit(service.id);
      else setActiveTab("delivery");
      return;
    }
    if (code === "OUTPUT" || code === "OUTPUT_DEFINED") {
      if (deliveryPackage.deliverables.length === 0) {
        setInitialDeliverableServiceId(undefined);
        setRecordKind("deliverable");
      } else setActiveTab("outputs");
      return;
    }
    if (code === "SERVICE_OUTPUTS") {
      const serviceMissingAnOutput = deliveryPackage.serviceEngagements.find(
        (engagement) =>
          engagement.lifecycleStatus !== "CANCELLED" &&
          !deliveryPackage.deliverables.some(
            (deliverable) => deliverable.serviceEngagementId === engagement.id,
          ),
      );
      if (serviceMissingAnOutput && canManageDelivery) {
        setInitialDeliverableServiceId(serviceMissingAnOutput.id);
        setRecordKind("deliverable");
      } else {
        setActiveTab("outputs");
      }
      return;
    }
    if (code === "PROVIDER") {
      const requiresService =
        deliveryPackage.deliveryStrategy === "EXTERNAL" ||
        deliveryPackage.deliveryStrategy === "HYBRID";
      const unassignedServiceCoordinator =
        deliveryPackage.serviceEngagements.some(
          (engagement) => !engagement.coordinatorPackageMemberId,
        );
      if (requiresService || unassignedServiceCoordinator) {
        if (deliveryPackage.serviceEngagements.length === 0) {
          setRecordKind("engagement");
        } else {
          setActiveTab("delivery");
        }
      } else {
        setRecordKind("task");
      }
      return;
    }
    if (code === "PROVIDER_SERVICE") {
      setRecordKind("engagement");
      return;
    }
    if (code === "DELIVERY_WORK") {
      setRecordKind("task");
      return;
    }
    if (code === "TASK_PLAN") {
      if (deliveryPackage.tasks.length === 0) setRecordKind("task");
      else setActiveTab("outputs");
      return;
    }
    if (code === "DECISIONS") {
      setActiveTab("decisions");
      return;
    }
    if (code === "DEPENDENCIES") {
      router.push(`/events/${eventId}/coordination/timeline`);
      return;
    }
    setReadinessOwnerId(accountable?.teamMemberId ?? "");
    setReadinessDeliveryStrategy(deliveryPackage.deliveryStrategy);
    setReadinessBudgetTreatment(deliveryPackage.budgetTreatment);
    setReadinessAction(code);
  }

  /**
   * Walks a ready package to ACCEPTED. The backend transition guard allows only
   * one lifecycle stage per call, and a ready package may still sit at ACTIVE
   * (one stage short of DELIVERED, two short of ACCEPTED), so step through
   * DELIVERED first when needed. Awaiting each keeps the guided flow's success
   * state honest.
   */
  const acceptPackageToAccepted = async () => {
    if (deliveryPackage.lifecycleStatus === "ACTIVE") {
      await transition.mutateAsync({
        packageId: deliveryPackage.id,
        status: "DELIVERED",
      });
    }
    await transition.mutateAsync({
      packageId: deliveryPackage.id,
      status: "ACCEPTED",
    });
  };

  const canCancelProviderService = canManageDelivery;
  const canPermanentlyDelete = deliveryPackage.deletable;
  const canRemovePackage =
    canGovernPackageLifecycle &&
    deliveryPackage.lifecycleStatus !== "CANCELLED" &&
    deliveryPackage.lifecycleStatus !== "CLOSED";
  const canViewPackageTeamWhileLocked =
    isCurrentPackageLead && confirmedPlanLocked;
  const canShowPackageActions =
    canEditPackageSetup || canRemovePackage || canViewPackageTeamWhileLocked;
  useEffect(() => {
    setTargetStartDate(deliveryPackage.targetStartDate ?? "");
    setTargetEndDate(deliveryPackage.targetEndDate ?? "");
  }, [deliveryPackage.targetEndDate, deliveryPackage.targetStartDate]);
  useEffect(() => {
    setRiskDraft(deliveryPackage.health);
    setRiskReason(deliveryPackage.healthReason ?? "");
  }, [deliveryPackage.health, deliveryPackage.healthReason]);
  useEffect(() => {
    setSetupDeliveryStrategy(deliveryPackage.deliveryStrategy);
    setSetupBudgetTreatment(deliveryPackage.budgetTreatment);
  }, [deliveryPackage.budgetTreatment, deliveryPackage.deliveryStrategy]);
  return (
    <>
      <AppDialog
        className={cn(page ? "w-full bg-transparent" : "sm:max-w-5xl")}
        open={open}
        presentation={page ? "page" : "dialog"}
        title={`${deliveryPackage.packageCode} · ${deliveryPackage.name}`}
        onOpenChange={onOpenChange}
      >
        <div className={cn("space-y-14")}>
          <ContentPanel
            className={cn("gap-0 border-0 bg-transparent p-0 py-0 shadow-none")}
          >
            <ContentPanelHeader className={cn("px-0 py-0")}>
              <ContentPanelTitle className={cn("flex items-center gap-2")}>
                <Icon name="Briefcase" size={16} />
                Package summary
              </ContentPanelTitle>
              <ContentPanelDescription className={cn("max-w-3xl text-xs")}>
                {deliveryPackage.scope}
              </ContentPanelDescription>
              <ContentPanelAction className={cn("flex items-center gap-2")}>
                <StatusPill
                  variant={
                    deliveryPackage.health === "BLOCKED"
                      ? "danger"
                      : deliveryPackage.health === "AT_RISK"
                        ? "warning"
                        : "success"
                  }
                >
                  {PACKAGE_HEALTH_LABELS[deliveryPackage.health]}
                </StatusPill>
                {canShowPackageActions ? (
                  <ActionMenuRoot>
                    <ActionMenuTrigger asChild>
                      <ActionButton
                        type="button"
                        aria-label="Package actions"
                        icon={<Icon name="MoreHorizontal" size={16} />}
                        isIconOnly
                        size="icon"
                        title="Package actions"
                        variant="ghost"
                      />
                    </ActionMenuTrigger>
                    <ActionMenuContent align="end">
                      {canEditPackageSetup ? (
                        <ActionMenuItem
                          onSelect={() => {
                            setSetupDeliveryStrategy(
                              deliveryPackage.deliveryStrategy,
                            );
                            setSetupBudgetTreatment(
                              deliveryPackage.budgetTreatment,
                            );
                            setDetailsOpen(true);
                          }}
                        >
                          <Icon name="Edit" size={14} />
                          Delivery setup
                        </ActionMenuItem>
                      ) : null}
                      {canManagePackage ? (
                        <ActionMenuItem onSelect={() => setRiskOpen(true)}>
                          <Icon name="Warning2" size={14} />
                          Update package condition
                        </ActionMenuItem>
                      ) : null}
                      <ActionMenuItem onSelect={() => setTeamOpen(true)}>
                        <Icon name="People" size={14} />
                        Delivery team
                      </ActionMenuItem>
                      {canManagePackage ? (
                        <ActionMenuItem
                          onSelect={() => setTargetDatesOpen(true)}
                        >
                          <Icon name="Calendar" size={14} />
                          Package readiness window
                        </ActionMenuItem>
                      ) : null}
                      {confirmedPlanLocked && canGovernPackageLifecycle ? (
                        <>
                          <ActionMenuSeparator />
                          <ActionMenuItem
                            onSelect={() => setReopenPlanOpen(true)}
                          >
                            <Icon name="Edit" size={14} />
                            Reopen package for editing
                          </ActionMenuItem>
                        </>
                      ) : null}
                      {canRemovePackage ? (
                        <>
                          <ActionMenuSeparator />
                          <ActionMenuItem
                            variant="destructive"
                            onSelect={() => setRemovalOpen(true)}
                          >
                            <Icon name="Trash" size={14} />
                            {canPermanentlyDelete
                              ? "Delete draft"
                              : "Cancel package"}
                          </ActionMenuItem>
                        </>
                      ) : null}
                    </ActionMenuContent>
                  </ActionMenuRoot>
                ) : null}
              </ContentPanelAction>
            </ContentPanelHeader>

            <div className={cn("space-y-5 py-5")}>
              {approvedPlanNeedsReview ? (
                <InlineNotice
                  title="Approved package needs an update"
                  tone="warning"
                  actions={reopenApprovedPackageAction}
                >
                  {canReopenApprovedPackage
                    ? "Current readiness checks no longer pass. Reopen the package to make the required changes, then submit it for Lead Planner approval again."
                    : `Current readiness checks no longer pass. ${packageLeadName} can reopen the package, correct the issues, and resubmit it for Lead Planner approval.`}
                </InlineNotice>
              ) : confirmedPlanLocked ? (
                <InlineNotice
                  title="Package plan approved and locked"
                  tone="info"
                  actions={reopenApprovedPackageAction}
                >
                  {canReopenApprovedPackage
                    ? "The Lead Planner approved this package and its plan is locked. Reopen it to make changes, then submit it for approval again."
                    : `${packageLeadName} can reopen this approved package to make changes; the updated plan must be submitted to the Lead Planner for approval again.`}
                </InlineNotice>
              ) : deliveryPackage.lifecycleStatus === "DRAFT" &&
                !deliveryPackage.submissionReadiness &&
                !hasReviewFeedback ? (
                <InlineNotice
                  title="Submission readiness is unavailable"
                  tone="warning"
                  actions={
                    <ActionButton
                      type="button"
                      onClick={() => void workspace.refetch()}
                      size="sm"
                      variant="outline"
                    >
                      Try again
                    </ActionButton>
                  }
                >
                  <span className="text-sm text-foreground-muted">
                    Reload this package before deciding whether it is ready to
                    submit.
                  </span>
                </InlineNotice>
              ) : deliveryPackage.lifecycleStatus === "DRAFT" &&
                authorizationSnapshot?.role === "LEAD_PLANNER" &&
                !isCurrentPackageLead ? (
                <InlineNotice
                  title={
                    hasReviewFeedback
                      ? `Waiting for ${accountable ? memberName(teamMembers, accountable.teamMemberId) : "a Package Lead"}`
                      : blockedOnCommercialAgreement
                        ? "Action needed: agree the package budget"
                        : `Waiting for ${accountable ? memberName(teamMembers, accountable.teamMemberId) : "a Package Lead"}`
                  }
                  tone={
                    hasReviewFeedback || blockedOnCommercialAgreement
                      ? "warning"
                      : "info"
                  }
                >
                  <span className="text-sm text-foreground-muted">
                    {hasReviewFeedback
                      ? `${packageLeadName} is updating the requested changes. You will be notified when the package is submitted again.`
                      : blockedOnCommercialAgreement
                        ? `${packageLeadName} cannot submit this package until its spending limit is agreed, and only a Lead Planner or financial owner can set it. Agree the package budget below to unblock the submission.`
                        : "The Package Lead is preparing this package. You will be notified when it is submitted for review."}
                  </span>
                </InlineNotice>
              ) : !coordinationComplete && !awaitingPackageLeadSubmission ? (
                <InlineNotice
                  aria-label="Package status and actions"
                  illustration={
                    hasReviewFeedback || nextReadinessCheck ? (
                      <AttentionNeededIllustration />
                    ) : (
                      <EmptyReviewQueueIllustration />
                    )
                  }
                  title={
                    hasReviewFeedback
                      ? isCurrentPackageLead
                        ? "Changes requested by the Lead Planner"
                        : `Changes requested from ${packageLeadName}`
                      : (nextReadinessAction?.actionLabel ??
                        nextReadinessAction?.label ??
                        "All planning requirements are complete")
                  }
                  tone={
                    hasReviewFeedback || nextReadinessCheck ? "warning" : "info"
                  }
                  actions={
                    nextReadinessCheck ? (
                      <ActionButton
                        type="button"
                        icon={<Icon name="ArrowRight2" size={14} />}
                        isLeftIconVisible
                        onClick={() =>
                          openReadinessCheck(nextReadinessCheck.code)
                        }
                        variant="outline"
                      >
                        {nextReadinessCheck.code === "COST_ESTIMATES"
                          ? serviceEstimateActionLabel
                          : (nextReadinessAction?.actionLabel ??
                            nextReadinessAction?.label)}
                      </ActionButton>
                    ) : coordinationComplete ? (
                      <ActionButton
                        type="button"
                        href={`/events/${eventId}/control/centre`}
                        variant="outline"
                      >
                        Open Control Centre
                      </ActionButton>
                    ) : deliveryPackage.lifecycleStatus === "DRAFT" &&
                      deliveryPackage.submissionReadiness?.readyToSubmit &&
                      canSubmitPackageForReview ? (
                      <ActionButton
                        type="button"
                        icon={<Icon name="Send2" size={14} />}
                        isLeftIconVisible
                        isLoading={transition.isPending}
                        onClick={() =>
                          transition.mutate(
                            {
                              packageId: deliveryPackage.id,
                              status: "PLANNED",
                            },
                            {
                              onSuccess: () =>
                                feedback.success(
                                  "Package submitted for review",
                                ),
                              onError: (error) =>
                                feedback.error(
                                  error,
                                  "Unable to submit the package for review.",
                                ),
                            },
                          )
                        }
                      >
                        Submit package for review
                      </ActionButton>
                    ) : deliveryPackage.lifecycleStatus === "PLANNED" &&
                      canConfirmPackagePlan ? (
                      <div className="flex flex-wrap gap-2">
                        <ActionButton
                          type="button"
                          onClick={() => setReviewChangesOpen(true)}
                          variant="outline"
                        >
                          Return for changes
                        </ActionButton>
                        <ActionButton
                          type="button"
                          icon={<Icon name="TickCircle" size={14} />}
                          isLeftIconVisible
                          isLoading={transition.isPending}
                          onClick={() =>
                            transition.mutate(
                              {
                                packageId: deliveryPackage.id,
                                status: "READY",
                              },
                              {
                                onSuccess: () =>
                                  feedback.success(
                                    "Package confirmed for the event plan",
                                  ),
                                onError: (error) =>
                                  feedback.error(
                                    error,
                                    "Unable to confirm the package plan.",
                                  ),
                              },
                            )
                          }
                        >
                          Confirm package plan
                        </ActionButton>
                      </div>
                    ) : null
                  }
                >
                  {hasReviewFeedback ? (
                    <>
                      <span className="block">
                        {deliveryPackage.reviewFeedback}
                      </span>
                      <span className="mt-2 block">
                        {isCurrentPackageLead
                          ? "Update the package, then submit it for review again."
                          : `${packageLeadName} has been asked to update the package and submit it again.`}
                      </span>
                    </>
                  ) : (
                    (nextReadinessAction?.detail ??
                    (deliveryPackage.lifecycleStatus === "PLANNED"
                      ? isCurrentPackageLead
                        ? "Your package plan is with the Lead Planner for review."
                        : "The Package Lead has submitted this plan for Lead Planner review."
                      : deliveryPackage.lifecycleStatus === "DRAFT"
                        ? canSubmitPackageForReview
                          ? "Submit this package so the Lead Planner can review it."
                          : `${packageLeadName} is responsible for submitting this package for review.`
                        : "Submit the package so the Lead Planner can review it."))
                  )}
                </InlineNotice>
              ) : null}
            </div>
            <ContentPanelBody className={cn("px-0 pt-0")}>
              <div className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-4")}>
                <dl
                  className={cn(
                    "flex min-w-0 flex-col rounded-lg border border-border bg-surface p-5",
                  )}
                >
                  <div className={cn("flex items-center gap-3")}>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-md bg-surface-subtle text-foreground-muted",
                      )}
                    >
                      <Icon name="User" size={16} />
                    </span>
                    <dt className={cn("min-w-0 text-sm text-foreground-muted")}>
                      Package Lead
                    </dt>
                  </div>
                  <dd
                    className={cn(
                      "mt-6 wrap-break-word text-base font-semibold tracking-tight text-foreground",
                    )}
                  >
                    {accountable
                      ? memberName(teamMembers, accountable.teamMemberId)
                      : "Package Lead needed"}
                  </dd>
                </dl>
                <dl
                  className={cn(
                    "flex min-w-0 flex-col rounded-lg border border-border bg-surface p-5",
                  )}
                >
                  <div className={cn("flex items-center gap-3")}>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-md bg-surface-subtle text-foreground-muted",
                      )}
                    >
                      <Icon name="People" size={16} />
                    </span>
                    <dt className={cn("min-w-0 text-sm text-foreground-muted")}>
                      Team
                    </dt>
                  </div>
                  <dd
                    className={cn(
                      "mt-6 text-base font-semibold tracking-tight",
                    )}
                  >
                    {deliveryPackage.packageTeam.length}{" "}
                    {deliveryPackage.packageTeam.length === 1
                      ? "member"
                      : "members"}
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
                          });
                          feedback.success("Package responsibility saved");
                        } catch (error) {
                          feedback.error(
                            error,
                            "Unable to change this package responsibility.",
                          );
                          throw error;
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
                    "flex min-w-0 flex-col rounded-lg border border-border bg-surface p-5",
                  )}
                >
                  <div className={cn("flex items-center gap-3")}>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-md bg-surface-subtle text-foreground-muted",
                      )}
                    >
                      <Icon name="Calendar" size={16} />
                    </span>
                    <dt className={cn("min-w-0 text-sm text-foreground-muted")}>
                      Package readiness window
                    </dt>
                  </div>
                  <dd
                    className={cn(
                      "mt-6 wrap-break-word text-base font-semibold tracking-tight text-foreground",
                    )}
                  >
                    {deliveryPackage.targetStartDate ||
                    deliveryPackage.targetEndDate
                      ? `${deliveryPackage.targetStartDate ? formatEventWindowDate(deliveryPackage.targetStartDate) : "Not set"} – ${deliveryPackage.targetEndDate ? formatEventWindowDate(deliveryPackage.targetEndDate) : "Not set"}`
                      : "Not scheduled"}
                  </dd>
                </dl>
                <dl
                  className={cn(
                    "flex min-w-0 flex-col rounded-lg border border-border bg-surface p-5",
                  )}
                >
                  <div className={cn("flex items-center gap-3")}>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-md bg-surface-subtle text-foreground-muted",
                      )}
                    >
                      <Icon name="Clock" size={16} />
                    </span>
                    <dt className={cn("min-w-0 text-sm text-foreground-muted")}>
                      Event coverage
                    </dt>
                  </div>
                  <dd
                    className={cn(
                      "mt-6 wrap-break-word text-base font-semibold tracking-tight text-foreground",
                    )}
                  >
                    {packageEventCoverageLabel(
                      deliveryPackage.scheduleWindow,
                      deliveryPackage.serviceEngagements,
                    )}
                  </dd>
                </dl>
              </div>
            </ContentPanelBody>
          </ContentPanel>

          <WorkspaceTabs
            value={activeTab}
            onValueChange={(value) => {
              const nextTab = value as PackageWorkspaceTab;
              setActiveTab(nextTab);
              if (page) {
                const nextSearchParams = new URLSearchParams(
                  searchParams.toString(),
                );
                nextSearchParams.set("tab", nextTab);
                router.replace(`${pathname}?${nextSearchParams.toString()}`, {
                  scroll: false,
                });
              }
            }}
          >
            <WorkspaceTabList
              className={cn("mb-5 max-w-full overflow-x-auto")}
              variant="pill"
            >
              <WorkspaceTab value="overview">
                {coordinationComplete ? "Package overview" : "Planning guide"}
              </WorkspaceTab>
              <WorkspaceTab value="budget">Costs & funding</WorkspaceTab>
              <WorkspaceTab value="delivery">Services</WorkspaceTab>
              <WorkspaceTab value="outputs">Work & outputs</WorkspaceTab>
              <WorkspaceTab value="decisions">Decisions</WorkspaceTab>
            </WorkspaceTabList>
            <WorkspaceTabPanel value="overview">
              {coordinationComplete ? (
                <section
                  aria-labelledby="control-package-heading"
                  className="space-y-5"
                >
                  <InlineNotice tone="info" role="status">
                    <Icon name="Info" size={16} />
                    <InlineNoticeTitle>
                      This package is managed in Control
                    </InlineNoticeTitle>
                    <InlineNoticeDescription>
                      The package plan is part of the approved baseline. Use the
                      package tabs to update live work, then review material
                      changes and service risks in Control.
                    </InlineNoticeDescription>
                  </InlineNotice>
                  <ContentPanel className="gap-4">
                    <div className="flex flex-col gap-4 p-0 lg:flex-row lg:items-center lg:justify-between">
                      <ContentPanelHeader className="min-w-0 flex-1 gap-2 p-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <ContentPanelTitle id="control-package-heading">
                            Package condition
                          </ContentPanelTitle>
                          <StatusPill
                            variant={
                              deliveryPackage.health === "BLOCKED"
                                ? "danger"
                                : deliveryPackage.health === "AT_RISK"
                                  ? "warning"
                                  : "success"
                            }
                          >
                            {PACKAGE_HEALTH_LABELS[deliveryPackage.health]}
                          </StatusPill>
                        </div>
                        <ContentPanelDescription>
                          {deliveryPackage.health === "ON_TRACK"
                            ? "No package issue is currently recorded."
                            : deliveryPackage.health === "AT_RISK"
                              ? "One or more package items need attention."
                              : "A package item is blocked. Review the item and its recovery step."}
                        </ContentPanelDescription>
                        {deliveryPackage.healthReason ? (
                          <p className="m-0 text-sm text-foreground">
                            {deliveryPackage.healthReason}
                          </p>
                        ) : null}
                        <PackageConditionIssueList
                          onReview={reviewConditionSignal}
                          signals={deliveryPackage.conditionSignals ?? []}
                        />
                      </ContentPanelHeader>
                      <ContentPanelBody className="flex shrink-0 flex-wrap gap-2 p-0">
                        {deliveryPackage.health === "BLOCKED" ? (
                          <ActionButton
                            type="button"
                            icon={<Icon name="TaskSquare" size={14} />}
                            isLeftIconVisible
                            onClick={() =>
                              primaryConditionSignal
                                ? reviewConditionSignal(primaryConditionSignal)
                                : setActiveTab("outputs")
                            }
                            variant="primary"
                          >
                            {primaryConditionSignal?.severity === "BLOCKED"
                              ? primaryConditionSignal.sourceType === "SERVICE"
                                ? "Review blocked service"
                                : "Review blocked work"
                              : "Review package condition"}
                          </ActionButton>
                        ) : deliveryPackage.health === "AT_RISK" ? (
                          <ActionButton
                            type="button"
                            onClick={() =>
                              primaryConditionSignal
                                ? reviewConditionSignal(primaryConditionSignal)
                                : setActiveTab("delivery")
                            }
                            variant="primary"
                          >
                            {primaryConditionSignal
                              ? `Review ${primaryConditionSource}`
                              : "Review package"}
                          </ActionButton>
                        ) : (
                          <ActionButton
                            type="button"
                            href={`/events/${eventId}/control/centre`}
                            icon={<Icon name="ArrowRight2" size={14} />}
                            isRightIconVisible
                            variant="primary"
                          >
                            Open Control Centre
                          </ActionButton>
                        )}
                        {deliveryPackage.health !== "ON_TRACK" ? (
                          <ActionButton
                            type="button"
                            href={`/events/${eventId}/control/centre`}
                            variant="outline"
                          >
                            Open Control Centre
                          </ActionButton>
                        ) : null}
                        {deliveryPackage.health !== "AT_RISK" ? (
                          <ActionButton
                            type="button"
                            onClick={() => setActiveTab("delivery")}
                            variant="outline"
                          >
                            Review services
                          </ActionButton>
                        ) : null}
                      </ContentPanelBody>
                    </div>
                  </ContentPanel>
                </section>
              ) : (
                <>
                  {deliveryPackage.health !== "ON_TRACK" ? (
                    <InlineNotice
                      tone={
                        deliveryPackage.health === "BLOCKED"
                          ? "danger"
                          : "warning"
                      }
                      role={deliveryPackage.health === "BLOCKED"
                          ? "alert"
                          : "status"}>
                      <Icon
                        name={
                          deliveryPackage.health === "BLOCKED"
                            ? "Danger"
                            : "Warning2"
                        }
                        size={16}
                      />
                      <InlineNoticeTitle>
                        Package condition:{" "}
                        {PACKAGE_HEALTH_LABELS[deliveryPackage.health]}
                      </InlineNoticeTitle>
                      <InlineNoticeDescription>
                        {deliveryPackage.healthReason ??
                          "Review the related package records to resolve this condition."}
                      </InlineNoticeDescription>
                      <PackageConditionIssueList
                        onReview={reviewConditionSignal}
                        signals={deliveryPackage.conditionSignals ?? []}
                      />
                    </InlineNotice>
                  ) : null}
                  <DisclosureGroup
                    collapsible
                    type="single"
                    defaultValue={currentPlanningStep?.title}
                    className="rounded-lg border border-border bg-surface px-5"
                  >
                    {planningSteps.map((step) => {
                      const checks = orderedChecks.filter((check) =>
                        step.codes.includes(check.code),
                      );
                      const pending = checks.filter((check) => !check.complete);
                      return (
                        <DisclosureItem key={step.title} value={step.title}>
                          <DisclosureTrigger>
                            <span className="flex items-center gap-3">
                              <Icon
                                name={
                                  pending.length ? "TaskSquare" : "TickCircle"
                                }
                                className={
                                  pending.length ? undefined : "text-success"
                                }
                                size={16}
                              />
                              {step.title}
                            </span>
                            <span className="ml-auto text-xs text-foreground-muted">
                              {pending.length
                                ? `${pending.length} to resolve`
                                : "Complete"}
                            </span>
                          </DisclosureTrigger>
                          <DisclosureContent>
                            <ul className="divide-y divide-border">
                              {checks.map((check) => {
                                const actionCopy = readinessActionCopy(
                                  check,
                                  canManageCommercials,
                                );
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
                                          ? "Recorded in this package."
                                          : actionCopy.detail}
                                      </p>
                                    </div>
                                    {check.complete ? (
                                      <span className="flex items-center gap-1 text-xs">
                                        <Icon name="TickCircle" size={14} />
                                        Complete
                                      </span>
                                    ) : (
                                      <ActionButton
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                          openReadinessCheck(check.code)
                                        }
                                      >
                                        {check.code === "COST_ESTIMATES"
                                          ? serviceEstimateActionLabel
                                          : (actionCopy.actionLabel ??
                                            actionCopy.label)}
                                      </ActionButton>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          </DisclosureContent>
                        </DisclosureItem>
                      );
                    })}
                  </DisclosureGroup>
                </>
              )}
            </WorkspaceTabPanel>

            <WorkspaceTabPanel value="budget">
              <section className="bg-surface p-5 rounded-xl border">
                <div className={cn("flex items-center justify-between gap-3")}>
                  <div>
                    <h3 className={cn("text-sm font-semibold text-foreground")}>
                      Package budget
                    </h3>
                    <p className="m-0 mt-1 text-xs text-foreground-muted">
                      Funded through{" "}
                      {BUDGET_TREATMENT_LABELS[deliveryPackage.budgetTreatment]}
                    </p>
                  </div>
                  {canManageCommercials && !confirmedPlanLocked ? (
                    <div className={cn("flex flex-wrap gap-2")}>
                      <ActionButton
                        type="button"
                        size="sm"
                        variant="outline"
                        icon={<Icon name="Add" size={12} />}
                        isLeftIconVisible
                        onClick={() => {
                          if (packageBudgetAllocation)
                            setBudgetToEdit(packageBudgetAllocation.id);
                          else setRecordKind("allocation");
                        }}
                      >
                        {packageBudgetAllocation
                          ? "Edit package budget"
                          : "Set package budget"}
                      </ActionButton>
                    </div>
                  ) : null}
                </div>
                {!canManageCommercials || confirmedPlanLocked ? (
                  <p
                    className={cn(
                      "mt-3 rounded-md border border-border bg-surface-subtle/40 px-3 py-2 text-xs",
                    )}
                  >
                    {confirmedPlanLocked
                      ? `${packageLeadName} can reopen this approved package before the allocation can change.`
                      : "You can review this package budget. Allocation and cost changes require Lead Planner or organization commercial authority."}
                  </p>
                ) : null}
                {hasBudgetShortfall ? (
                  <InlineNotice className="mt-4" tone="danger" role="alert">
                    <Icon className="text-danger" name="Danger" size={16} />
                    <InlineNoticeTitle>Package budget is short</InlineNoticeTitle>
                    <InlineNoticeDescription>
                      <span className="block">
                        Service estimates exceed this package’s allocation by{" "}
                        <NumericText>
                          {formatCurrency(budgetShortfallAmount, currency)}
                        </NumericText>
                        .
                      </span>
                      <span className="mt-2 block">
                        {canManageCommercials && !confirmedPlanLocked
                          ? "Increase the allocation or revise the service requirements before continuing procurement."
                          : "Ask the Lead Planner or commercial owner to increase the allocation or revise the service requirements."}
                      </span>
                      {canManageCommercials && !confirmedPlanLocked ? (
                        <ActionButton
                          type="button"
                          className="mt-3"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (packageBudgetAllocation)
                              setBudgetToEdit(packageBudgetAllocation.id);
                            else setRecordKind("allocation");
                          }}
                        >
                          Increase allocation
                        </ActionButton>
                      ) : null}
                    </InlineNoticeDescription>
                  </InlineNotice>
                ) : null}
                <dl className="mt-5 grid gap-5 rounded-lg bg-surface-subtle p-4 lg:grid-cols-[minmax(12rem,0.8fr)_minmax(0,2fr)]">
                  <div>
                    <dt className="text-xs font-medium text-foreground-muted">
                      Package spending limit
                    </dt>
                    <dd className="m-0 mt-1 text-xl font-semibold tracking-tight text-foreground">
                      {packageAllocationAmount > 0 ? (
                        <NumericText>
                          {formatCurrency(packageAllocationAmount, currency)}
                        </NumericText>
                      ) : (
                        "No limit set"
                      )}
                    </dd>
                  </div>

                  <div>
                    <dl className="grid gap-5 sm:grid-cols-2">
                      <div>
                        <dt className="text-xs font-medium text-foreground-muted">
                          Provider estimates
                        </dt>
                        <dd className="m-0 mt-1 text-sm font-medium text-foreground">
                          {deliveryPackage.serviceEngagements.length > 0 ? (
                            <NumericText>
                              {missingEstimateCount > 0
                                ? `${formatCurrency(serviceEstimateTotal, currency)} estimated so far`
                                : formatCurrency(
                                    serviceEstimateTotal,
                                    currency,
                                  )}
                            </NumericText>
                          ) : (
                            "No provider services yet"
                          )}
                        </dd>
                        {missingEstimateCount > 0 ? (
                          <dd className="m-0 mt-1 text-xs text-foreground-muted">
                            {missingEstimateCount}{" "}
                            {missingEstimateCount === 1
                              ? "service needs"
                              : "services need"}{" "}
                            a cost estimate.
                          </dd>
                        ) : null}
                      </div>

                      <div>
                        <dt className="text-xs font-medium text-foreground-muted">
                          Budget remaining
                        </dt>
                        {missingEstimateCount > 0 ? (
                          <>
                            <dd className="m-0 mt-1 text-sm font-medium text-foreground">
                              Not available yet
                            </dd>
                            <dd className="m-0 mt-1 text-xs text-foreground-muted">
                              Add the missing estimate to see what remains.
                            </dd>
                            {canManageDelivery ? (
                              <dd className="m-0 mt-2">
                                <ActionButton
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    setServiceToEdit(
                                      missingEstimateServices[0]!.id,
                                    )
                                  }
                                >
                                  Review missing estimate
                                </ActionButton>
                              </dd>
                            ) : (
                              <dd className="m-0 mt-1 text-xs text-foreground-muted">
                                {confirmedPlanLocked
                                  ? "Ask a Lead Planner to reopen the plan before changing estimates."
                                  : "Ask the package delivery lead to add the missing estimate."}
                              </dd>
                            )}
                          </>
                        ) : hasBudgetShortfall ? (
                          <dd className="m-0 mt-1 text-sm font-medium text-danger">
                            Exceeds the limit
                          </dd>
                        ) : (
                          <dd className="m-0 mt-1 text-sm font-medium text-foreground">
                            <NumericText>
                              {formatCurrency(packageBudgetHeadroom, currency)}
                            </NumericText>
                          </dd>
                        )}
                      </div>
                    </dl>
                  </div>
                </dl>
              </section>
            </WorkspaceTabPanel>

            <WorkspaceTabPanel value="delivery">
              <div className={cn("space-y-5 bg-surface p-5 rounded-xl border")}>
                <section className="mt-10">
                  <div
                    className={cn("flex items-center justify-between gap-3")}
                  >
                    <div>
                      <h3
                        className={cn("text-sm font-semibold text-foreground")}
                      >
                        Provider services
                      </h3>
                      <p className={cn("mt-1 text-xs")}>
                        Define each external requirement, estimate its cost,
                        compare service providers and record the selected
                        agreement.
                      </p>
                    </div>
                    {canManageDelivery ? (
                      <ActionButton
                        type="button"
                        size="sm"
                        variant="primary"
                        icon={<Icon name="Add" size={12} />}
                        isLeftIconVisible
                        onClick={() => setRecordKind("engagement")}
                      >
                        Add required service
                      </ActionButton>
                    ) : null}
                  </div>
                  <RecordTable
                    className="min-w-[800px] table-fixed"
                    containerClassName="mt-4 rounded-lg border-0"
                  >
                    <caption className="sr-only">
                      Provider services for {deliveryPackage.name}
                    </caption>
                    <RecordTableHeader className="bg-surface-subtle">
                      <tr className="hover:bg-surface-subtle">
                        <RecordTableHeading
                          className={
                            confirmedPlanLocked ? "w-[43%]" : "w-[54%]"
                          }
                          scope="col"
                        >
                          Service
                        </RecordTableHeading>
                        <RecordTableHeading className="w-[17%]" scope="col">
                          Estimated cost
                        </RecordTableHeading>
                        <RecordTableHeading className="w-[17%]" scope="col">
                          Coordinator
                        </RecordTableHeading>
                        <RecordTableHeading
                          className={
                            confirmedPlanLocked
                              ? "w-[23%]"
                              : "w-[12%] text-right"
                          }
                          scope="col"
                        >
                          {confirmedPlanLocked ? "Status" : "Actions"}
                        </RecordTableHeading>
                      </tr>
                    </RecordTableHeader>
                    <tbody>
                      {deliveryPackage.serviceEngagements.length === 0 ? (
                        <tr>
                          <RecordTableCell
                            className="py-8 text-center text-foreground-muted"
                            colSpan={4}
                          >
                            No provider services have been added to this
                            package.
                          </RecordTableCell>
                        </tr>
                      ) : (
                        deliveryPackage.serviceEngagements.map((item) => (
                          <tr
                            aria-label={`Open ${item.name} service plan`}
                            className="cursor-pointer focus-visible:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                            key={item.id}
                            onClick={(event) => {
                              if (
                                event.target instanceof Element &&
                                event.target.closest("button, a")
                              ) {
                                return;
                              }
                              router.push(
                                `/events/${eventId}/coordination/services/${item.id}`,
                              );
                            }}
                            onKeyDown={(event) => {
                              if (
                                event.target === event.currentTarget &&
                                (event.key === "Enter" || event.key === " ")
                              ) {
                                event.preventDefault();
                                router.push(
                                  `/events/${eventId}/coordination/services/${item.id}`,
                                );
                              }
                            }}
                            tabIndex={0}
                          >
                            <RecordTableCell className="py-4">
                              <div className="flex min-w-0 items-start gap-3">
                                <Icon
                                  className="mt-0.5 shrink-0 text-foreground-muted"
                                  name="Briefcase"
                                  size={18}
                                />
                                <div className="min-w-0">
                                  <p className="m-0 text-sm font-semibold text-foreground">
                                    {item.name}
                                  </p>
                                </div>
                              </div>
                            </RecordTableCell>
                            <RecordTableCell className="py-4">
                              <NumericText>
                                {item.estimatedAmount === null
                                  ? "Not estimated"
                                  : formatCurrency(
                                      item.estimatedAmount,
                                      currency,
                                    )}
                              </NumericText>
                            </RecordTableCell>
                            <RecordTableCell className="py-4">
                              {item.coordinatorPackageMemberId
                                ? (packageMemberNameById.get(
                                    item.coordinatorPackageMemberId,
                                  ) ?? "Former package member")
                                : "Not assigned"}
                            </RecordTableCell>
                            <RecordTableCell className="py-4">
                              {confirmedPlanLocked ? (
                                <StatusPill
                                  className="h-auto max-w-full whitespace-normal py-1 text-left leading-4"
                                  variant={
                                    item.lifecycleStatus === "CANCELLED"
                                      ? "danger"
                                      : ["ACCEPTED", "CLOSED"].includes(
                                            item.lifecycleStatus,
                                          )
                                        ? "success"
                                        : "secondary"
                                  }
                                >
                                  {serviceStatusLabel(item)}
                                </StatusPill>
                              ) : (
                                <div className="flex items-center justify-end gap-2">
                                  {item.lifecycleStatus !== "CLOSED" &&
                                  item.lifecycleStatus !== "CANCELLED" &&
                                  (canManageDelivery ||
                                    canCancelProviderService) ? (
                                    <ActionMenuRoot>
                                      <ActionMenuTrigger asChild>
                                        <ActionButton
                                          type="button"
                                          aria-label={`Actions for ${item.name}`}
                                          icon={
                                            <Icon
                                              name="MoreHorizontal"
                                              size={16}
                                            />
                                          }
                                          isIconOnly
                                          size="icon"
                                          title={`Actions for ${item.name}`}
                                          variant="ghost"
                                        />
                                      </ActionMenuTrigger>
                                      <ActionMenuContent
                                        align="end"
                                        onClick={(event) =>
                                          event.stopPropagation()
                                        }
                                      >
                                        {canManageDelivery ? (
                                          <ActionMenuItem
                                            onSelect={() =>
                                              setServiceToEdit(item.id)
                                            }
                                          >
                                            <Icon name="Edit" size={14} />
                                            Edit service
                                          </ActionMenuItem>
                                        ) : null}
                                        {canManageDelivery &&
                                        canCancelProviderService ? (
                                          <ActionMenuSeparator />
                                        ) : null}
                                        {canCancelProviderService ? (
                                          <ActionMenuItem
                                            variant="destructive"
                                            onSelect={() =>
                                              setServiceToCancel(item.id)
                                            }
                                          >
                                            <Icon name="Trash" size={14} />
                                            Cancel service
                                          </ActionMenuItem>
                                        ) : null}
                                      </ActionMenuContent>
                                    </ActionMenuRoot>
                                  ) : null}
                                </div>
                              )}
                            </RecordTableCell>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </RecordTable>
                </section>
              </div>
            </WorkspaceTabPanel>

            <WorkspaceTabPanel value="outputs">
              <div className={cn("flex flex-col gap-8")}>
                <section>
                  <div
                    className={cn(
                      "flex flex-wrap items-center justify-between gap-3",
                    )}
                  >
                    <h3 className={cn("text-sm font-semibold text-foreground")}>
                      Tasks
                    </h3>
                    <div className={cn("flex flex-wrap items-center gap-2")}>
                      {deliveryPackage.tasks.length > 0 ? (
                        <ActionMenuRoot>
                          <ActionMenuTrigger asChild>
                            <ActionButton
                              type="button"
                              aria-label="Task view"
                              icon={<Icon name="Element3" size={14} />}
                              isLeftIconVisible
                              size="sm"
                              variant="outline"
                            >
                              View
                            </ActionButton>
                          </ActionMenuTrigger>
                          <ActionMenuContent align="end">
                            <ActionMenuItem
                              onSelect={() => setTasksLayout("cards")}
                            >
                              Cards
                            </ActionMenuItem>
                            <ActionMenuItem
                              onSelect={() => setTasksLayout("table")}
                            >
                              Table
                            </ActionMenuItem>
                          </ActionMenuContent>
                        </ActionMenuRoot>
                      ) : null}
                      {canManageDelivery ? (
                        <ActionButton
                          type="button"
                          size="sm"
                          variant="default"
                          icon={<Icon name="Add" size={12} />}
                          isLeftIconVisible
                          onClick={() => setRecordKind("task")}
                        >
                          Add task
                        </ActionButton>
                      ) : null}
                    </div>
                  </div>
                  {!taskWorkReleased && deliveryPackage.tasks.length > 0 ? (
                    <p className="mt-2 text-xs text-foreground-muted">
                      Task owners are proposed until the Lead Planner approves
                      this package. Their tasks will then appear in My Work.
                    </p>
                  ) : null}
                  {deliveryPackage.tasks.length === 0 ? (
                    <p
                      className={cn("mt-3 text-sm text-foreground-muted")}
                      role="status"
                    >
                      No tasks have been added to this package yet.
                    </p>
                  ) : tasksLayout === "cards" ? (
                    <div
                      className={cn(
                        "mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3",
                      )}
                    >
                      {deliveryPackage.tasks.map((task) => (
                        <ContentPanel
                          className={cn("flex h-full flex-col gap-0 px-4 py-3")}
                          key={task.id}
                        >
                          <div className={cn("flex items-start gap-3")}>
                            <p
                              className={cn(
                                "min-w-0 flex-1 break-words text-sm font-medium leading-5 text-foreground line-clamp-2",
                              )}
                              title={task.title}
                            >
                              {task.title}
                            </p>
                            <div
                              className={cn("flex shrink-0 items-center gap-2")}
                            >
                              {renderTaskActions(task)}
                            </div>
                          </div>
                          <div className={cn("mt-auto pt-4")}>
                            <div className={cn("flex justify-end")}>
                              {renderTaskStatus(task)}
                            </div>
                            <div
                              className={cn(
                                "mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-3 text-xs text-foreground-muted",
                              )}
                            >
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1.5",
                                )}
                              >
                                <Icon name="Profile" size={13} />
                                <span>
                                  {memberName(teamMembers, task.assignedTo)}
                                </span>
                              </span>
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1.5",
                                )}
                              >
                                <Icon name="Calendar" size={13} />
                                <span>
                                  {formatTaskDueDate(task.dueDate) ??
                                    "No due date"}
                                </span>
                              </span>
                            </div>
                          </div>
                          {task.status === "BLOCKED" && task.blockedReason ? (
                            <p className={cn("mt-2 text-xs text-danger")}>
                              Blocked: {task.blockedReason}
                            </p>
                          ) : null}
                        </ContentPanel>
                      ))}
                    </div>
                  ) : (
                    <RecordTable
                      className="min-w-[800px] table-fixed"
                      containerClassName="mt-3 rounded-lg border-border bg-surface"
                    >
                      <caption className="sr-only">
                        Tasks in this package
                      </caption>
                      <RecordTableHeader className="bg-surface-subtle">
                        <tr>
                          <RecordTableHeading
                            className={
                              canManagePackage ? "w-[36%] px-5" : "w-[39%] px-5"
                            }
                            scope="col"
                          >
                            Task
                          </RecordTableHeading>
                          <RecordTableHeading
                            className={
                              canManagePackage ? "w-[17%] px-5" : "w-[20%] px-5"
                            }
                            scope="col"
                          >
                            Assignee
                          </RecordTableHeading>
                          <RecordTableHeading
                            className={
                              canManagePackage ? "w-[16%] px-5" : "w-[18%] px-5"
                            }
                            scope="col"
                          >
                            Due date
                          </RecordTableHeading>
                          <RecordTableHeading
                            className={
                              canManagePackage ? "w-[21%] px-5" : "w-[23%] px-5"
                            }
                            scope="col"
                          >
                            Status
                          </RecordTableHeading>
                          {canManagePackage ? (
                            <RecordTableHeading
                              className="w-[10%] px-5 text-right"
                              scope="col"
                            >
                              Actions
                            </RecordTableHeading>
                          ) : null}
                        </tr>
                      </RecordTableHeader>
                      <tbody>
                        {deliveryPackage.tasks.map((task) => (
                          <tr key={task.id}>
                            <RecordTableCell className="whitespace-normal px-5 py-4 align-middle">
                              <span className="font-medium text-foreground">
                                {task.title}
                              </span>
                              {task.status === "BLOCKED" &&
                              task.blockedReason ? (
                                <p className="mt-1 text-xs text-danger">
                                  Blocked: {task.blockedReason}
                                </p>
                              ) : null}
                            </RecordTableCell>
                            <RecordTableCell className="px-5 py-4 align-middle text-foreground-muted">
                              {memberName(teamMembers, task.assignedTo)}
                            </RecordTableCell>
                            <RecordTableCell className="whitespace-nowrap px-5 py-4 align-middle text-foreground-muted">
                              {formatTaskDueDate(task.dueDate) ?? "No due date"}
                            </RecordTableCell>
                            <RecordTableCell className="px-5 py-4 align-middle">
                              {renderTaskStatus(task, true)}
                            </RecordTableCell>
                            {canManagePackage ? (
                              <RecordTableCell className="px-5 py-4 text-right align-middle">
                                {renderTaskActions(task)}
                              </RecordTableCell>
                            ) : null}
                          </tr>
                        ))}
                      </tbody>
                    </RecordTable>
                  )}
                </section>

                {/*
                  The package's outputs, across every service. The service
                  workspace links here filtered to its own outcomes.
                  `engagementNameById` labels each row with its provider
                  service.
                */}
                <ServiceDeliverablesPanel
                  allowLayoutSwitch
                  defaultLayout="table"
                  canAcceptOutputs={coordinationComplete && canAcceptOutputs}
                  canManageDelivery={canManageDelivery}
                  currentPackageMemberId={
                    coordinationComplete ? currentPackageMemberId : null
                  }
                  deliverables={
                    requestedServiceId
                      ? deliveryPackage.deliverables.filter(
                          (deliverable) =>
                            deliverable.serviceEngagementId ===
                            requestedServiceId,
                        )
                      : deliveryPackage.deliverables
                  }
                  engagementNameById={engagementNameById}
                  heading="Expected deliverables"
                  ownerNameById={packageMemberNameById}
                  ownerOptions={taskAssigneeOptions}
                  pending={deliverablePending}
                  headerAction={
                    canManageDelivery ? (
                      <ActionButton
                        type="button"
                        size="sm"
                        variant="default"
                        icon={<Icon name="Add" size={12} />}
                        isLeftIconVisible
                        onClick={() => {
                          setInitialDeliverableServiceId(
                            requestedServiceId ?? undefined,
                          );
                          setRecordKind("deliverable");
                        }}
                      >
                        Add deliverable
                      </ActionButton>
                    ) : null
                  }
                  onAccept={(deliverable) =>
                    acceptDeliverable.mutate({
                      packageId: deliveryPackage.id,
                      deliverableId: deliverable.id,
                    })
                  }
                  onStartWork={(deliverable) =>
                    startDeliverable.mutate(
                      {
                        packageId: deliveryPackage.id,
                        deliverableId: deliverable.id,
                      },
                      {
                        onSuccess: () => feedback.success("Work started"),
                        onError: (error) =>
                          feedback.error(error, "Unable to start work."),
                      },
                    )
                  }
                  onEdit={(deliverable) => setDeliverableToEdit(deliverable.id)}
                  onRemove={
                    canManageDelivery && !confirmedPlanLocked
                      ? (deliverable) => setDeliverableToRemove(deliverable)
                      : undefined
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
                          feedback.success("Deliverable owner updated"),
                        onError: (error) =>
                          feedback.error(
                            error,
                            "Unable to reassign the deliverable.",
                          ),
                      },
                    )
                  }
                  onRequestChanges={(deliverable) => {
                    setReasonTarget(deliverable);
                    setReasonKind("request-changes");
                  }}
                  onSubmit={(deliverable) =>
                    submitDeliverable.mutate({
                      packageId: deliveryPackage.id,
                      deliverableId: deliverable.id,
                    })
                  }
                  onWaive={(deliverable) => {
                    setReasonTarget(deliverable);
                    setReasonKind("waive");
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
                  <div className={cn("flex justify-end")}>
                    <AcceptPackageFlow
                      deliveryPackage={deliveryPackage}
                      ready={
                        deliveryPackage.readyToAccept &&
                        deliveryPackage.lifecycleStatus !== "ACCEPTED" &&
                        deliveryPackage.lifecycleStatus !== "CLOSED"
                      }
                      onAccept={acceptPackageToAccepted}
                    />
                  </div>
                ) : null}
              </div>
            </WorkspaceTabPanel>
            <WorkspaceTabPanel value="decisions">
              <div className={cn("space-y-5")}>
                {workspace.data?.eventTimezoneConfigured === false ? (
                  <InlineNotice
                    title="Event timezone is missing"
                    tone="warning"
                  >
                    Overdue decision checks and event-start-based automatic
                    acceptance cannot be evaluated safely until a planner sets
                    the event timezone.
                  </InlineNotice>
                ) : null}
                {deliveryPackage.decisions.length > 0 ? (
                  <PackageDecisionsDependenciesPanel
                    eventId={eventId}
                    eventStartDate={eventStart}
                    deliveryPackage={deliveryPackage}
                    canManagePackage={canManagePackage}
                    coordinators={serviceCoordinatorOptions}
                    ownerNameById={packageMemberNameById}
                    packageNameById={
                      new Map(
                        planningPackages.map((item) => [item.id, item.name]),
                      )
                    }
                    showDependencies={false}
                  />
                ) : (
                  <p className={cn("text-sm text-foreground-muted")}>
                    No package decisions have been recorded yet.
                  </p>
                )}
              </div>
            </WorkspaceTabPanel>
          </WorkspaceTabs>
        </div>
      </AppDialog>

      <AppDialog
        description="Set how this package will be delivered and funded. Package status is managed separately."
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <ActionButton
              type="button"
              variant="ghost"
              onClick={() => {
                setSetupDeliveryStrategy(deliveryPackage.deliveryStrategy);
                setSetupBudgetTreatment(deliveryPackage.budgetTreatment);
                setDetailsOpen(false);
              }}
            >
              Cancel
            </ActionButton>
            {canEditPackageSetup ? (
              <ActionButton
                type="button"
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
                        setDetailsOpen(false);
                        feedback.success("Delivery setup saved");
                      },
                      onError: (error) =>
                        feedback.error(error, "Unable to save delivery setup."),
                    },
                  )
                }
              >
                Save changes
              </ActionButton>
            ) : null}
          </div>
        }
        open={detailsOpen}
        title="Delivery setup"
        onOpenChange={(next) => {
          setDetailsOpen(next);
          if (!next) {
            setSetupDeliveryStrategy(deliveryPackage.deliveryStrategy);
            setSetupBudgetTreatment(deliveryPackage.budgetTreatment);
          }
        }}
      >
        <FormControlGroup>
          <FormControl>
            <FormControlLabel>Delivery approach</FormControlLabel>
            <SelectControl
              disabled={!canManagePackage || updateSetup.isPending}
              value={setupDeliveryStrategy}
              onValueChange={(deliveryStrategy) =>
                setSetupDeliveryStrategy(deliveryStrategy as DeliveryStrategy)
              }
            >
              <SelectControlTrigger className={cn("w-full")}>
                <SelectControlValue />
              </SelectControlTrigger>
              <SelectControlContent>
                {Object.entries(DELIVERY_STRATEGY_LABELS).map(
                  ([value, label]) => (
                    <SelectControlItem key={value} value={value}>
                      {label}
                    </SelectControlItem>
                  ),
                )}
              </SelectControlContent>
            </SelectControl>
          </FormControl>
          <FormControl>
            <FormControlLabel>Funding source</FormControlLabel>
            <SelectControl
              disabled={!canManageCommercials || updateSetup.isPending}
              value={setupBudgetTreatment}
              onValueChange={(budgetTreatment) =>
                setSetupBudgetTreatment(
                  budgetTreatment as PackageBudgetTreatment,
                )
              }
            >
              <SelectControlTrigger className={cn("w-full")}>
                <SelectControlValue />
              </SelectControlTrigger>
              <SelectControlContent>
                {Object.entries(BUDGET_TREATMENT_LABELS).map(
                  ([value, label]) => (
                    <SelectControlItem key={value} value={value}>
                      {label}
                    </SelectControlItem>
                  ),
                )}
              </SelectControlContent>
            </SelectControl>
          </FormControl>
        </FormControlGroup>
      </AppDialog>

      <AppDialog
        className={cn("sm:max-w-md")}
        description="Record whether package work is on track, needs attention, or blocked. This does not change the plan or package stage."
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <ActionButton
              type="button"
              variant="ghost"
              onClick={() => setRiskOpen(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="button"
              isDisabled={
                setHealth.isPending ||
                (riskDraft !== "ON_TRACK" && !riskReason.trim())
              }
              isLoading={setHealth.isPending}
              onClick={() =>
                setHealth.mutate(
                  {
                    packageId: deliveryPackage.id,
                    health: riskDraft,
                    reason: riskDraft === "ON_TRACK" ? null : riskReason.trim(),
                  },
                  {
                    onSuccess: () => {
                      setRiskOpen(false);
                      feedback.success("Package condition updated");
                    },
                    onError: (error) =>
                      feedback.error(
                        error,
                        "Unable to update package condition.",
                      ),
                  },
                )
              }
            >
              Save package condition
            </ActionButton>
          </div>
        }
        open={riskOpen}
        title="Update package condition"
        onOpenChange={setRiskOpen}
      >
        <FormControlGroup>
          {hasBlockedTask ? (
            <InlineNotice tone="danger" role="alert">
              <Icon name="Danger" size={16} />
              <InlineNoticeTitle>
                Blocked work still needs resolution
              </InlineNoticeTitle>
              <InlineNoticeDescription>
                This package remains blocked while a task is blocked. Update the
                task status in Work &amp; outputs after the issue is resolved.
              </InlineNoticeDescription>
            </InlineNotice>
          ) : null}
          {!hasBlockedTask && hasChildConditionSignals ? (
            <InlineNotice tone="warning" role="status">
              <Icon name="Warning2" size={16} />
              <InlineNoticeTitle>
                Related package work still needs attention
              </InlineNoticeTitle>
              <InlineNoticeDescription>
                Package condition is calculated from its services, tasks,
                outputs, and decisions. Clearing the reported package condition
                will not clear an issue in those records.
              </InlineNoticeDescription>
            </InlineNotice>
          ) : null}
          <FormControl>
            <FormControlLabel>Package condition</FormControlLabel>
            <SelectControl
              value={riskDraft}
              onValueChange={(health) => setRiskDraft(health as PackageHealth)}
            >
              <SelectControlTrigger className={cn("w-full")}>
                <SelectControlValue />
              </SelectControlTrigger>
              <SelectControlContent>
                <SelectControlItem value="ON_TRACK">On track</SelectControlItem>
                <SelectControlItem value="AT_RISK">
                  Needs attention
                </SelectControlItem>
                <SelectControlItem value="BLOCKED">Blocked</SelectControlItem>
              </SelectControlContent>
            </SelectControl>
          </FormControl>
          {riskDraft !== "ON_TRACK" ? (
            <FormControl>
              <FormControlLabel htmlFor="package-risk-reason">
                {riskDraft === "BLOCKED"
                  ? "Why is this package blocked?"
                  : "Why does this package need attention?"}
              </FormControlLabel>
              <TextAreaInput
                id="package-risk-reason"
                maxLength={1000}
                placeholder="Describe the issue, its impact, and the next recovery step."
                value={riskReason}
                onChange={(event) => setRiskReason(event.target.value)}
              />
              <p className="text-xs text-foreground-muted">
                This explanation is visible to the delivery team and in Control.
              </p>
            </FormControl>
          ) : null}
        </FormControlGroup>
      </AppDialog>

      <AppDialog
        className="sm:max-w-md"
        description={
          readinessAction === "OWNER"
            ? "Choose the planner accountable for this package. The previous owner stays on the delivery team and keeps their assigned tasks, services, and outputs."
            : readinessAction === "DELIVERY_APPROACH"
              ? "Choose how this package will be delivered."
              : "Choose how this package will be funded."
        }
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <ActionButton
              type="button"
              variant="ghost"
              onClick={() => setReadinessAction(null)}
            >
              Cancel
            </ActionButton>
            {readinessAction === "OWNER" && canManagePackageTeam ? (
              <ActionButton
                type="button"
                isDisabled={!readinessOwnerId || addTeamMember.isPending}
                isLoading={addTeamMember.isPending}
                onClick={() =>
                  addTeamMember.mutate(
                    {
                      packageId: deliveryPackage.id,
                      teamMemberId: readinessOwnerId,
                      role: "ACCOUNTABLE",
                      responsibility: "Accountable for the package outcome",
                    },
                    {
                      onSuccess: () => {
                        setReadinessAction(null);
                        feedback.success("Package Lead assigned");
                      },
                      onError: (error) =>
                        feedback.error(error, "Unable to assign the owner."),
                    },
                  )
                }
              >
                {addTeamMember.isPending ? "Saving…" : "Save owner"}
              </ActionButton>
            ) : null}
            {(readinessAction === "DELIVERY_APPROACH" ||
              readinessAction === "BUDGET_TREATMENT") &&
            canManagePackage ? (
              <ActionButton
                type="button"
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
                        setReadinessAction(null);
                        feedback.success(
                          readinessAction === "DELIVERY_APPROACH"
                            ? "Delivery approach updated"
                            : "Budget treatment updated",
                        );
                      },
                      onError: (error) =>
                        feedback.error(
                          error,
                          "Unable to update the package setup.",
                        ),
                    },
                  )
                }
              >
                {updateSetup.isPending ? "Saving…" : "Save"}
              </ActionButton>
            ) : null}
          </div>
        }
        open={
          readinessAction === "OWNER" ||
          readinessAction === "DELIVERY_APPROACH" ||
          readinessAction === "BUDGET_TREATMENT"
        }
        title={
          readinessAction === "OWNER"
            ? "Assign Package Lead"
            : readinessAction === "DELIVERY_APPROACH"
              ? "Confirm delivery approach"
              : "Confirm budget treatment"
        }
        onOpenChange={(next) => {
          if (!next) setReadinessAction(null);
        }}
      >
        {readinessAction === "OWNER" ? (
          <FormControl>
            <FormControlLabel>Package Lead</FormControlLabel>
            <SelectControl
              disabled={!canManagePackageTeam || addTeamMember.isPending}
              value={readinessOwnerId}
              onValueChange={setReadinessOwnerId}
            >
              <SelectControlTrigger className={cn("w-full")}>
                <SelectControlValue placeholder="Choose from the event team" />
              </SelectControlTrigger>
              <SelectControlContent>
                {teamMembers.map((member) => (
                  <SelectControlItem key={member.id} value={member.id}>
                    {member.name}
                  </SelectControlItem>
                ))}
              </SelectControlContent>
            </SelectControl>
          </FormControl>
        ) : readinessAction === "DELIVERY_APPROACH" ? (
          <FormControl>
            <FormControlLabel>Delivery approach</FormControlLabel>
            <SelectControl
              disabled={!canManagePackage || updateSetup.isPending}
              value={readinessDeliveryStrategy}
              onValueChange={(value) =>
                setReadinessDeliveryStrategy(value as DeliveryStrategy)
              }
            >
              <SelectControlTrigger className={cn("w-full")}>
                <SelectControlValue />
              </SelectControlTrigger>
              <SelectControlContent>
                {Object.entries(DELIVERY_STRATEGY_LABELS).map(
                  ([value, label]) => (
                    <SelectControlItem key={value} value={value}>
                      {label}
                    </SelectControlItem>
                  ),
                )}
              </SelectControlContent>
            </SelectControl>
          </FormControl>
        ) : (
          <FormControl>
            <FormControlLabel>Budget treatment</FormControlLabel>
            <SelectControl
              disabled={!canManagePackage || updateSetup.isPending}
              value={readinessBudgetTreatment}
              onValueChange={(value) =>
                setReadinessBudgetTreatment(value as PackageBudgetTreatment)
              }
            >
              <SelectControlTrigger className={cn("w-full")}>
                <SelectControlValue />
              </SelectControlTrigger>
              <SelectControlContent>
                {Object.entries(BUDGET_TREATMENT_LABELS).map(
                  ([value, label]) => (
                    <SelectControlItem key={value} value={value}>
                      {label}
                    </SelectControlItem>
                  ),
                )}
              </SelectControlContent>
            </SelectControl>
          </FormControl>
        )}
      </AppDialog>

      <AppDialog
        className="sm:max-w-lg"
        description="Choose who will prepare each accepted output."
        footer={
          <div className={cn("flex justify-end")}>
            <ActionButton
              type="button"
              onClick={() => setReadinessAction(null)}
            >
              Done
            </ActionButton>
          </div>
        }
        open={readinessAction === "OUTPUT_OWNER"}
        title="Assign output preparation"
        onOpenChange={(next) => {
          if (!next) setReadinessAction(null);
        }}
      >
        {deliveryPackage.deliverables.length ? (
          <FormControlGroup>
            {deliveryPackage.deliverables.map((deliverable) => {
              const terminal =
                deliverable.status === "ACCEPTED" ||
                deliverable.status === "WAIVED";
              return (
                <FormControl key={deliverable.id}>
                  <FormControlLabel>{deliverable.name}</FormControlLabel>
                  <SelectControl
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
                            feedback.success("Output owner updated"),
                          onError: (error) =>
                            feedback.error(
                              error,
                              "Unable to assign the output owner.",
                            ),
                        },
                      )
                    }
                  >
                    <SelectControlTrigger className={cn("w-full")}>
                      <SelectControlValue placeholder="Select a package member" />
                    </SelectControlTrigger>
                    <SelectControlContent>
                      {taskAssigneeOptions.map((option) => (
                        <SelectControlItem
                          key={option.packageMemberId}
                          value={option.packageMemberId}
                        >
                          {option.name}
                        </SelectControlItem>
                      ))}
                    </SelectControlContent>
                  </SelectControl>
                </FormControl>
              );
            })}
          </FormControlGroup>
        ) : (
          <div className={cn("space-y-4")}>
            <p className={cn("text-sm text-foreground-muted")}>
              Define an accepted output before assigning its preparation.
            </p>
            {canManageDelivery ? (
              <ActionButton
                type="button"
                onClick={() => {
                  setReadinessAction(null);
                  setInitialDeliverableServiceId(undefined);
                  setRecordKind("deliverable");
                }}
              >
                Add package-level deliverable
              </ActionButton>
            ) : null}
          </div>
        )}
      </AppDialog>

      <AppDialog
        className="sm:max-w-lg"
        description="Choose the package lead responsible for each provider service."
        footer={
          <div className={cn("flex justify-end")}>
            <ActionButton
              type="button"
              onClick={() => setReadinessAction(null)}
            >
              Done
            </ActionButton>
          </div>
        }
        open={readinessAction === "PROVIDER_COORDINATION"}
        title="Assign provider coordination"
        onOpenChange={(next) => {
          if (!next) setReadinessAction(null);
        }}
      >
        {deliveryPackage.serviceEngagements.length ? (
          <FormControlGroup>
            {deliveryPackage.serviceEngagements.map((engagement) => (
              <FormControl key={engagement.id}>
                <FormControlLabel>{engagement.name}</FormControlLabel>
                <SelectControl
                  disabled={
                    !canManageDelivery ||
                    engagement.lifecycleStatus === "CLOSED" ||
                    engagement.lifecycleStatus === "CANCELLED" ||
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
                          feedback.success("Service coordinator updated"),
                        onError: (error) =>
                          feedback.error(
                            error,
                            "Unable to assign the service coordinator.",
                          ),
                      },
                    )
                  }
                >
                  <SelectControlTrigger className={cn("w-full")}>
                    <SelectControlValue placeholder="Select a coordinator" />
                  </SelectControlTrigger>
                  <SelectControlContent>
                    {serviceCoordinatorOptions.map((option) => (
                      <SelectControlItem
                        key={option.packageMemberId}
                        value={option.packageMemberId}
                      >
                        {option.name}
                      </SelectControlItem>
                    ))}
                  </SelectControlContent>
                </SelectControl>
              </FormControl>
            ))}
          </FormControlGroup>
        ) : (
          <div className={cn("space-y-4")}>
            <p className={cn("text-sm text-foreground-muted")}>
              Add a provider service before assigning its coordinator.
            </p>
            {canManageDelivery ? (
              <ActionButton
                type="button"
                onClick={() => {
                  setReadinessAction(null);
                  setRecordKind("engagement");
                }}
              >
                Add required service
              </ActionButton>
            ) : null}
          </div>
        )}
      </AppDialog>

      <AppDialog
        description="Set the preparation dates for this package. Services, tasks, and outputs must be ready within this window, which ends before the event."
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <ActionButton
              type="button"
              variant="ghost"
              onClick={() => {
                setTargetStartDate(deliveryPackage.targetStartDate ?? "");
                setTargetEndDate(deliveryPackage.targetEndDate ?? "");
                setTargetDatesOpen(false);
              }}
            >
              {canManagePackage ? "Cancel" : "Done"}
            </ActionButton>
            {canManagePackage ? (
              <ActionButton
                type="button"
                isDisabled={
                  !hasUnsavedTargetDates ||
                  !targetStartDate ||
                  !targetEndDate ||
                  schedule.isPending ||
                  readinessWindowCrossesEvent ||
                  !eventStart ||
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
                    },
                    {
                      onSuccess: () => {
                        setTargetDatesOpen(false);
                        feedback.success("Package readiness window updated");
                      },
                      onError: (error) =>
                        feedback.error(
                          error,
                          "Unable to save package schedule.",
                        ),
                    },
                  )
                }
              >
                {schedule.isPending ? "Saving schedule…" : "Save schedule"}
              </ActionButton>
            ) : null}
          </div>
        }
        open={targetDatesOpen}
        title="Package readiness window"
        onOpenChange={(next) => {
          setTargetDatesOpen(next);
          if (!next) {
            setTargetStartDate(deliveryPackage.targetStartDate ?? "");
            setTargetEndDate(deliveryPackage.targetEndDate ?? "");
          }
        }}
      >
        <FormControlGroup className={cn("gap-4")}>
          <FormControl>
            <FormControlLabel>Preparation starts</FormControlLabel>
            <DatePicker
              className={cn("w-full border-border bg-surface")}
              disabled={!canManagePackage}
              maxDate={latestReadyDate}
              onChange={setTargetStartDate}
              placeholder="Select start date"
              value={targetStartDate}
            />
          </FormControl>
          <FormControl>
            <FormControlLabel>Ready by</FormControlLabel>
            <DatePicker
              className={cn("w-full border-border bg-surface")}
              disabled={!canManagePackage}
              maxDate={latestReadyDate}
              onChange={setTargetEndDate}
              placeholder="Select end date"
              value={targetEndDate}
            />
          </FormControl>
          {!eventStart ? (
            <InlineNotice title="Add the event start date first" tone="warning">
              Package and service arrangements need a readiness deadline before
              the event begins.
            </InlineNotice>
          ) : readinessWindowCrossesEvent ? (
            <InlineNotice
              title="Ready-by date must be before the event"
              tone="warning"
            >
              Choose a ready-by date before {formatEventWindowDate(eventStart)}.
              Service dates may be earlier, but every service must fit inside
              the package window and be ready before the event begins.
            </InlineNotice>
          ) : null}
        </FormControlGroup>
      </AppDialog>

      <AddPackageRecordDialog
        eventId={eventId}
        eventStartDate={eventStart}
        packagePreparationStartDate={deliveryPackage.targetStartDate}
        packageReadyByDate={deliveryPackage.targetEndDate}
        kind={
          recordKind === "allocation" || recordKind === "ledger"
            ? canManageCommercials && !confirmedPlanLocked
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
        initialServiceEngagementId={initialDeliverableServiceId}
        serviceCoordinators={serviceCoordinatorOptions}
        taskAssignees={taskAssigneeOptions}
        onChangeKind={setRecordKind}
        onOpenChange={(next) => {
          if (!next) {
            setRecordKind(null);
            setInitialDeliverableServiceId(undefined);
          }
        }}
      />
      <EditPackageTaskDialog
        eventId={eventId}
        eventStartDate={eventStart}
        packagePreparationStartDate={deliveryPackage.targetStartDate}
        packageReadyByDate={deliveryPackage.targetEndDate}
        open={Boolean(taskToEdit)}
        onOpenChange={(next) => {
          if (!next) setTaskToEdit(null);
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
            <ActionButton
              type="button"
              variant="ghost"
              onClick={() => {
                setTaskToBlock(null);
                setBlockedReason("");
              }}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="button"
              isDisabled={updateTask.isPending || !blockedReason.trim()}
              isLoading={updateTask.isPending}
              variant="primary"
              onClick={() => {
                if (taskToBlock && blockedReason.trim()) {
                  updateTaskStatus(
                    taskToBlock,
                    "BLOCKED",
                    blockedReason.trim(),
                  );
                }
              }}
            >
              {updateTask.isPending ? "Saving…" : "Block task"}
            </ActionButton>
          </div>
        }
        open={taskToBlock !== null}
        title="Why is this task blocked?"
        onOpenChange={(next) => {
          if (!next) {
            setTaskToBlock(null);
            setBlockedReason("");
          }
        }}
      >
        <FormControl>
          <p className="text-sm text-foreground-muted">
            Explain what is stopping delivery and what decision is needed.
          </p>
          <FormControlLabel htmlFor="package-task-blocked-reason">
            Blocking reason
          </FormControlLabel>
          <TextAreaInput
            id="package-task-blocked-reason"
            placeholder="Describe the blocker and the next action needed."
            value={blockedReason}
            onChange={(event) => setBlockedReason(event.target.value)}
          />
        </FormControl>
      </AppDialog>
      <EditPackageDeliverableDialog
        deliverable={
          deliveryPackage.deliverables.find(
            (item) => item.id === deliverableToEdit,
          ) ?? null
        }
        eventId={eventId}
        eventStartDate={eventStart}
        ownerOptions={taskAssigneeOptions}
        packageId={deliveryPackage.id}
        packagePreparationStartDate={deliveryPackage.targetStartDate}
        packageReadyByDate={deliveryPackage.targetEndDate}
        serviceReadyByDate={
          deliveryPackage.serviceEngagements.find(
            (service) =>
              service.id ===
              deliveryPackage.deliverables.find(
                (item) => item.id === deliverableToEdit,
              )?.serviceEngagementId,
          )?.targetDeliveryDate
        }
        onOpenChange={(next) => {
          if (!next) setDeliverableToEdit(null);
        }}
      />
      <ConfirmDialog
        confirmLabel="Remove deliverable"
        description={
          deliverableToRemove
            ? `Remove “${deliverableToRemove.name}” from this package? This is only available before work starts.`
            : undefined
        }
        destructive
        isPending={removeDeliverable.isPending}
        onConfirm={() => {
          if (!deliverableToRemove) return;
          removeDeliverable.mutate(
            {
              packageId: deliveryPackage.id,
              deliverableId: deliverableToRemove.id,
            },
            {
              onSuccess: () => {
                feedback.success("Deliverable removed");
                setDeliverableToRemove(null);
              },
              onError: (error) =>
                feedback.error(error, "Unable to remove the deliverable."),
            },
          );
        }}
        onOpenChange={(open) => {
          if (!open && !removeDeliverable.isPending) {
            setDeliverableToRemove(null);
          }
        }}
        open={deliverableToRemove !== null}
        pendingLabel="Removing…"
        title="Remove this deliverable?"
      />
      {/* Shared reason capture for the request-changes / waive decisions. */}
      <DeliverableReasonDialog
        deliverableName={reasonTarget?.name ?? null}
        kind={reasonKind}
        pending={requestChanges.isPending || waiveDeliverable.isPending}
        onConfirm={confirmDeliverableReason}
        onOpenChange={(open) => {
          if (!open) {
            setReasonKind(null);
            setReasonTarget(null);
          }
        }}
      />
      <AppDialog
        open={reviewChangesOpen}
        onOpenChange={setReviewChangesOpen}
        title="Return package for changes"
        description="Tell the Package Lead exactly what must change before they submit the package again."
        footer={
          <div className="flex justify-end gap-2">
            <ActionButton
              type="button"
              onClick={() => setReviewChangesOpen(false)}
              variant="ghost"
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="button"
              isDisabled={!reviewNote.trim() || transition.isPending}
              isLoading={transition.isPending}
              onClick={() =>
                transition.mutate(
                  {
                    packageId: deliveryPackage.id,
                    status: "DRAFT",
                    note: reviewNote.trim(),
                  },
                  {
                    onSuccess: () => {
                      setReviewChangesOpen(false);
                      setReviewNote("");
                      feedback.success("Changes sent to the Package Lead");
                    },
                    onError: (error) =>
                      feedback.error(error, "Unable to return the package."),
                  },
                )
              }
            >
              Send required changes
            </ActionButton>
          </div>
        }
      >
        <FormControl>
          <FormControlLabel htmlFor="package-review-note">
            Required changes
          </FormControlLabel>
          <TextAreaInput
            id="package-review-note"
            autoFocus
            maxLength={2000}
            placeholder="Example: Confirm the venue access date and update the service estimate."
            value={reviewNote}
            onChange={(event) => setReviewNote(event.target.value)}
          />
          <p className="m-0 text-xs text-foreground-muted">
            The Package Lead will receive this message with a direct link to the
            package.
          </p>
        </FormControl>
      </AppDialog>
      <AppDialog
        open={reopenPlanOpen}
        onOpenChange={setReopenPlanOpen}
        title="Reopen package for editing?"
        description="The approved plan will return to draft and unlock package planning. After making changes, submit it to the Lead Planner for approval again."
        footer={
          <div className="flex justify-end gap-2">
            <ActionButton
              type="button"
              variant="ghost"
              onClick={() => setReopenPlanOpen(false)}
            >
              Keep package locked
            </ActionButton>
            <ActionButton
              type="button"
              isDisabled={transition.isPending}
              isLoading={transition.isPending}
              onClick={() =>
                transition.mutate(
                  {
                    packageId: deliveryPackage.id,
                    status: "DRAFT",
                  },
                  {
                    onSuccess: () => {
                      setReopenPlanOpen(false);
                      feedback.success("Package reopened for editing");
                    },
                    onError: (error) =>
                      feedback.error(error, "Unable to reopen the package."),
                  },
                )
              }
            >
              Reopen package
            </ActionButton>
          </div>
        }
      />
      {canManageCommercials && !confirmedPlanLocked ? (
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
            if (!next) setBudgetToEdit(null);
          }}
        />
      ) : null}
      {canManageDelivery ? (
        <EditProviderServiceDialog
          coordinators={serviceCoordinatorOptions}
          currentPackageMemberId={currentPackageMemberId}
          deliverables={deliveryPackage.deliverables}
          engagement={
            deliveryPackage.serviceEngagements.find(
              (item) => item.id === serviceToEdit,
            ) ?? null
          }
          eventId={eventId}
          eventStartDate={eventStart}
          ownerOptions={taskAssigneeOptions}
          packageId={deliveryPackage.id}
          packagePreparationStartDate={deliveryPackage.targetStartDate}
          packageReadyByDate={deliveryPackage.targetEndDate}
          onOpenChange={(next) => {
            if (!next) setServiceToEdit(null);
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
            )?.name ?? "provider service"
          }
          onOpenChange={(next) => {
            if (!next) setServiceToCancel(null);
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
            onOpenChange(false);
            onPackageRemoved?.(action, deliveryPackage.name);
          }}
          onOpenChange={setRemovalOpen}
        />
      ) : null}
    </>
  );
}
