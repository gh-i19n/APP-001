"use client";

import {
  DeliverableDefinitionFields,
  emptyDeliverableDraft,
  serviceDeliverableInput,
  validDeliverableDraft,
} from "@/features/delivery-packages/components/deliverable-definition-fields";
import {
  useAllocateDeliveryPackageMutation,
  useAppendPackageLedgerEntryMutation,
  useCreatePackageDeliverableMutation,
  useCreatePackageTaskMutation,
} from "@/features/delivery-packages/hooks/use-planning";
import { formatEventWindowDate } from "@/features/delivery-packages/utilities/package-readiness-action";
import { packageReadinessDateLimit } from "@/features/delivery-packages/utilities/package-schedule-phase";
import type { PackageMemberOption } from "@/features/delivery-packages/utilities/package-team-options";
import {
  BUDGET_TREATMENT_LABELS,
  PACKAGE_SCHEDULE_WINDOW_LABELS,
} from "@/features/delivery-packages/utilities/planner-language";
import { useCreatePackageEngagementMutation } from "@/features/service-engagements/hooks/use-planning";
import { feedback } from "@/infrastructure/services/feedback";
import type {
  PackageAllocation,
  PackageBudgetTreatment,
  PackageScheduleWindow,
  ServiceEngagement,
  ServiceSourcingRoute,
} from "@eventorch/api/contracts/coordination-commercial";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { DatePicker } from "@eventorch/ui/components/inputs/index";
import { cn } from "@eventorch/ui/lib/utils";
import {
  FormControl,
  FormControlLabel,
  TextAreaInput,
  TextInput,
} from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";
import { SwitchControl } from "@eventorch/ui/components/switch-control";
import { useEffect, useState } from "react";

export type PackageRecordKind =
  | "allocation"
  | "ledger"
  | "engagement"
  | "deliverable"
  | "task";

interface AddPackageRecordDialogProps {
  readonly eventId: string;
  readonly packageId: string;
  readonly kind: PackageRecordKind | null;
  readonly packagePreparationStartDate: string | null;
  readonly packageReadyByDate: string | null;
  readonly eventStartDate: string | null;
  readonly taskAssignees: readonly PackageMemberOption[];
  readonly serviceCoordinators: readonly PackageMemberOption[];
  /** Package-level funding is chosen during package setup, not per allocation. */
  readonly budgetTreatment: PackageBudgetTreatment;
  readonly allocations: readonly PackageAllocation[];
  /** Names the service when this dialog is opened for a linked output. */
  readonly serviceEngagements: readonly ServiceEngagement[];
  /** Locks an output opened from a service to that service. */
  readonly initialServiceEngagementId?: string;
  readonly onOpenChange: (open: boolean) => void;
  /**
   * Switches the dialog to a different record kind without closing it.
   *
   * This exists for the cost-estimate prerequisite: an estimate must attach to
   * an existing budget purpose, so when none exists the dialog offers to create
   * one instead of stranding the planner on a permanently disabled form.
   */
  readonly onChangeKind?: (kind: PackageRecordKind) => void;
}

const TITLES: Record<PackageRecordKind, string> = {
  allocation: "Set package budget",
  ledger: "Update package cost estimate",
  engagement: "Add a required provider service",
  deliverable: "Add a package deliverable",
  task: "Add a task",
};

/**
 * Reuses one token-backed form shell for the four child records a planner adds
 * inside a package, while each command still reaches its own backend use case.
 */
export function AddPackageRecordDialog({
  eventId,
  packageId,
  kind,
  packagePreparationStartDate,
  packageReadyByDate,
  eventStartDate,
  taskAssignees,
  serviceCoordinators,
  budgetTreatment,
  allocations,
  serviceEngagements,
  initialServiceEngagementId,
  onOpenChange,
  onChangeKind,
}: AddPackageRecordDialogProps) {
  const allocate = useAllocateDeliveryPackageMutation(eventId);
  const appendLedger = useAppendPackageLedgerEntryMutation(eventId);
  const engage = useCreatePackageEngagementMutation(eventId);
  const deliver = useCreatePackageDeliverableMutation(eventId);
  const createTask = useCreatePackageTaskMutation(eventId);
  const latestAllowedReadyDate = packageReadinessDateLimit(
    packageReadyByDate,
    eventStartDate,
  );
  const packageWindowIsSet = Boolean(
    packagePreparationStartDate &&
    latestAllowedReadyDate &&
    packagePreparationStartDate <= latestAllowedReadyDate,
  );
  const linkedService = initialServiceEngagementId
    ? serviceEngagements.find(
        (service) => service.id === initialServiceEngagementId,
      )
    : undefined;
  const linkedServiceReadyByDate =
    linkedService?.targetDeliveryDate ?? packageReadyByDate;
  const linkedServiceDueDateLimit =
    linkedServiceReadyByDate && latestAllowedReadyDate
      ? linkedServiceReadyByDate < latestAllowedReadyDate
        ? linkedServiceReadyByDate
        : latestAllowedReadyDate
      : null;
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [completionCheck, setCompletionCheck] = useState("");
  const [sourcingRoute, setSourcingRoute] = useState<ServiceSourcingRoute | "">(
    "",
  );
  const [serviceReadyByDate, setServiceReadyByDate] = useState("");
  const [serviceScheduleWindow, setServiceScheduleWindow] = useState<
    PackageScheduleWindow | ""
  >("");
  const [serviceDeliverable, setServiceDeliverable] = useState(
    emptyDeliverableDraft,
  );
  const [hasServiceDeliverable, setHasServiceDeliverable] = useState(true);
  const [criteria, setCriteria] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [taskOwnerId, setTaskOwnerId] = useState<string | undefined>();
  const [serviceCoordinatorId, setServiceCoordinatorId] = useState<
    string | undefined
  >();
  const [deliverableOwnerId, setDeliverableOwnerId] = useState<
    string | undefined
  >();
  const [allocationId, setAllocationId] = useState<string | undefined>();
  /** Human review is the default; planners can enable a timed acceptance window. */
  const [deemedEnabled, setDeemedEnabled] = useState(false);
  const [deemedDays, setDeemedDays] = useState("5");

  /**
   * Clears the shared draft whenever the record kind changes. The five kinds
   * reuse one set of fields, so without this a name typed while adding a task
   * would still be sitting there after the dialog switches to a budget purpose
   * — which the prerequisite detour below does mid-flow.
   */
  useEffect(() => {
    setName("");
    setDescription("");
    setCompletionCheck("");
    setSourcingRoute("");
    setServiceReadyByDate(latestAllowedReadyDate ?? "");
    setServiceScheduleWindow("");
    setServiceDeliverable(emptyDeliverableDraft());
    setHasServiceDeliverable(true);
    setCriteria("");
    setAmount("");
    setDate("");
    setTaskOwnerId(undefined);
    setServiceCoordinatorId(undefined);
    setDeliverableOwnerId(undefined);
    setAllocationId(undefined);
    setDeemedEnabled(false);
    setDeemedDays("5");
  }, [initialServiceEngagementId, kind, latestAllowedReadyDate]);
  const pending =
    allocate.isPending ||
    appendLedger.isPending ||
    engage.isPending ||
    deliver.isPending ||
    createTask.isPending;
  /**
   * A cost estimate is always recorded *against* an existing budget purpose, so
   * on a package that has none there is nothing valid to submit. Rather than
   * showing an empty picker over a permanently disabled button, the dialog
   * switches to explaining the prerequisite and offering to create it.
   */
  const missingBudgetPurpose = kind === "ledger" && allocations.length === 0;
  const dateOutsidePackageWindow =
    (kind === "task" || kind === "deliverable") &&
    date !== "" &&
    (!packagePreparationStartDate ||
      !latestAllowedReadyDate ||
      date < packagePreparationStartDate ||
      date > latestAllowedReadyDate);
  const serviceDateOutsidePackageWindow = Boolean(
    serviceReadyByDate &&
    packageWindowIsSet &&
    (serviceReadyByDate < packagePreparationStartDate! ||
      serviceReadyByDate > latestAllowedReadyDate!),
  );
  const serviceDateBeforeDeliverable = Boolean(
    kind === "engagement" &&
    hasServiceDeliverable &&
    serviceReadyByDate &&
    serviceDeliverable.dueDate &&
    serviceReadyByDate < serviceDeliverable.dueDate,
  );
  const linkedServiceReadyByOutsidePackageWindow = Boolean(
    kind === "deliverable" &&
    initialServiceEngagementId &&
    (!linkedServiceReadyByDate ||
      !packageWindowIsSet ||
      linkedServiceReadyByDate < packagePreparationStartDate! ||
      linkedServiceReadyByDate > latestAllowedReadyDate!),
  );
  const deliverableDateAfterService = Boolean(
    kind === "deliverable" &&
    initialServiceEngagementId &&
    linkedServiceReadyByDate &&
    date &&
    date > linkedServiceReadyByDate,
  );
  const serviceReadyByMinimum =
    hasServiceDeliverable &&
    serviceDeliverable.dueDate &&
    packagePreparationStartDate &&
    latestAllowedReadyDate &&
    serviceDeliverable.dueDate >= packagePreparationStartDate &&
    serviceDeliverable.dueDate <= latestAllowedReadyDate
      ? serviceDeliverable.dueDate
      : packagePreparationStartDate;

  /**
   * Clears the shared draft after any successful child-record command. Every
   * record kind routes through here, so one success toast covers them all.
   */
  function complete() {
    setName("");
    setDescription("");
    setCompletionCheck("");
    setSourcingRoute("");
    setServiceReadyByDate(latestAllowedReadyDate ?? "");
    setServiceDeliverable(emptyDeliverableDraft());
    setHasServiceDeliverable(true);
    setCriteria("");
    setAmount("");
    setDate("");
    setTaskOwnerId(undefined);
    setServiceCoordinatorId(undefined);
    setDeliverableOwnerId(undefined);
    setAllocationId(undefined);
    setDeemedEnabled(false);
    setDeemedDays("5");
    onOpenChange(false);
    feedback.success(
      kind === "engagement"
        ? hasServiceDeliverable
          ? "Provider service and deliverable added"
          : "Provider service added"
        : kind === "deliverable"
          ? "Deliverable added"
          : `Package ${kind} added`,
    );
  }

  /** Routes the form to the bounded use case represented by its record kind. */
  function submit() {
    if (!kind) return;
    // Shared failure handler for every record kind this dialog can create.
    const onError = (requestError: unknown) =>
      feedback.error(requestError, `Unable to add the package ${kind}.`);
    if (kind === "allocation") {
      allocate.mutate(
        {
          packageId,
          label: "Package budget",
          fundingTreatment: budgetTreatment,
          amount: Number(amount),
          notes: description || undefined,
        },
        { onSuccess: complete, onError },
      );
      return;
    }
    if (kind === "ledger") {
      appendLedger.mutate(
        {
          packageId,
          packageAllocationId: allocationId,
          entryType: "PACKAGE_ESTIMATE",
          status: "APPROVED",
          amount: Number(amount),
          reference: name || undefined,
          description: description || undefined,
          effectiveDate: date || undefined,
        },
        { onSuccess: complete, onError },
      );
      return;
    }
    if (kind === "engagement") {
      if (
        !packageWindowIsSet ||
        !packagePreparationStartDate ||
        !latestAllowedReadyDate ||
        !serviceReadyByDate ||
        serviceReadyByDate < packagePreparationStartDate ||
        serviceReadyByDate > latestAllowedReadyDate ||
        serviceDateBeforeDeliverable ||
        (hasServiceDeliverable &&
          (!serviceDeliverable.dueDate ||
            serviceDeliverable.dueDate < packagePreparationStartDate ||
            serviceDeliverable.dueDate > latestAllowedReadyDate ||
            serviceDeliverable.dueDate > serviceReadyByDate))
      ) {
        return;
      }
      engage.mutate(
        {
          packageId,
          name,
          brief: description,
          sourcingRoute: sourcingRoute as ServiceSourcingRoute,
          completionCheck: completionCheck.trim() || undefined,
          estimatedAmount: Number(amount),
          coordinatorPackageMemberId: serviceCoordinatorId!,
          targetDeliveryDate: serviceReadyByDate,
          scheduleWindow: serviceScheduleWindow || undefined,
          deliverables: hasServiceDeliverable
            ? [serviceDeliverableInput(serviceDeliverable)]
            : [],
        },
        { onSuccess: complete, onError },
      );
      return;
    }
    if (kind === "deliverable") {
      if (
        !packageWindowIsSet ||
        !packagePreparationStartDate ||
        !latestAllowedReadyDate ||
        !date ||
        date < packagePreparationStartDate ||
        date > latestAllowedReadyDate ||
        linkedServiceReadyByOutsidePackageWindow ||
        deliverableDateAfterService
      ) {
        return;
      }
      deliver.mutate(
        {
          packageId,
          // An output opened from a service retains that link. A package-level
          // output leaves the service ID undefined.
          serviceEngagementId: initialServiceEngagementId,
          name,
          description: description || undefined,
          acceptanceCriteria: criteria,
          ownerPackageMemberId: deliverableOwnerId!,
          dueDate: date || undefined,
          timingProfile: "PRE_EVENT",
          deemedAcceptanceEnabled: deemedEnabled,
          // Only meaningful when deemed-acceptance is on; the backend clamps to
          // a minimum of 1 and falls back to 5 for a non-numeric value.
          deemedAcceptanceDays: deemedEnabled
            ? Number(deemedDays) || 5
            : undefined,
        },
        { onSuccess: complete, onError },
      );
      return;
    }
    if (
      !packageWindowIsSet ||
      !packagePreparationStartDate ||
      !latestAllowedReadyDate ||
      !date ||
      date < packagePreparationStartDate ||
      date > latestAllowedReadyDate
    ) {
      return;
    }
    createTask.mutate(
      {
        packageId,
        title: name,
        description: description || undefined,
        assignedPackageMemberId: taskOwnerId,
        dueDate: date || undefined,
      },
      { onSuccess: complete, onError },
    );
  }

  return (
    <AppDialog
      className={cn("sm:max-w-lg")}
      footer={
        <div className={cn("flex justify-end gap-2")}>
          <ActionButton
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </ActionButton>
          {missingBudgetPurpose ? (
            // The only useful action here is creating the thing that's missing.
            <ActionButton
              type="button"
              onClick={() => onChangeKind?.("allocation")}
            >
              Set aside package budget
            </ActionButton>
          ) : (
            <ActionButton
              type="button"
              isDisabled={
                pending ||
                (kind !== "allocation" && !name.trim()) ||
                (kind === "engagement" && !description.trim()) ||
                (kind === "engagement" && !serviceCoordinatorId) ||
                (kind === "engagement" && !serviceScheduleWindow) ||
                (kind === "engagement" && !sourcingRoute) ||
                (kind === "engagement" &&
                  (!packageWindowIsSet ||
                    !serviceReadyByDate ||
                    serviceDateOutsidePackageWindow ||
                    serviceDateBeforeDeliverable)) ||
                (kind === "engagement" &&
                  hasServiceDeliverable &&
                  !validDeliverableDraft(serviceDeliverable)) ||
                (kind === "engagement" &&
                  hasServiceDeliverable &&
                  (!packageWindowIsSet ||
                    !serviceDeliverable.dueDate ||
                    serviceDeliverable.dueDate < packagePreparationStartDate! ||
                    !latestAllowedReadyDate ||
                    serviceDeliverable.dueDate > latestAllowedReadyDate ||
                    serviceDeliverable.dueDate > serviceReadyByDate)) ||
                (kind === "engagement" &&
                  !hasServiceDeliverable &&
                  !completionCheck.trim()) ||
                (kind === "deliverable" &&
                  (!criteria.trim() ||
                    !deliverableOwnerId ||
                    !date ||
                    !packageWindowIsSet ||
                    dateOutsidePackageWindow ||
                    linkedServiceReadyByOutsidePackageWindow ||
                    deliverableDateAfterService)) ||
                (kind === "task" &&
                  (!date || !packageWindowIsSet || dateOutsidePackageWindow)) ||
                ((kind === "allocation" || kind === "ledger") &&
                  (!amount || Number.isNaN(Number(amount)))) ||
                (kind === "engagement" &&
                  (!amount || Number.isNaN(Number(amount)))) ||
                (kind === "ledger" && !allocationId)
              }
              isLoading={pending}
              onClick={submit}
            >
              {pending
                ? "Saving…"
                : kind === "allocation"
                  ? "Set package budget"
                  : kind === "engagement"
                    ? "Add service and deliverable"
                    : kind === "deliverable"
                      ? "Add deliverable"
                      : "Add to package"}
            </ActionButton>
          )}
        </div>
      }
      open={kind !== null}
      title={
        kind === "deliverable" && initialServiceEngagementId
          ? "Add a service deliverable"
          : kind
            ? TITLES[kind]
            : "Add to package"
      }
      onOpenChange={onOpenChange}
    >
      {missingBudgetPurpose ? (
        <InlineNotice title="Set aside package budget first" tone="info">
          A cost estimate records what this package is now expected to spend
          against a budget purpose you have already set aside. This package does
          not have one yet, so there is nothing to record the estimate against.
          Set aside the package budget first, then come back and log the
          estimate against it.
        </InlineNotice>
      ) : (
        <div className={cn("space-y-4")}>
          {kind !== "allocation" ? (
            <FormControl>
              <FormControlLabel htmlFor="package-record-name">
                {kind === "task"
                  ? "Task"
                  : kind === "ledger"
                    ? "Estimate name"
                    : "Name"}
              </FormControlLabel>
              <TextInput
                id="package-record-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </FormControl>
          ) : null}

          {kind === "allocation" ? (
            <>
              <FormControl>
                <FormControlLabel htmlFor="package-record-amount">
                  Planned package budget
                </FormControlLabel>
                <TextInput
                  id="package-record-amount"
                  min="0"
                  type="number"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                />
              </FormControl>
              <p className={cn("text-xs text-foreground-muted")}>
                Funding: {BUDGET_TREATMENT_LABELS[budgetTreatment]}. Update this
                in package setup.
              </p>
              <FormControl>
                <FormControlLabel htmlFor="package-record-description">
                  Planning note{" "}
                  <span className={cn("text-foreground-muted")}>
                    (optional)
                  </span>
                </FormControlLabel>
                <TextAreaInput
                  id="package-record-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </FormControl>
            </>
          ) : null}

          {kind === "ledger" ? (
            <>
              <FormControl>
                <FormControlLabel>
                  Which budget purpose does this estimate belong to?
                </FormControlLabel>
                <SelectControl
                  value={allocationId}
                  onValueChange={setAllocationId}
                >
                  <SelectControlTrigger>
                    <SelectControlValue placeholder="Choose a package budget purpose" />
                  </SelectControlTrigger>
                  <SelectControlContent>
                    {allocations.map((allocation) => (
                      <SelectControlItem
                        key={allocation.id}
                        value={allocation.id}
                      >
                        {allocation.label}
                      </SelectControlItem>
                    ))}
                  </SelectControlContent>
                </SelectControl>
              </FormControl>
              <FormControl>
                <FormControlLabel htmlFor="package-record-ledger-amount">
                  Amount
                </FormControlLabel>
                <TextInput
                  id="package-record-ledger-amount"
                  min="0"
                  type="number"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                />
              </FormControl>
            </>
          ) : null}

          {kind === "engagement" ? (
            <FormControl>
              <FormControlLabel>Sourcing route</FormControlLabel>
              <SelectControl
                value={sourcingRoute}
                onValueChange={(value) =>
                  setSourcingRoute(value as ServiceSourcingRoute)
                }
              >
                <SelectControlTrigger>
                  <SelectControlValue placeholder="Choose how this service will be sourced" />
                </SelectControlTrigger>
                <SelectControlContent>
                  <SelectControlItem value="RFP">
                    Request supplier quotes
                  </SelectControlItem>
                  <SelectControlItem value="DIRECT_BOOKING">
                    Direct booking
                  </SelectControlItem>
                  <SelectControlItem disabled value="OTHER_ARRANGEMENT">
                    Other arrangement (unavailable)
                  </SelectControlItem>
                </SelectControlContent>
              </SelectControl>
              <p className="m-0 text-sm text-foreground-muted">
                Other arrangement is unavailable because it does not store
                supporting documents. Choose supplier quotes or direct booking.
              </p>
            </FormControl>
          ) : null}

          {kind === "engagement" ? (
            <FormControl>
              <FormControlLabel>Event coverage</FormControlLabel>
              <SelectControl
                value={serviceScheduleWindow}
                onValueChange={(value) =>
                  setServiceScheduleWindow(value as PackageScheduleWindow)
                }
              >
                <SelectControlTrigger>
                  <SelectControlValue placeholder="Choose when this service supports the event" />
                </SelectControlTrigger>
                <SelectControlContent>
                  {Object.entries(PACKAGE_SCHEDULE_WINDOW_LABELS).map(
                    ([value, label]) => (
                      <SelectControlItem key={value} value={value}>
                        {label}
                      </SelectControlItem>
                    ),
                  )}
                </SelectControlContent>
              </SelectControl>
              <p className="m-0 text-xs text-foreground-muted">
                This describes when the service is needed; its readiness date
                still has to fit inside the package window.
              </p>
            </FormControl>
          ) : null}

          {kind === "engagement" ? (
            <FormControl>
              <FormControlLabel htmlFor="package-record-service-estimate">
                Service estimate
              </FormControlLabel>
              <TextInput
                id="package-record-service-estimate"
                min="0"
                type="number"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
            </FormControl>
          ) : null}

          {kind !== "allocation" ? (
            <FormControl>
              <FormControlLabel htmlFor="package-record-description">
                {kind === "engagement"
                  ? "Provider service brief"
                  : "Description"}
              </FormControlLabel>
              <TextAreaInput
                id="package-record-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </FormControl>
          ) : null}

          {kind === "engagement" ? (
            <FormControl>
              <FormControlLabel htmlFor="package-record-completion-check">
                Service completion check (optional)
              </FormControlLabel>
              <TextAreaInput
                id="package-record-completion-check"
                value={completionCheck}
                onChange={(event) => setCompletionCheck(event.target.value)}
              />
              <p className="text-xs text-foreground-muted">
                Use this when the provider completes the service without handing
                over a separate output. Otherwise, define a service deliverable.
              </p>
            </FormControl>
          ) : null}

          {kind === "deliverable" ? (
            <FormControl>
              <FormControlLabel htmlFor="package-record-criteria">
                Acceptance criteria
              </FormControlLabel>
              <TextAreaInput
                id="package-record-criteria"
                value={criteria}
                onChange={(event) => setCriteria(event.target.value)}
              />
            </FormControl>
          ) : null}

          {kind === "engagement" ? (
            <FormControl>
              <FormControlLabel htmlFor="service-coordinator">
                Service coordinator
              </FormControlLabel>
              {serviceCoordinators.length ? (
                <SelectControl
                  value={serviceCoordinatorId}
                  onValueChange={setServiceCoordinatorId}
                >
                  <SelectControlTrigger id="service-coordinator">
                    <SelectControlValue placeholder="Choose a service coordinator" />
                  </SelectControlTrigger>
                  <SelectControlContent>
                    {serviceCoordinators.map((coordinator) => (
                      <SelectControlItem
                        key={coordinator.packageMemberId}
                        value={coordinator.packageMemberId}
                      >
                        {coordinator.name}
                      </SelectControlItem>
                    ))}
                  </SelectControlContent>
                </SelectControl>
              ) : (
                <InlineNotice
                  title="Add a service coordinator first"
                  tone="info"
                >
                  Choose a Package Lead or Service coordinator in the package
                  Team section, then return here.
                </InlineNotice>
              )}
            </FormControl>
          ) : null}

          {kind === "deliverable" ? (
            <FormControl>
              <FormControlLabel htmlFor="output-owner">
                Output owner
              </FormControlLabel>
              {taskAssignees.length ? (
                <SelectControl
                  value={deliverableOwnerId}
                  onValueChange={setDeliverableOwnerId}
                >
                  <SelectControlTrigger id="output-owner">
                    <SelectControlValue placeholder="Choose who prepares this output" />
                  </SelectControlTrigger>
                  <SelectControlContent>
                    {taskAssignees.map((owner) => (
                      <SelectControlItem
                        key={owner.packageMemberId}
                        value={owner.packageMemberId}
                      >
                        {owner.name}
                      </SelectControlItem>
                    ))}
                  </SelectControlContent>
                </SelectControl>
              ) : (
                <InlineNotice
                  title="Establish the package team first"
                  tone="info"
                >
                  Add an Accountable, Responsible, or Contributor member in the
                  Team section before defining an owned output.
                </InlineNotice>
              )}
            </FormControl>
          ) : null}

          {kind === "deliverable" && initialServiceEngagementId ? (
            <p className={cn("text-sm text-foreground-muted")}>
              This deliverable will be tracked under{" "}
              {serviceEngagements.find(
                (service) => service.id === initialServiceEngagementId,
              )?.name ?? "the new provider service"}
              .
            </p>
          ) : null}

          {/*
          Slice 2 timing + deemed-acceptance config. The timing profile decides
          how the deemed-acceptance window is computed (pre-event work is capped
          at the event start); the switch turns off auto-accept for high-stakes
          outputs that must be signed off by a person; the N-days field tunes the
          window when auto-accept is on.
        */}
          {kind === "deliverable" ? (
            <>
              <p className="m-0 text-xs text-foreground-muted">
                Readiness phase: Before event. This output is prepared and
                accepted within the package window.
              </p>

              <SwitchControl
                checked={deemedEnabled}
                description="When enabled, a submitted output can be accepted automatically after the selected number of days."
                id="package-record-deemed"
                label="Allow auto-accept if left unreviewed"
                onCheckedChange={setDeemedEnabled}
              />

              {deemedEnabled ? (
                <FormControl>
                  <FormControlLabel htmlFor="package-record-deemed-days">
                    Days before auto-accept
                  </FormControlLabel>
                  <TextInput
                    id="package-record-deemed-days"
                    min="1"
                    type="number"
                    value={deemedDays}
                    onChange={(event) => setDeemedDays(event.target.value)}
                  />
                </FormControl>
              ) : null}
            </>
          ) : null}

          {kind === "task" ? (
            <FormControl>
              <FormControlLabel>Assignee</FormControlLabel>
              <SelectControl value={taskOwnerId} onValueChange={setTaskOwnerId}>
                <SelectControlTrigger>
                  <SelectControlValue placeholder="Unassigned" />
                </SelectControlTrigger>
                <SelectControlContent>
                  {taskAssignees.map((assignee) => (
                    <SelectControlItem
                      key={assignee.packageMemberId}
                      value={assignee.packageMemberId}
                    >
                      {assignee.name}
                    </SelectControlItem>
                  ))}
                </SelectControlContent>
              </SelectControl>
            </FormControl>
          ) : null}

          {kind !== "allocation" && kind !== "engagement" ? (
            <FormControl>
              <FormControlLabel htmlFor="package-record-date">
                {kind === "ledger" ? "Effective date" : "Due date"}
              </FormControlLabel>
              <DatePicker
                disabled={
                  (kind === "task" || kind === "deliverable") &&
                  (!packageWindowIsSet ||
                    linkedServiceReadyByOutsidePackageWindow)
                }
                maxDate={
                  kind === "task" || kind === "deliverable"
                    ? kind === "deliverable" && initialServiceEngagementId
                      ? (linkedServiceDueDateLimit ?? undefined)
                      : (latestAllowedReadyDate ?? undefined)
                    : undefined
                }
                minDate={
                  kind === "task" || kind === "deliverable"
                    ? (packagePreparationStartDate ?? undefined)
                    : undefined
                }
                onChange={setDate}
                placeholder="Select date"
                value={date}
              />
              {(kind === "task" || kind === "deliverable") &&
              !packageWindowIsSet ? (
                <InlineNotice
                  title="Set the package readiness window first"
                  tone="warning"
                >
                  Set the package readiness window and event start date first.
                  Tasks and outputs must be ready before the event begins.
                </InlineNotice>
              ) : dateOutsidePackageWindow ? (
                <InlineNotice
                  title="Due date is outside the package window"
                  tone="warning"
                >
                  Choose a due date from{" "}
                  {formatEventWindowDate(packagePreparationStartDate!)}
                  {" through "}
                  {formatEventWindowDate(latestAllowedReadyDate!)}. Package work
                  must be ready before the event begins.
                </InlineNotice>
              ) : linkedServiceReadyByOutsidePackageWindow ? (
                <InlineNotice
                  title="Set a valid service ready-by date first"
                  tone="warning"
                >
                  This service must be ready within the package window before
                  its deliverable can be scheduled.
                </InlineNotice>
              ) : deliverableDateAfterService ? (
                <InlineNotice
                  title="Due date is after the service ready-by date"
                  tone="warning"
                >
                  Choose a date on or before{" "}
                  {formatEventWindowDate(linkedServiceReadyByDate!)}.
                </InlineNotice>
              ) : null}
            </FormControl>
          ) : null}
          {kind === "engagement" ? (
            <FormControl>
              <FormControlLabel htmlFor="package-record-service-ready-by">
                Service ready by
              </FormControlLabel>
              <DatePicker
                disabled={!packageWindowIsSet}
                id="package-record-service-ready-by"
                maxDate={latestAllowedReadyDate}
                minDate={serviceReadyByMinimum ?? undefined}
                onChange={setServiceReadyByDate}
                placeholder="Choose when this service must be ready"
                value={serviceReadyByDate}
              />
              {!packageWindowIsSet ? (
                <InlineNotice
                  title="Set the package window first"
                  tone="warning"
                >
                  A service readiness date must fall inside its package window
                  and before the event.
                </InlineNotice>
              ) : serviceDateOutsidePackageWindow ? (
                <InlineNotice
                  title="Service date is outside the package window"
                  tone="warning"
                >
                  Choose a date from{" "}
                  {formatEventWindowDate(packagePreparationStartDate!)}
                  {" through "}
                  {formatEventWindowDate(latestAllowedReadyDate!)}. Finish
                  service preparation before the event begins.
                </InlineNotice>
              ) : serviceDateBeforeDeliverable ? (
                <InlineNotice
                  title="Service date is before its deliverable due date"
                  tone="warning"
                >
                  Set the service date to{" "}
                  {formatEventWindowDate(serviceDeliverable.dueDate)} or later,
                  or move the deliverable earlier.
                </InlineNotice>
              ) : (
                <p className="m-0 text-xs text-foreground-muted">
                  The supplier, agreed terms, and handoff plan should be in
                  place by this date. It can be earlier than the package
                  deadline, but not later than{" "}
                  {formatEventWindowDate(latestAllowedReadyDate!)}.
                </p>
              )}
            </FormControl>
          ) : null}
          {kind === "engagement" ? (
            <section aria-label="Service deliverable" className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Icon name="DocumentText" size={16} />
                  Service deliverable
                </h3>
                <ActionButton
                  type="button"
                  onClick={() =>
                    setHasServiceDeliverable((current) => !current)
                  }
                  size="sm"
                  variant="ghost"
                >
                  {hasServiceDeliverable
                    ? "No separate output"
                    : "Add service deliverable"}
                </ActionButton>
              </div>
              {hasServiceDeliverable ? (
                <DeliverableDefinitionFields
                  preparationStartDate={packagePreparationStartDate}
                  readyByDate={packageReadyByDate}
                  eventStartDate={eventStartDate}
                  serviceReadyByDate={serviceReadyByDate || null}
                  idPrefix="new-service-deliverable"
                  onChange={setServiceDeliverable}
                  ownerOptions={taskAssignees}
                  value={serviceDeliverable}
                />
              ) : (
                <p className="m-0 text-sm text-foreground-muted">
                  No separate output will be handed over. Enter a service
                  completion check above.
                </p>
              )}
            </section>
          ) : null}
        </div>
      )}
    </AppDialog>
  );
}
