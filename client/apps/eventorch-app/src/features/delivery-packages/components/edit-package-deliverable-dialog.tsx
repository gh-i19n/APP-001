"use client";

import { useUpdatePackageDeliverableMutation } from "@/features/delivery-packages/hooks/use-planning";
import { formatEventWindowDate } from "@/features/delivery-packages/utilities/package-readiness-action";
import { packageReadinessDateLimit } from "@/features/delivery-packages/utilities/package-schedule-phase";
import type { PackageMemberOption } from "@/features/delivery-packages/utilities/package-team-options";
import { DELIVERABLE_TIMING_LABELS } from "@/features/delivery-packages/utilities/planner-language";
import { feedback } from "@/infrastructure/services/feedback";
import type {
  PackageDeliverable,
  PackageScheduleWindow,
} from "@eventorch/api/contracts/coordination-commercial";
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
import { useEffect, useRef, useState } from "react";

interface EditPackageDeliverableDialogProps {
  readonly eventId: string;
  readonly packageId: string;
  readonly packagePreparationStartDate: string | null;
  readonly packageReadyByDate: string | null;
  readonly eventStartDate: string | null;
  readonly deliverable: PackageDeliverable | null;
  readonly serviceReadyByDate?: string | null;
  readonly ownerOptions: readonly PackageMemberOption[];
  readonly onOpenChange: (open: boolean) => void;
}

/** Edits an unfinished deliverable's definition while preserving its lifecycle history. */
export function EditPackageDeliverableDialog({
  eventId,
  packageId,
  packagePreparationStartDate,
  packageReadyByDate,
  eventStartDate,
  deliverable,
  serviceReadyByDate,
  ownerOptions,
  onOpenChange,
}: EditPackageDeliverableDialogProps) {
  const update = useUpdatePackageDeliverableMutation(eventId);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [criteria, setCriteria] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [timingProfile, setTimingProfile] =
    useState<PackageScheduleWindow>("PRE_EVENT");
  const [deemedEnabled, setDeemedEnabled] = useState(false);
  const [deemedDays, setDeemedDays] = useState("5");
  const initializedDeliverableId = useRef<string | null>(null);

  const latestAllowedReadyDate = packageReadinessDateLimit(
    packageReadyByDate,
    eventStartDate,
  );
  const hasServiceDateConstraint = Boolean(deliverable?.serviceEngagementId);
  const effectiveServiceReadyByDate = hasServiceDateConstraint
    ? (serviceReadyByDate ?? packageReadyByDate)
    : null;
  const latestAllowedDueDate =
    hasServiceDateConstraint &&
    effectiveServiceReadyByDate &&
    latestAllowedReadyDate
      ? effectiveServiceReadyByDate < latestAllowedReadyDate
        ? effectiveServiceReadyByDate
        : latestAllowedReadyDate
      : latestAllowedReadyDate;
  const packageWindowIsSet = Boolean(
    packagePreparationStartDate &&
    latestAllowedReadyDate &&
    packagePreparationStartDate <= latestAllowedReadyDate,
  );
  const dueOutsidePackageWindow = Boolean(
    dueDate &&
    packageWindowIsSet &&
    (dueDate < packagePreparationStartDate! ||
      dueDate > latestAllowedReadyDate!),
  );
  const dueAfterServiceReadyBy = Boolean(
    hasServiceDateConstraint &&
    effectiveServiceReadyByDate &&
    dueDate &&
    dueDate > effectiveServiceReadyByDate,
  );
  const serviceReadyByOutsidePackageWindow = Boolean(
    hasServiceDateConstraint &&
    (!effectiveServiceReadyByDate ||
      !packageWindowIsSet ||
      effectiveServiceReadyByDate < packagePreparationStartDate! ||
      effectiveServiceReadyByDate > latestAllowedReadyDate!),
  );

  useEffect(() => {
    if (!deliverable) {
      initializedDeliverableId.current = null;
      return;
    }
    if (initializedDeliverableId.current === deliverable.id) return;
    initializedDeliverableId.current = deliverable.id;
    setName(deliverable.name);
    setDescription(deliverable.description ?? "");
    setCriteria(deliverable.acceptanceCriteria);
    setOwnerId(deliverable.ownerPackageMemberId ?? "");
    setDueDate(deliverable.dueDate ?? "");
    setTimingProfile(deliverable.timingProfile);
    setDeemedEnabled(deliverable.deemedAcceptanceEnabled);
    setDeemedDays(String(deliverable.deemedAcceptanceDays));
  }, [deliverable]);

  function submit() {
    if (
      !deliverable ||
      !packageWindowIsSet ||
      !packagePreparationStartDate ||
      !latestAllowedReadyDate ||
      !dueDate ||
      dueDate < packagePreparationStartDate ||
      dueDate > latestAllowedReadyDate ||
      serviceReadyByOutsidePackageWindow ||
      dueAfterServiceReadyBy
    ) {
      return;
    }
    update.mutate(
      {
        packageId,
        deliverableId: deliverable.id,
        serviceEngagementId: deliverable.serviceEngagementId ?? undefined,
        name: name.trim(),
        description: description.trim() || undefined,
        acceptanceCriteria: criteria.trim(),
        ownerPackageMemberId: ownerId,
        dueDate: dueDate || undefined,
        timingProfile,
        deemedAcceptanceEnabled: deemedEnabled,
        deemedAcceptanceDays: Number(deemedDays),
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          feedback.success("Deliverable updated");
        },
        onError: (error) =>
          feedback.error(error, "Unable to update the deliverable."),
      },
    );
  }

  const invalid =
    !name.trim() ||
    !criteria.trim() ||
    !ownerId ||
    !dueDate ||
    !packageWindowIsSet ||
    dueOutsidePackageWindow ||
    serviceReadyByOutsidePackageWindow ||
    dueAfterServiceReadyBy ||
    !deemedDays ||
    Number.isNaN(Number(deemedDays)) ||
    Number(deemedDays) < 1;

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
          <ActionButton
            type="button"
            isDisabled={update.isPending || invalid}
            isLoading={update.isPending}
            onClick={submit}
          >
            {update.isPending ? "Saving…" : "Save changes"}
          </ActionButton>
        </div>
      }
      open={deliverable !== null}
      title={
        deliverable?.serviceEngagementId
          ? "Edit service deliverable"
          : "Edit deliverable"
      }
      onOpenChange={onOpenChange}
    >
      <div className={cn("space-y-4")}>
        <FormControl>
          <FormControlLabel htmlFor="edit-deliverable-name">
            Name
          </FormControlLabel>
          <TextInput
            id="edit-deliverable-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </FormControl>
        <FormControl>
          <FormControlLabel htmlFor="edit-deliverable-description">
            Description
          </FormControlLabel>
          <TextAreaInput
            id="edit-deliverable-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </FormControl>
        <FormControl>
          <FormControlLabel htmlFor="edit-deliverable-criteria">
            Acceptance criteria
          </FormControlLabel>
          <TextAreaInput
            id="edit-deliverable-criteria"
            value={criteria}
            onChange={(event) => setCriteria(event.target.value)}
          />
        </FormControl>
        <FormControl>
          <FormControlLabel>Output owner</FormControlLabel>
          <SelectControl value={ownerId} onValueChange={setOwnerId}>
            <SelectControlTrigger>
              <SelectControlValue placeholder="Choose who prepares this output" />
            </SelectControlTrigger>
            <SelectControlContent>
              {ownerOptions.map((owner) => (
                <SelectControlItem
                  key={owner.packageMemberId}
                  value={owner.packageMemberId}
                >
                  {owner.name}
                </SelectControlItem>
              ))}
            </SelectControlContent>
          </SelectControl>
        </FormControl>
        <div className={cn("grid gap-4 sm:grid-cols-2")}>
          <FormControl>
            <FormControlLabel>When is this due?</FormControlLabel>
            <SelectControl
              value={timingProfile}
              onValueChange={(value) =>
                setTimingProfile(value as PackageScheduleWindow)
              }
            >
              <SelectControlTrigger>
                <SelectControlValue />
              </SelectControlTrigger>
              <SelectControlContent>
                {Object.entries(DELIVERABLE_TIMING_LABELS).map(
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
            <FormControlLabel>Due date</FormControlLabel>
            <DatePicker
              disabled={
                !packageWindowIsSet || serviceReadyByOutsidePackageWindow
              }
              maxDate={latestAllowedDueDate ?? undefined}
              minDate={packagePreparationStartDate ?? undefined}
              onChange={setDueDate}
              placeholder="Select date"
              value={dueDate}
            />
            {!packageWindowIsSet ? (
              <InlineNotice
                title="Set the package readiness window first"
                tone="warning"
              >
                Set the package readiness window and event start date first.
                Outputs must be due before the event.
              </InlineNotice>
            ) : dueOutsidePackageWindow ? (
              <InlineNotice
                title="Due date is outside the package window"
                tone="warning"
              >
                {`Choose a date from ${formatEventWindowDate(packagePreparationStartDate!)} through ${formatEventWindowDate(latestAllowedReadyDate!)}. Package preparation must finish before the event starts.`}
              </InlineNotice>
            ) : serviceReadyByOutsidePackageWindow ? (
              <InlineNotice
                title="Set a valid service ready-by date first"
                tone="warning"
              >
                This service must be ready within the package window before its
                deliverable can be scheduled.
              </InlineNotice>
            ) : dueAfterServiceReadyBy ? (
              <InlineNotice
                title="Due date is after the service ready-by date"
                tone="warning"
              >
                Choose a date on or before{" "}
                {formatEventWindowDate(effectiveServiceReadyByDate!)}.
              </InlineNotice>
            ) : null}
          </FormControl>
        </div>
        <SwitchControl
          checked={deemedEnabled}
          description="When enabled, a submitted output can be accepted automatically after the selected number of days."
          id="edit-deliverable-deemed"
          label="Allow auto-accept if left unreviewed"
          onCheckedChange={setDeemedEnabled}
        />
        {deemedEnabled ? (
          <FormControl>
            <FormControlLabel htmlFor="edit-deliverable-deemed-days">
              Days before auto-accept
            </FormControlLabel>
            <TextInput
              id="edit-deliverable-deemed-days"
              min="1"
              type="number"
              value={deemedDays}
              onChange={(event) => setDeemedDays(event.target.value)}
            />
          </FormControl>
        ) : null}
      </div>
    </AppDialog>
  );
}
