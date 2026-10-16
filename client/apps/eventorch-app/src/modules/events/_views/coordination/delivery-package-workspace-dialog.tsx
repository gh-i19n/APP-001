"use client";

import { cn, formatCurrency } from "@eventorch/ui/lib/utils";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { ConfirmDialog } from "@eventorch/ui/components/confirm-dialog";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@eventorch/ui/components/accordion";
import {
  Alert,
  AlertTitle,
  AlertDescription,
} from "@eventorch/ui/components/alert";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { Badge } from "@eventorch/ui/components/badge";
import { Checkbox } from "@eventorch/ui/components/checkbox";
import { Button } from "@eventorch/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@eventorch/ui/components/dialog";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eventorch/ui/components/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import { Field, FieldGroup, FieldLabel } from "@eventorch/ui/components/field";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { Textarea } from "@eventorch/ui/components/textarea";
import { MainButton } from "@eventorch/ui/lib/button/index";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@eventorch/ui/components/tabs";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@eventorch/ui/components/toggle-group";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eventorch/ui/components/table";
import { DatePicker } from "@eventorch/ui/lib/inputs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "@/lib/session";
import { feedback } from "@/lib/tools/feedback";
import {
  useEventAuthorization,
  useStageReadiness,
} from "../../hooks/use-planner-event";
import { useUpdateTask } from "../../hooks/use-collaboration";
import { canEventAction, canPackage } from "../../lib/event-authorization";
import {
  useAddPackageTeamMemberMutation,
  useAcceptPackageDeliverableMutation,
  useAssignPackageEngagementCoordinatorMutation,
  useCoordinationCommercialWorkspace,
  useCoordinationCommercialPackageWorkspace,
  useCreatePackageDependencyMutation,
  useAssignPackageDependencyOwnerMutation,
  useCreateServiceDependencyMutation,
  useAssignPackageDeliverableOwnerMutation,
  useRequestPackageDeliverableChangesMutation,
  useRemovePackageDeliverableMutation,
  useSetDeliveryPackageHealthMutation,
  useSetPackageDependencyStatusMutation,
  useSetServiceDependencyStatusMutation,
  useUpdateDeliveryPackageSetupMutation,
  useSubmitPackageDeliverableMutation,
  useStartPackageDeliverableMutation,
  useTransitionDeliveryPackageMutation,
  useScheduleDeliveryPackageMutation,
  useWaivePackageDeliverableMutation,
} from "../../hooks/use-corporate-plan";
import type { EventTeamMemberResponse } from "../../types/corporate-planning";
import type {
  DeliveryPackage,
  DeliveryStrategy,
  PackageBudgetTreatment,
  PackageDeliverable,
  PackageTask,
  PackageHealth,
  PackageScheduleWindow,
} from "../../types/coordination-commercial";
import { AcceptPackageFlow } from "./accept-package-flow";
import { PackageDecisionsDependenciesPanel } from "./package-decisions-dependencies-panel";
import {
  AddPackageRecordDialog,
  type PackageRecordKind,
} from "./add-package-record-dialog";
import {
  DeliverableReasonDialog,
  type DeliverableReasonKind,
} from "./rfp-builder/deliverable-reason-dialog";
import { ServiceDeliverablesPanel } from "./rfp-builder/service-deliverables-panel";
import {
  BUDGET_TREATMENT_LABELS,
  DELIVERY_STRATEGY_LABELS,
  PACKAGE_HEALTH_LABELS,
  PACKAGE_SCHEDULE_WINDOW_LABELS,
  serviceStatusLabel,
} from "./planner-language";
import { CancelProviderServiceDialog } from "./cancel-provider-service-dialog";
import { EditPackageBudgetDialog } from "./edit-package-budget-dialog";
import { EditProviderServiceDialog } from "./edit-provider-service-dialog";
import { RemoveDeliveryPackageDialog } from "./remove-delivery-package-dialog";
import { PackageTeamPanel } from "./package-team-panel";
import { EditPackageTaskDialog } from "./edit-package-task-dialog";
import { EditPackageDeliverableDialog } from "./edit-package-deliverable-dialog";
import {
  packageExecutionOwners,
  packageServiceCoordinators,
} from "./package-team-options";
import {
  formatEventWindowDate,
  readinessActionCopy,
  needsCommercialAgreement,
  type PackageReadinessCheck,
  type PackageReadinessCode,
} from "./package-readiness-action";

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
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

type PackageWorkspaceTab =
  | "overview"
  | "budget"
  | "delivery"
  | "outputs"
  | "dependencies";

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
      ? "dependencies"
      : requestedTab === "budget" ||
          requestedTab === "delivery" ||
          requestedTab === "outputs" ||
          requestedTab === "dependencies"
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
  const createPackageDependency = useCreatePackageDependencyMutation(eventId);
  const assignPackageDependencyOwner =
    useAssignPackageDependencyOwnerMutation(eventId);
  const createServiceDependency = useCreateServiceDependencyMutation(eventId);
  const setPackageDependencyStatus =
    useSetPackageDependencyStatusMutation(eventId);
  const setServiceDependencyStatus =
    useSetServiceDependencyStatusMutation(eventId);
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
  const [recordKind, setRecordKind] = useState<PackageRecordKind | null>(null);
  const [initialDeliverableServiceId, setInitialDeliverableServiceId] =
    useState<string | undefined>(requestedServiceId ?? undefined);
  const [taskToEdit, setTaskToEdit] = useState<string | null>(null);
  const [tasksLayout, setTasksLayout] = useState<"cards" | "table">("cards");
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
  const [packageDependencyOpen, setPackageDependencyOpen] = useState(false);
  const [serviceDependencyOpen, setServiceDependencyOpen] = useState(false);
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
  const [dependencyPredecessorId, setDependencyPredecessorId] = useState("");
  const [packageDependencyBlocking, setPackageDependencyBlocking] = useState(true);
  const [dependencyReason, setDependencyReason] = useState("");
  const [servicePredecessorId, setServicePredecessorId] = useState("");
  const [serviceSuccessorId, setServiceSuccessorId] = useState("");
  const [serviceDependencyReason, setServiceDependencyReason] = useState("");
  const [serviceDependencyBlocking, setServiceDependencyBlocking] = useState(true);
  const [targetStartDate, setTargetStartDate] = useState(
    deliveryPackage.targetStartDate ?? "",
  );
  const [targetEndDate, setTargetEndDate] = useState(
    deliveryPackage.targetEndDate ?? "",
  );
  const [scheduleWindow, setScheduleWindow] = useState<PackageScheduleWindow>(
    deliveryPackage.scheduleWindow,
  );

  useEffect(() => {
    const requestedTab = new URLSearchParams(window.location.search).get("tab");
    if (
      requestedTab === "overview" ||
      requestedTab === "budget" ||
      requestedTab === "delivery" ||
      requestedTab === "outputs" ||
      requestedTab === "dependencies" ||
      requestedTab === "decisions"
    ) {
      setActiveTab(
        requestedTab === "decisions" ? "dependencies" : requestedTab,
      );
    }
  }, []);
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
    targetEndDate !== (deliveryPackage.targetEndDate ?? "") ||
    scheduleWindow !== deliveryPackage.scheduleWindow;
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
  const dependencyPackageUnavailable = ["CLOSED", "CANCELLED"]
    .includes(deliveryPackage.lifecycleStatus);
  const canManageCrossPackageDependencies = !dependencyPackageUnavailable && canEventAction(
    authorizationSnapshot,
    "MANAGE_DEPENDENCIES",
  );
  const dependencyPackageLocked = ["READY", "ACTIVE", "DELIVERED", "ACCEPTED"]
    .includes(deliveryPackage.lifecycleStatus);
  const canManageServiceDependencies = !dependencyPackageUnavailable &&
    (canManageCrossPackageDependencies || (!dependencyPackageLocked && canManagePackage));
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
  const coordinationComplete = coordinationStage.data?.status === "COMPLETE";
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
      codes: ["DELIVERY_APPROACH", "TARGET_DATE", "OUTPUT", "PROVIDER"],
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
  const serviceDependencies = workspace.data?.serviceDependencies ?? [];
  const packageDependencies = deliveryPackage.dependencies.filter(
    (dependency) =>
      dependency.predecessorPackageId === deliveryPackage.id ||
      dependency.successorPackageId === deliveryPackage.id,
  );
  const packageServices = deliveryPackage.serviceEngagements;
  const packageServiceDependencies = serviceDependencies.filter((dependency) =>
    packageServices.some(
      (service) =>
        service.id === dependency.predecessorServiceId ||
        service.id === dependency.successorServiceId,
    ),
  );
  const planningServices = planningPackages.flatMap((item) => {
    const services =
      "services" in item ? item.services : item.serviceEngagements;
    return services.map((service) => ({
      ...service,
      packageId: item.id,
      packageName: item.name,
    }));
  });
  const selectedDependencyTouchesPackage = planningServices.some(
    (service) =>
      service.packageId === deliveryPackage.id &&
      (service.id === servicePredecessorId ||
        service.id === serviceSuccessorId),
  );
  const serviceDependencyOptions = canManageCrossPackageDependencies
    ? planningServices
    : planningServices.filter(
        (service) => service.packageId === deliveryPackage.id,
      );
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
    if ((taskWorkReleased && canExecuteTask) || (!taskWorkReleased && canPrepareTask)) {
      return (
        <Select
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
          <SelectTrigger
            className={cn(
              "h-8! min-w-0 px-2 text-xs",
              inTable ? "w-full max-w-40" : "w-40",
            )}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="OPEN">Open</SelectItem>
            <SelectItem value="IN_PROGRESS">In progress</SelectItem>
            <SelectItem value="BLOCKED">Blocked</SelectItem>
            <SelectItem value="DONE">Complete</SelectItem>
          </SelectContent>
        </Select>
      );
    }

    if (!taskWorkReleased) {
      return <Badge variant="info">Planned</Badge>;
    }

    return (
      <Badge
        variant={
          task.status === "DONE"
            ? "successOutline"
            : task.status === "BLOCKED"
              ? "dangerOutline"
              : "warningOutline"
        }
      >
        {task.status.replaceAll("_", " ").toLowerCase()}
      </Badge>
    );
  }

  function renderTaskActions(task: PackageTask) {
    if (!canManagePackage) return null;

    return (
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
        <DropdownMenuContent className="p-0" align="end">
          <DropdownMenuItem
            className="text-xs"
            onSelect={() => setTaskToEdit(task.id)}
          >
            <Icon name="Edit" className="size-3" />
            Edit task
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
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
    if (code === "DECISIONS" || code === "DEPENDENCIES") {
      setActiveTab("dependencies");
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
          <Card
            className={cn("gap-0 border-0 bg-transparent p-0 py-0 shadow-none")}
          >
            <CardHeader className={cn("px-0 py-0")}>
              <CardTitle className={cn("flex items-center gap-2")}>
                <Icon name="Briefcase" size={16} />
                Package summary
              </CardTitle>
              <CardDescription className={cn("max-w-3xl text-xs")}>
                {deliveryPackage.scope}
              </CardDescription>
              <CardAction className={cn("flex items-center gap-2")}>
                <Badge
                  variant={
                    deliveryPackage.health === "BLOCKED"
                      ? "danger"
                      : deliveryPackage.health === "AT_RISK"
                        ? "warning"
                        : "success"
                  }
                >
                  {PACKAGE_HEALTH_LABELS[deliveryPackage.health]}
                </Badge>
                {canEditPackageSetup || canRemovePackage ? (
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
                      {canEditPackageSetup ? (
                        <DropdownMenuItem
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
                      {confirmedPlanLocked && canGovernPackageLifecycle ? (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onSelect={() => setReopenPlanOpen(true)}
                          >
                            <Icon name="Edit" size={14} />
                            Reopen confirmed plan
                          </DropdownMenuItem>
                        </>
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
                              ? "Delete draft"
                              : "Cancel package"}
                          </DropdownMenuItem>
                        </>
                      ) : null}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </CardAction>
            </CardHeader>

            <div className={cn("space-y-5 py-5")}>
              {confirmedPlanLocked ? (
                <InlineNotice
                  icon={<Icon name="Info" size={16} />}
                  title="This package is part of the approved plan"
                  tone="info"
                >
                  <span className="text-info-blue">
                    Changes are locked to keep the event plan consistent. A Lead
                    Planner can reopen this package if it needs an update.
                  </span>
                </InlineNotice>
              ) : deliveryPackage.lifecycleStatus === "DRAFT" &&
                !deliveryPackage.submissionReadiness &&
                !hasReviewFeedback ? (
                <InlineNotice
                  icon={<Icon name="Warning2" size={16} />}
                  title="Submission readiness is unavailable"
                  tone="warning"
                  actions={
                    <MainButton
                      onClick={() => void workspace.refetch()}
                      size="sm"
                      variant="outline"
                    >
                      Try again
                    </MainButton>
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
                  icon={
                    <Icon
                      name={blockedOnCommercialAgreement ? "Wallet" : "Clock"}
                      size={16}
                    />
                  }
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
                  icon={
                    <Icon
                      name={
                        hasReviewFeedback || nextReadinessCheck
                          ? "Warning2"
                          : "Info"
                      }
                      size={16}
                    />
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
                    hasReviewFeedback || nextReadinessCheck
                      ? "warning"
                      : "info"
                  }
                  actions={
                    nextReadinessCheck ? (
                      <MainButton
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
                      </MainButton>
                    ) : coordinationComplete ? (
                      <MainButton
                        href={`/events/${eventId}/control/centre`}
                        variant="outline"
                      >
                        Open Control Centre
                      </MainButton>
                    ) : deliveryPackage.lifecycleStatus === "DRAFT" &&
                      deliveryPackage.submissionReadiness?.readyToSubmit &&
                      canSubmitPackageForReview ? (
                      <MainButton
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
                      </MainButton>
                    ) : deliveryPackage.lifecycleStatus === "PLANNED" &&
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
                        </MainButton>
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
            <CardContent className={cn("px-0 pt-0")}>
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
                      Target window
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
                      Schedule
                    </dt>
                  </div>
                  <dd
                    className={cn(
                      "mt-6 wrap-break-word text-base font-semibold tracking-tight text-foreground",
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
            <TabsList
              className={cn("mb-5 max-w-full overflow-x-auto")}
              variant="pill"
            >
              <TabsTrigger value="overview">
                {coordinationComplete ? "Package overview" : "Planning guide"}
              </TabsTrigger>
              <TabsTrigger value="budget">Costs & funding</TabsTrigger>
              <TabsTrigger value="delivery">Services</TabsTrigger>
              <TabsTrigger value="outputs">Work & outputs</TabsTrigger>
              <TabsTrigger value="dependencies">Dependencies</TabsTrigger>
            </TabsList>
            <TabsContent value="overview">
              {coordinationComplete ? (
                <section
                  aria-labelledby="control-package-heading"
                  className="space-y-5"
                >
                  <Alert variant="info" role="status">
                    <Icon name="Info" size={16} />
                    <AlertTitle>This package is managed in Control</AlertTitle>
                    <AlertDescription>
                      The package plan is part of the approved baseline. Use the
                      package tabs to update live work, then review material
                      changes and service risks in Control.
                    </AlertDescription>
                  </Alert>
                  <Card className="gap-4">
                    <div className="flex flex-col gap-4 p-0 lg:flex-row lg:items-center lg:justify-between">
                      <CardHeader className="min-w-0 flex-1 gap-2 p-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <CardTitle id="control-package-heading">
                            Current delivery status
                          </CardTitle>
                          <Badge
                            variant={
                              deliveryPackage.health === "BLOCKED"
                                ? "danger"
                                : deliveryPackage.health === "AT_RISK"
                                  ? "warning"
                                  : "success"
                            }
                          >
                            {PACKAGE_HEALTH_LABELS[deliveryPackage.health]}
                          </Badge>
                        </div>
                        <CardDescription>
                          {deliveryPackage.health === "ON_TRACK"
                            ? "Work is progressing against the approved plan."
                            : deliveryPackage.health === "AT_RISK"
                              ? "Work needs attention. Review affected services and tasks."
                              : "Delivery is blocked. Review blocked work and its recovery action."}
                        </CardDescription>
                        {deliveryPackage.healthReason ? (
                          <p className="m-0 text-sm text-foreground">
                            {deliveryPackage.healthReason}
                          </p>
                        ) : null}
                      </CardHeader>
                      <CardContent className="flex shrink-0 flex-wrap gap-2 p-0">
                        {deliveryPackage.health === "BLOCKED" ? (
                          <MainButton
                            icon={<Icon name="TaskSquare" size={14} />}
                            isLeftIconVisible
                            onClick={() => setActiveTab("outputs")}
                            variant="primary"
                          >
                            Review blocked work
                          </MainButton>
                        ) : deliveryPackage.health === "AT_RISK" ? (
                          <MainButton
                            onClick={() => setActiveTab("delivery")}
                            variant="primary"
                          >
                            Review services
                          </MainButton>
                        ) : (
                          <MainButton
                            href={`/events/${eventId}/control/centre`}
                            icon={<Icon name="ArrowRight2" size={14} />}
                            isRightIconVisible
                            variant="primary"
                          >
                            Open Control Centre
                          </MainButton>
                        )}
                        {deliveryPackage.health !== "ON_TRACK" ? (
                          <MainButton
                            href={`/events/${eventId}/control/centre`}
                            variant="outline"
                          >
                            Open Control Centre
                          </MainButton>
                        ) : null}
                        {deliveryPackage.health !== "AT_RISK" ? (
                          <MainButton
                            onClick={() => setActiveTab("delivery")}
                            variant="outline"
                          >
                            Review services
                          </MainButton>
                        ) : null}
                      </CardContent>
                    </div>
                  </Card>
                </section>
              ) : (
                <>
                  <Accordion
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
                        <AccordionItem key={step.title} value={step.title}>
                          <AccordionTrigger>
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
                          </AccordionTrigger>
                          <AccordionContent>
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
                                      <MainButton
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
                                      </MainButton>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          </AccordionContent>
                        </AccordionItem>
                      );
                    })}
                  </Accordion>
                </>
              )}
            </TabsContent>

            <TabsContent value="budget">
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
                      <MainButton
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
                      </MainButton>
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
                      ? "You can review this confirmed budget. Event governance must reopen the package before the allocation can change."
                      : "You can review this package budget. Allocation and cost changes require Lead Planner or organization commercial authority."}
                  </p>
                ) : null}
                {hasBudgetShortfall ? (
                  <Alert className="mt-4" variant="destructive">
                    <Icon className="text-danger" name="Danger" size={16} />
                    <AlertTitle>Package budget is short</AlertTitle>
                    <AlertDescription>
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
                        <MainButton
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
                        </MainButton>
                      ) : null}
                    </AlertDescription>
                  </Alert>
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
                                <MainButton
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    setServiceToEdit(
                                      missingEstimateServices[0]!.id,
                                    )
                                  }
                                >
                                  Review missing estimate
                                </MainButton>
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
            </TabsContent>

            <TabsContent value="delivery">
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
                      <MainButton
                        size="sm"
                        variant="primary"
                        icon={<Icon name="Add" size={12} />}
                        isLeftIconVisible
                        onClick={() => setRecordKind("engagement")}
                      >
                        Add required service
                      </MainButton>
                    ) : null}
                  </div>
                  <Table
                    className="min-w-[800px] table-fixed"
                    containerClassName="mt-4 rounded-lg border-0"
                  >
                    <TableCaption className="sr-only">
                      Provider services for {deliveryPackage.name}
                    </TableCaption>
                    <TableHeader className="bg-surface-subtle">
                      <TableRow className="hover:bg-surface-subtle">
                        <TableHead
                          className={
                            confirmedPlanLocked ? "w-[43%]" : "w-[54%]"
                          }
                          scope="col"
                        >
                          Service
                        </TableHead>
                        <TableHead className="w-[17%]" scope="col">
                          Estimated cost
                        </TableHead>
                        <TableHead className="w-[17%]" scope="col">
                          Coordinator
                        </TableHead>
                        <TableHead
                          className={
                            confirmedPlanLocked
                              ? "w-[23%]"
                              : "w-[12%] text-right"
                          }
                          scope="col"
                        >
                          {confirmedPlanLocked ? "Status" : "Actions"}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {deliveryPackage.serviceEngagements.length === 0 ? (
                        <TableRow>
                          <TableCell
                            className="py-8 text-center text-foreground-muted"
                            colSpan={4}
                          >
                            No provider services have been added to this
                            package.
                          </TableCell>
                        </TableRow>
                      ) : (
                        deliveryPackage.serviceEngagements.map((item) => (
                          <TableRow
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
                            <TableCell className="py-4">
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
                            </TableCell>
                            <TableCell className="py-4">
                              <NumericText>
                                {item.estimatedAmount === null
                                  ? "Not estimated"
                                  : formatCurrency(
                                      item.estimatedAmount,
                                      currency,
                                    )}
                              </NumericText>
                            </TableCell>
                            <TableCell className="py-4">
                              {item.coordinatorPackageMemberId
                                ? (packageMemberNameById.get(
                                    item.coordinatorPackageMemberId,
                                  ) ?? "Former package member")
                                : "Not assigned"}
                            </TableCell>
                            <TableCell className="py-4">
                              {confirmedPlanLocked ? (
                                <Badge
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
                                </Badge>
                              ) : (
                                <div className="flex items-center justify-end gap-2">
                                  {item.lifecycleStatus !== "CLOSED" &&
                                  item.lifecycleStatus !== "CANCELLED" &&
                                  (canManageDelivery ||
                                    canCancelProviderService) ? (
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <MainButton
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
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent
                                        align="end"
                                        onClick={(event) =>
                                          event.stopPropagation()
                                        }
                                      >
                                        {canManageDelivery ? (
                                          <DropdownMenuItem
                                            onSelect={() =>
                                              setServiceToEdit(item.id)
                                            }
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
                              )}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </section>
              </div>
            </TabsContent>

            <TabsContent value="outputs">
              <div className={cn("flex flex-col gap-[4.5rem]")}>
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
                        <ToggleGroup
                          aria-label="Tasks layout"
                          type="single"
                          size="sm"
                          variant="outline"
                          value={tasksLayout}
                          onValueChange={(value) => {
                            if (value === "cards" || value === "table")
                              setTasksLayout(value);
                          }}
                        >
                          <ToggleGroupItem
                            aria-label="Tasks card layout"
                            value="cards"
                            className="gap-2 px-3"
                          >
                            <Icon name="Element3" size={14} />
                            <span>Cards</span>
                          </ToggleGroupItem>
                          <ToggleGroupItem
                            aria-label="Tasks table layout"
                            value="table"
                            className="gap-2 px-3"
                          >
                            <Icon name="FileSpreadsheet" size={14} />
                            <span>Table</span>
                          </ToggleGroupItem>
                        </ToggleGroup>
                      ) : null}
                      {canManageDelivery ? (
                        <MainButton
                          size="sm"
                          variant="primary"
                          icon={<Icon name="Add" size={12} />}
                          isLeftIconVisible
                          onClick={() => setRecordKind("task")}
                        >
                          Add task
                        </MainButton>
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
                        <Card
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
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <Table
                      className="min-w-[800px] table-fixed"
                      containerClassName="mt-3 rounded-lg border-border bg-surface"
                    >
                      <TableCaption className="sr-only">
                        Tasks in this package
                      </TableCaption>
                      <TableHeader className="bg-surface-subtle">
                        <TableRow>
                          <TableHead
                            className={
                              canManagePackage ? "w-[36%] px-5" : "w-[39%] px-5"
                            }
                            scope="col"
                          >
                            Task
                          </TableHead>
                          <TableHead
                            className={
                              canManagePackage ? "w-[17%] px-5" : "w-[20%] px-5"
                            }
                            scope="col"
                          >
                            Assignee
                          </TableHead>
                          <TableHead
                            className={
                              canManagePackage ? "w-[16%] px-5" : "w-[18%] px-5"
                            }
                            scope="col"
                          >
                            Due date
                          </TableHead>
                          <TableHead
                            className={
                              canManagePackage ? "w-[21%] px-5" : "w-[23%] px-5"
                            }
                            scope="col"
                          >
                            Status
                          </TableHead>
                          {canManagePackage ? (
                            <TableHead
                              className="w-[10%] px-5 text-right"
                              scope="col"
                            >
                              Actions
                            </TableHead>
                          ) : null}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {deliveryPackage.tasks.map((task) => (
                          <TableRow key={task.id}>
                            <TableCell className="whitespace-normal px-5 py-4 align-middle">
                              <span className="font-medium text-foreground">
                                {task.title}
                              </span>
                              {task.status === "BLOCKED" &&
                              task.blockedReason ? (
                                <p className="mt-1 text-xs text-danger">
                                  Blocked: {task.blockedReason}
                                </p>
                              ) : null}
                            </TableCell>
                            <TableCell className="px-5 py-4 align-middle text-foreground-muted">
                              {memberName(teamMembers, task.assignedTo)}
                            </TableCell>
                            <TableCell className="whitespace-nowrap px-5 py-4 align-middle text-foreground-muted">
                              {formatTaskDueDate(task.dueDate) ?? "No due date"}
                            </TableCell>
                            <TableCell className="px-5 py-4 align-middle">
                              {renderTaskStatus(task, true)}
                            </TableCell>
                            {canManagePackage ? (
                              <TableCell className="px-5 py-4 text-right align-middle">
                                {renderTaskActions(task)}
                              </TableCell>
                            ) : null}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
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
                      <MainButton
                        size="sm"
                        variant="primary"
                        icon={<Icon name="Add" size={12} />}
                        isLeftIconVisible
                        onClick={() => {
                          setInitialDeliverableServiceId(
                            requestedServiceId ?? undefined,
                          );
                          setRecordKind("deliverable");
                        }}
                      >
                        {requestedServiceId
                          ? "Add deliverable for this service"
                          : "Add package-level deliverable"}
                      </MainButton>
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
            </TabsContent>
            <TabsContent value="dependencies">
              <div className={cn("space-y-5")}>
                {deliveryPackage.decisions.length > 0 ? (
                  <PackageDecisionsDependenciesPanel
                    eventId={eventId}
                    deliveryPackage={deliveryPackage}
                    canManagePackage={canManagePackage}
                    canManageDependencies={canManageCrossPackageDependencies}
                    coordinators={serviceCoordinatorOptions}
                    ownerNameById={packageMemberNameById}
                    packageNameById={
                      new Map(
                        planningPackages.map((item) => [item.id, item.name]),
                      )
                    }
                    showDependencies={false}
                  />
                ) : null}
                <InlineNotice
                  icon={<Icon name="Diagram" size={16} />}
                  title="Configure dependencies for this package"
                  tone="neutral"
                >
                  Use this tab to define prerequisites and coordination handoffs. The
                  dependency and timeline view is reference-only.
                </InlineNotice>

                <Card>
                  <CardHeader>
                    <CardTitle>Package dependencies</CardTitle>
                    <CardDescription>
                      Connect this package to work that must happen first or needs coordination.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className={cn("space-y-5")}>
                    {packageDependencies.length ? (
                      <div className={cn("space-y-2")}>
                        {packageDependencies.map((dependency) => {
                          const outgoing =
                            dependency.predecessorPackageId ===
                            deliveryPackage.id;
                          const otherPackage = planningPackages.find(
                            (item) =>
                              item.id ===
                              (outgoing
                                ? dependency.successorPackageId
                                : dependency.predecessorPackageId),
                          );
                          return (
                            <div
                              className={cn(
                                "flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3",
                              )}
                              key={dependency.id}
                            >
                              <div className={cn("min-w-0")}>
                                <div
                                  className={cn(
                                    "flex min-w-0 items-center gap-2 text-sm font-medium",
                                  )}
                                >
                                  <span className={cn("truncate")}>
                                    {outgoing
                                      ? deliveryPackage.name
                                      : (otherPackage?.name ??
                                        "Unknown package")}
                                  </span>
                                  <Icon
                                    aria-hidden="true"
                                    className={cn(
                                      "shrink-0 text-foreground-muted",
                                    )}
                                    name="ArrowRight"
                                    size={16}
                                  />
                                  <span className={cn("truncate")}>
                                    {outgoing
                                      ? (otherPackage?.name ??
                                        "Unknown package")
                                      : deliveryPackage.name}
                                  </span>
                                </div>
                                <p
                                  className={cn(
                                    "mt-1 text-xs text-foreground-muted",
                                  )}
                                >
                                  {dependency.blocking
                                    ? outgoing
                                      ? "This package must be ready before the package on the right can proceed."
                                      : "This package waits for the package on the left."
                                    : "These packages coordinate; neither blocks the other."}
                                </p>
                                <p
                                  className={cn(
                                    "mt-1 text-xs text-foreground-muted",
                                  )}
                                >
                                  {dependency.reason ||
                                    "No handoff description recorded."}
                                </p>
                                {outgoing ? (
                                  <p
                                    className={cn(
                                      "mt-1 text-xs text-foreground-muted",
                                    )}
                                  >
                                    Follow-through:{" "}
                                    {dependency.ownerPackageMemberId
                                      ? (packageMemberNameById.get(
                                          dependency.ownerPackageMemberId,
                                        ) ?? "Former package member")
                                      : "Not assigned"}
                                  </p>
                                ) : null}
                              </div>
                              <div className={cn("flex items-center gap-2")}>
                                {outgoing &&
                                dependency.status === "ACTIVE" &&
                                canManagePackage ? (
                                  <Select
                                    disabled={
                                      assignPackageDependencyOwner.isPending
                                    }
                                    value={
                                      dependency.ownerPackageMemberId ??
                                      undefined
                                    }
                                    onValueChange={async (
                                      ownerPackageMemberId,
                                    ) => {
                                      try {
                                        await assignPackageDependencyOwner.mutateAsync(
                                          {
                                            packageId: deliveryPackage.id,
                                            dependencyId: dependency.id,
                                            ownerPackageMemberId,
                                          },
                                        );
                                        feedback.success(
                                          "Dependency owner assigned",
                                        );
                                      } catch (error) {
                                        feedback.error(
                                          error,
                                          "Unable to assign the dependency owner.",
                                        );
                                      }
                                    }}
                                  >
                                    <SelectTrigger
                                      className={cn("w-52 text-xs")}
                                    >
                                      <SelectValue placeholder="Assign owner" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {serviceCoordinatorOptions.map(
                                        (coordinator) => (
                                          <SelectItem
                                            key={coordinator.packageMemberId}
                                            value={coordinator.packageMemberId}
                                          >
                                            {coordinator.name}
                                          </SelectItem>
                                        ),
                                      )}
                                    </SelectContent>
                                  </Select>
                                ) : null}
                                <Badge
                                  variant={
                                    dependency.status === "SATISFIED"
                                      ? "success"
                                      : "outline"
                                  }
                                >
                                  {dependency.status === "SATISFIED"
                                    ? "Handoff ready"
                                    : dependency.status === "WAIVED"
                                      ? "Waived"
                                      : "Waiting"}
                                </Badge>
                                {dependency.status === "ACTIVE" &&
                                canManageCrossPackageDependencies ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={
                                      setPackageDependencyStatus.isPending
                                    }
                                    onClick={() =>
                                      setPackageDependencyStatus.mutate({
                                        dependencyId: dependency.id,
                                        status: "SATISFIED",
                                      })
                                    }
                                  >
                                    Mark handoff ready
                                  </Button>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className={cn("text-sm text-foreground-muted")}>
                        No package dependency is configured. This package can
                        still be on track without a dependency.
                      </p>
                    )}
                    {canManageCrossPackageDependencies ? (
                      <Button
                        variant="outline"
                        onClick={() => setPackageDependencyOpen(true)}
                      >
                        <Icon aria-hidden="true" name="Plus" size={16} />
                        Add package dependency
                      </Button>
                    ) : null}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Service dependencies</CardTitle>
                    <CardDescription>
                      Connect services that must be ready in sequence or need to coordinate. Vendors do not configure these links.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className={cn("space-y-5")}>
                    {packageServiceDependencies.length ? (
                      <div className={cn("space-y-2")}>
                        {packageServiceDependencies.map((dependency) => {
                          const predecessor = planningServices.find(
                            (service) =>
                              service.id === dependency.predecessorServiceId,
                          );
                          const successor = planningServices.find(
                            (service) =>
                              service.id === dependency.successorServiceId,
                          );
                          const canManageThisServiceDependency =
                            (!dependencyPackageUnavailable && canManageCrossPackageDependencies) ||
                            (!dependencyPackageLocked && canManagePackage &&
                              predecessor?.packageId === deliveryPackage.id &&
                              successor?.packageId === deliveryPackage.id);
                          return (
                            <div
                              className={cn(
                                "flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3",
                              )}
                              key={dependency.id}
                            >
                              <div className={cn("min-w-0")}>
                                <div
                                  className={cn(
                                    "flex min-w-0 items-center gap-2 text-sm font-medium",
                                  )}
                                >
                                  <span className={cn("truncate")}>
                                    {predecessor?.name ?? "Unknown service"}
                                  </span>
                                  <Icon
                                    aria-hidden="true"
                                    className={cn(
                                      "shrink-0 text-foreground-muted",
                                    )}
                                    name="ArrowRight"
                                    size={16}
                                  />
                                  <span className={cn("truncate")}>
                                    {successor?.name ?? "Unknown service"}
                                  </span>
                                </div>
                                {predecessor &&
                                successor &&
                                predecessor.packageId !==
                                  successor.packageId ? (
                                  <p
                                    className={cn(
                                      "mt-1 text-xs text-foreground-muted",
                                    )}
                                  >
                                    {predecessor.packageName} →{" "}
                                    {successor.packageName}
                                  </p>
                                ) : null}
                                <p
                                  className={cn(
                                    "mt-1 text-xs text-foreground-muted",
                                  )}
                                >
                                  {dependency.reason ||
                                    "No handoff description recorded."}
                                </p>
                                <p className="mt-1 text-xs text-foreground-muted">
                                  {dependency.blocking
                                    ? "The first service must be ready before the second can proceed."
                                    : "These services coordinate; neither blocks the other."}
                                </p>
                              </div>
                              <div className={cn("flex items-center gap-2")}>
                                <Badge
                                  variant={
                                    dependency.status === "SATISFIED"
                                      ? "success"
                                      : "outline"
                                  }
                                >
                                  {dependency.status === "SATISFIED"
                                    ? "fulfilled"
                                    : dependency.status.toLowerCase()}
                                </Badge>
                                {dependency.status === "ACTIVE" &&
                                canManageThisServiceDependency ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={
                                      setServiceDependencyStatus.isPending
                                    }
                                    onClick={() =>
                                      setServiceDependencyStatus.mutate({
                                        dependencyId: dependency.id,
                                        status: "SATISFIED",
                                      })
                                    }
                                  >
                                    Mark fulfilled
                                  </Button>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className={cn("text-sm text-foreground-muted")}>
                        No service dependency is configured. Services can still
                        progress independently.
                      </p>
                    )}
                    {canManageServiceDependencies &&
                    serviceDependencyOptions.length > 1 ? (
                      <Button
                        variant="outline"
                        onClick={() => setServiceDependencyOpen(true)}
                      >
                        <Icon aria-hidden="true" name="Plus" size={16} />
                        Add service dependency
                      </Button>
                    ) : null}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </AppDialog>

      <AppDialog
        className={cn("sm:max-w-lg")}
        description="Choose whether the package link is a prerequisite or a coordination handoff."
        showSeparators={false}
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <MainButton
              variant="ghost"
              onClick={() => setPackageDependencyOpen(false)}
            >
              Cancel
            </MainButton>
            <MainButton
              isDisabled={
                !dependencyPredecessorId ||
                !dependencyReason.trim() ||
                createPackageDependency.isPending
              }
              isLoading={createPackageDependency.isPending}
              onClick={() =>
                createPackageDependency.mutate(
                  {
                    predecessorPackageId: dependencyPredecessorId,
                    successorPackageId: deliveryPackage.id,
                    dependencyType: "FS",
                    blocking: packageDependencyBlocking,
                    criticality: packageDependencyBlocking ? "HIGH" : "MEDIUM",
                    reason: dependencyReason.trim(),
                  },
                  {
                    onSuccess: () => {
                      setDependencyPredecessorId("");
                      setDependencyReason("");
                      setPackageDependencyBlocking(true);
                      setPackageDependencyOpen(false);
                      feedback.success("Package dependency added");
                    },
                    onError: (error) =>
                      feedback.error(
                        error,
                        "Unable to add package dependency.",
                      ),
                  },
                )
              }
            >
              Add dependency
            </MainButton>
          </div>
        }
        open={packageDependencyOpen}
        title="Add package dependency"
        onOpenChange={(next) => {
          setPackageDependencyOpen(next);
          if (!next) {
            setDependencyPredecessorId("");
            setDependencyReason("");
            setPackageDependencyBlocking(true);
          }
        }}
      >
        <FieldGroup>
          <div className={cn("grid gap-4 sm:grid-cols-2")}>
            <Field>
              <FieldLabel htmlFor="package-dependency-predecessor">
                {packageDependencyBlocking ? "Ready first" : "Coordinating package"}
              </FieldLabel>
              <Select
                value={dependencyPredecessorId}
                onValueChange={setDependencyPredecessorId}
              >
                <SelectTrigger id="package-dependency-predecessor">
                  <SelectValue placeholder="Choose a package" />
                </SelectTrigger>
                <SelectContent>
                  {planningPackages
                    .filter((item) => item.id !== deliveryPackage.id)
                    .map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="package-dependency-successor">
                {packageDependencyBlocking ? "Waiting on it" : "This package"}
              </FieldLabel>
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
            </Field>
          </div>
          <label className={cn("flex items-start gap-3 text-sm text-foreground")}>
            <Checkbox
              checked={packageDependencyBlocking}
              onCheckedChange={(checked) => setPackageDependencyBlocking(checked === true)}
            />
            <span>
              The other package must be ready before this package can proceed.
              Uncheck it when the teams only need to coordinate.
            </span>
          </label>
          <Field>
            <FieldLabel htmlFor="package-dependency-reason">
              Handoff or coordination reason
            </FieldLabel>
            <Textarea
              className={cn("min-h-24")}
              id="package-dependency-reason"
              placeholder={packageDependencyBlocking
                ? "What must the other package provide before this one can proceed?"
                : "What do these package teams need to coordinate?"}
              value={dependencyReason}
              onChange={(event) => setDependencyReason(event.target.value)}
            />
          </Field>
        </FieldGroup>
      </AppDialog>

      <AppDialog
        className={cn("sm:max-w-lg")}
        description="Choose a service prerequisite or coordination handoff."
        showSeparators={false}
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <MainButton
              variant="ghost"
              onClick={() => setServiceDependencyOpen(false)}
            >
              Cancel
            </MainButton>
            <MainButton
              isDisabled={
                !servicePredecessorId ||
                !serviceSuccessorId ||
                !selectedDependencyTouchesPackage ||
                !serviceDependencyReason.trim() ||
                createServiceDependency.isPending
              }
              isLoading={createServiceDependency.isPending}
              onClick={() =>
                createServiceDependency.mutate(
                  {
                    predecessorServiceId: servicePredecessorId,
                    successorServiceId: serviceSuccessorId,
                    blocking: serviceDependencyBlocking,
                    reason: serviceDependencyReason.trim(),
                  },
                  {
                    onSuccess: () => {
                      setServicePredecessorId("");
                      setServiceSuccessorId("");
                      setServiceDependencyReason("");
                      setServiceDependencyBlocking(true);
                      setServiceDependencyOpen(false);
                      feedback.success("Service dependency added");
                    },
                    onError: (error) =>
                      feedback.error(
                        error,
                        "Unable to add service dependency.",
                      ),
                  },
                )
              }
            >
              Add dependency
            </MainButton>
          </div>
        }
        open={serviceDependencyOpen}
        title="Add service dependency"
        onOpenChange={(next) => {
          setServiceDependencyOpen(next);
          if (!next) {
            setServicePredecessorId("");
            setServiceSuccessorId("");
            setServiceDependencyReason("");
            setServiceDependencyBlocking(true);
          }
        }}
      >
        <FieldGroup>
          <div className={cn("grid gap-4 sm:grid-cols-2")}>
            <Field>
              <FieldLabel htmlFor="service-dependency-predecessor">
                {serviceDependencyBlocking ? "Enables" : "Coordinating service"}
              </FieldLabel>
              <Select
                value={servicePredecessorId}
                onValueChange={setServicePredecessorId}
              >
                <SelectTrigger id="service-dependency-predecessor">
                  <SelectValue placeholder="Choose a service" />
                </SelectTrigger>
                <SelectContent>
                  {serviceDependencyOptions
                    .filter((service) => service.id !== serviceSuccessorId)
                    .map((service) => (
                      <SelectItem key={service.id} value={service.id}>
                        {service.name} · {service.packageName}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="service-dependency-successor">
                {serviceDependencyBlocking ? "Depends on it" : "Other service"}
              </FieldLabel>
              <Select
                value={serviceSuccessorId}
                onValueChange={setServiceSuccessorId}
              >
                <SelectTrigger id="service-dependency-successor">
                  <SelectValue placeholder="Choose a service" />
                </SelectTrigger>
                <SelectContent>
                  {serviceDependencyOptions
                    .filter((service) => service.id !== servicePredecessorId)
                    .map((service) => (
                      <SelectItem key={service.id} value={service.id}>
                        {service.name} · {service.packageName}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <label className={cn("flex items-start gap-3 text-sm text-foreground")}>
            <Checkbox
              checked={serviceDependencyBlocking}
              onCheckedChange={(checked) => setServiceDependencyBlocking(checked === true)}
            />
            <span>
              This service must be ready before the other service can proceed.
              Uncheck it when the teams only need to coordinate.
            </span>
          </label>
          {!selectedDependencyTouchesPackage ? (
            <p className={cn("text-xs text-foreground-muted")}>
              Choose at least one service from {deliveryPackage.name}; this page
              only adds handoffs connected to this package.
            </p>
          ) : null}
          <Field>
            <FieldLabel htmlFor="service-dependency-reason">
              Handoff or coordination reason
            </FieldLabel>
            <Textarea
              className={cn("min-h-24")}
              id="service-dependency-reason"
              placeholder={serviceDependencyBlocking
                ? "What must the first service provide before the other can proceed?"
                : "What do these service teams need to coordinate?"}
              value={serviceDependencyReason}
              onChange={(event) =>
                setServiceDependencyReason(event.target.value)
              }
            />
          </Field>
        </FieldGroup>
      </AppDialog>

      <AppDialog
        description="Set how this package will be delivered and funded. Package status is managed separately."
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <MainButton
              variant="ghost"
              onClick={() => {
                setSetupDeliveryStrategy(deliveryPackage.deliveryStrategy);
                setSetupBudgetTreatment(deliveryPackage.budgetTreatment);
                setDetailsOpen(false);
              }}
            >
              Cancel
            </MainButton>
            {canEditPackageSetup ? (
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
              </MainButton>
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
              <SelectTrigger className={cn("w-full")}>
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
              <SelectTrigger className={cn("w-full")}>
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
        className={cn("sm:max-w-md")}
        description="Record the current delivery condition. This does not change the package plan or stage."
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <MainButton variant="ghost" onClick={() => setRiskOpen(false)}>
              Cancel
            </MainButton>
            <MainButton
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
                      feedback.success("Delivery risk updated");
                    },
                    onError: (error) =>
                      feedback.error(error, "Unable to update delivery risk."),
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
            <Alert variant="destructive">
              <Icon name="Danger" size={16} />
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
              <SelectTrigger className={cn("w-full")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ON_TRACK">On track</SelectItem>
                <SelectItem value="AT_RISK">Needs attention</SelectItem>
                <SelectItem value="BLOCKED">Blocked</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          {riskDraft !== "ON_TRACK" ? (
            <Field>
              <FieldLabel htmlFor="package-risk-reason">
                {riskDraft === "BLOCKED"
                  ? "Why is this package blocked?"
                  : "Why does this package need attention?"}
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
          readinessAction === "OWNER"
            ? "Choose the planner accountable for this package. The previous owner stays on the delivery team and keeps their assigned tasks, services, and outputs."
            : readinessAction === "DELIVERY_APPROACH"
              ? "Choose how this package will be delivered."
              : "Choose how this package will be funded."
        }
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <MainButton
              variant="ghost"
              onClick={() => setReadinessAction(null)}
            >
              Cancel
            </MainButton>
            {readinessAction === "OWNER" && canManagePackageTeam ? (
              <MainButton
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
              </MainButton>
            ) : null}
            {(readinessAction === "DELIVERY_APPROACH" ||
              readinessAction === "BUDGET_TREATMENT") &&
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
              </MainButton>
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
          <Field>
            <FieldLabel>Package Lead</FieldLabel>
            <Select
              disabled={!canManagePackageTeam || addTeamMember.isPending}
              value={readinessOwnerId}
              onValueChange={setReadinessOwnerId}
            >
              <SelectTrigger className={cn("w-full")}>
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
        ) : readinessAction === "DELIVERY_APPROACH" ? (
          <Field>
            <FieldLabel>Delivery approach</FieldLabel>
            <Select
              disabled={!canManagePackage || updateSetup.isPending}
              value={readinessDeliveryStrategy}
              onValueChange={(value) =>
                setReadinessDeliveryStrategy(value as DeliveryStrategy)
              }
            >
              <SelectTrigger className={cn("w-full")}>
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
              <SelectTrigger className={cn("w-full")}>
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
          <div className={cn("flex justify-end")}>
            <MainButton onClick={() => setReadinessAction(null)}>
              Done
            </MainButton>
          </div>
        }
        open={readinessAction === "OUTPUT_OWNER"}
        title="Assign output preparation"
        onOpenChange={(next) => {
          if (!next) setReadinessAction(null);
        }}
      >
        {deliveryPackage.deliverables.length ? (
          <FieldGroup>
            {deliveryPackage.deliverables.map((deliverable) => {
              const terminal =
                deliverable.status === "ACCEPTED" ||
                deliverable.status === "WAIVED";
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
                    <SelectTrigger className={cn("w-full")}>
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
              );
            })}
          </FieldGroup>
        ) : (
          <div className={cn("space-y-4")}>
            <p className={cn("text-sm text-foreground-muted")}>
              Define an accepted output before assigning its preparation.
            </p>
            {canManageDelivery ? (
              <MainButton
                onClick={() => {
                  setReadinessAction(null);
                  setInitialDeliverableServiceId(undefined);
                  setRecordKind("deliverable");
                }}
              >
                Add package-level deliverable
              </MainButton>
            ) : null}
          </div>
        )}
      </AppDialog>

      <AppDialog
        className="sm:max-w-lg"
        description="Choose the package lead responsible for each provider service."
        footer={
          <div className={cn("flex justify-end")}>
            <MainButton onClick={() => setReadinessAction(null)}>
              Done
            </MainButton>
          </div>
        }
        open={readinessAction === "PROVIDER_COORDINATION"}
        title="Assign provider coordination"
        onOpenChange={(next) => {
          if (!next) setReadinessAction(null);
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
                  <SelectTrigger className={cn("w-full")}>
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
          <div className={cn("space-y-4")}>
            <p className={cn("text-sm text-foreground-muted")}>
              Add a provider service before assigning its coordinator.
            </p>
            {canManageDelivery ? (
              <MainButton
                onClick={() => {
                  setReadinessAction(null);
                  setRecordKind("engagement");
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
          <div className={cn("flex justify-end gap-2")}>
            <MainButton
              variant="ghost"
              onClick={() => {
                setTargetStartDate(deliveryPackage.targetStartDate ?? "");
                setTargetEndDate(deliveryPackage.targetEndDate ?? "");
                setScheduleWindow(deliveryPackage.scheduleWindow);
                setTargetDatesOpen(false);
              }}
            >
              {canManagePackage ? "Cancel" : "Done"}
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
                        setTargetDatesOpen(false);
                        feedback.success("Package schedule updated");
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
              </MainButton>
            ) : null}
          </div>
        }
        open={targetDatesOpen}
        title="Package schedule"
        onOpenChange={(next) => {
          setTargetDatesOpen(next);
          if (!next) {
            setTargetStartDate(deliveryPackage.targetStartDate ?? "");
            setTargetEndDate(deliveryPackage.targetEndDate ?? "");
            setScheduleWindow(deliveryPackage.scheduleWindow);
          }
        }}
      >
        <FieldGroup className={cn("gap-4")}>
          <Field>
            <FieldLabel>Start date</FieldLabel>
            <DatePicker
              className={cn("w-full border-border bg-surface")}
              disabled={!canManagePackage}
              onChange={setTargetStartDate}
              placeholder="Select start date"
              value={targetStartDate}
            />
          </Field>
          <Field>
            <FieldLabel>End date</FieldLabel>
            <DatePicker
              className={cn("w-full border-border bg-surface")}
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
              <SelectTrigger className={cn("w-full")}>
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
            <p className={cn("text-xs text-foreground-muted")}>
              Choose when this package operates: before the event, on the event
              day, both, or after the event.
            </p>
          </Field>
        </FieldGroup>
      </AppDialog>

      <AddPackageRecordDialog
        eventId={eventId}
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
            <MainButton
              variant="ghost"
              onClick={() => {
                setTaskToBlock(null);
                setBlockedReason("");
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
                  updateTaskStatus(
                    taskToBlock,
                    "BLOCKED",
                    blockedReason.trim(),
                  );
                }
              }}
            >
              {updateTask.isPending ? "Saving…" : "Block task"}
            </MainButton>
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
        <Field>
          <p className="text-sm text-foreground-muted">
            Explain what is stopping delivery and what decision is needed.
          </p>
          <FieldLabel htmlFor="package-task-blocked-reason">
            Blocking reason
          </FieldLabel>
          <Textarea
            id="package-task-blocked-reason"
            placeholder="Describe the blocker and the next action needed."
            value={blockedReason}
            onChange={(event) => setBlockedReason(event.target.value)}
          />
        </Field>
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
      <Dialog open={reviewChangesOpen} onOpenChange={setReviewChangesOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Return package for changes</DialogTitle>
            <DialogDescription>
              Tell the Package Lead exactly what must change before they submit
              the package again.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="package-review-note">
              Required changes
            </FieldLabel>
            <Textarea
              id="package-review-note"
              autoFocus
              maxLength={2000}
              placeholder="Example: Confirm the venue access date and update the service estimate."
              value={reviewNote}
              onChange={(event) => setReviewNote(event.target.value)}
            />
            <p className="m-0 text-xs text-foreground-muted">
              The Package Lead will receive this message with a direct link to
              the package.
            </p>
          </Field>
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
            </MainButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={reopenPlanOpen} onOpenChange={setReopenPlanOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reopen confirmed plan?</DialogTitle>
            <DialogDescription>
              This unlocks the package for revisions and returns it to planning.
              The confirmation remains in the activity history.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <MainButton
              variant="ghost"
              onClick={() => setReopenPlanOpen(false)}
            >
              Keep confirmed
            </MainButton>
            <MainButton
              isDisabled={transition.isPending}
              isLoading={transition.isPending}
              onClick={() =>
                transition.mutate(
                  {
                    packageId: deliveryPackage.id,
                    status: "PLANNED",
                  },
                  {
                    onSuccess: () => {
                      setReopenPlanOpen(false);
                      feedback.success("Package plan reopened for revisions");
                    },
                    onError: (error) =>
                      feedback.error(error, "Unable to reopen the plan."),
                  },
                )
              }
            >
              Reopen plan
            </MainButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
          ownerOptions={taskAssigneeOptions}
          packageId={deliveryPackage.id}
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
