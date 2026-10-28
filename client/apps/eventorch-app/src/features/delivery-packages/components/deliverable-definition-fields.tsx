"use client";

import { formatEventWindowDate } from "@/features/delivery-packages/utilities/package-readiness-action";
import { packageReadinessDateLimit } from "@/features/delivery-packages/utilities/package-schedule-phase";
import type { PackageMemberOption } from "@/features/delivery-packages/utilities/package-team-options";
import type {
  PackageDeliverable,
  PackageScheduleWindow,
  ServiceDeliverableInput,
} from "@eventorch/api/contracts/coordination-commercial";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { DatePicker } from "@eventorch/ui/components/inputs/index";
import {
  FormControl,
  FormControlGroup,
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

export interface DeliverableDraft {
  readonly id?: string;
  readonly name: string;
  readonly description: string;
  readonly acceptanceCriteria: string;
  readonly ownerPackageMemberId: string;
  readonly dueDate: string;
  readonly timingProfile: PackageScheduleWindow;
  readonly deemedAcceptanceEnabled: boolean;
  readonly deemedAcceptanceDays: string;
}

export function emptyDeliverableDraft(): DeliverableDraft {
  return {
    name: "",
    description: "",
    acceptanceCriteria: "",
    ownerPackageMemberId: "",
    dueDate: "",
    timingProfile: "PRE_EVENT",
    deemedAcceptanceEnabled: false,
    deemedAcceptanceDays: "5",
  };
}

export function deliverableDraftFrom(
  deliverable: PackageDeliverable,
): DeliverableDraft {
  return {
    id: deliverable.id,
    name: deliverable.name,
    description: deliverable.description ?? "",
    acceptanceCriteria: deliverable.acceptanceCriteria,
    ownerPackageMemberId: deliverable.ownerPackageMemberId ?? "",
    dueDate: deliverable.dueDate ?? "",
    timingProfile: deliverable.timingProfile,
    deemedAcceptanceEnabled: deliverable.deemedAcceptanceEnabled,
    deemedAcceptanceDays: String(deliverable.deemedAcceptanceDays),
  };
}

export function validDeliverableDraft(draft: DeliverableDraft): boolean {
  const days = Number(draft.deemedAcceptanceDays);
  return Boolean(
    draft.name.trim() &&
    draft.acceptanceCriteria.trim() &&
    draft.ownerPackageMemberId &&
    draft.dueDate &&
    (!draft.deemedAcceptanceEnabled || (Number.isInteger(days) && days >= 1)),
  );
}

export function serviceDeliverableInput(
  draft: DeliverableDraft,
): ServiceDeliverableInput {
  return {
    id: draft.id,
    name: draft.name.trim(),
    description: draft.description.trim() || undefined,
    acceptanceCriteria: draft.acceptanceCriteria.trim(),
    ownerPackageMemberId: draft.ownerPackageMemberId,
    dueDate: draft.dueDate || undefined,
    timingProfile: "PRE_EVENT",
    deemedAcceptanceEnabled: draft.deemedAcceptanceEnabled,
    deemedAcceptanceDays: draft.deemedAcceptanceEnabled
      ? Number(draft.deemedAcceptanceDays)
      : 5,
  };
}

interface DeliverableDefinitionFieldsProps {
  readonly value: DeliverableDraft;
  readonly onChange: (value: DeliverableDraft) => void;
  readonly ownerOptions: readonly PackageMemberOption[];
  readonly idPrefix: string;
  readonly preparationStartDate?: string | null;
  readonly readyByDate?: string | null;
  readonly eventStartDate?: string | null;
  /** Set when this output belongs to a service; its due date cannot be later. */
  readonly serviceReadyByDate?: string | null;
}

/** Shared output definition for package outputs and provider-service outputs. */
export function DeliverableDefinitionFields({
  value,
  onChange,
  ownerOptions,
  idPrefix,
  preparationStartDate,
  readyByDate,
  eventStartDate,
  serviceReadyByDate,
}: DeliverableDefinitionFieldsProps) {
  const packageLatestAllowedDate = packageReadinessDateLimit(
    readyByDate,
    eventStartDate,
  );
  const hasServiceDateConstraint = serviceReadyByDate !== undefined;
  const latestAllowedDate = hasServiceDateConstraint
    ? serviceReadyByDate && packageLatestAllowedDate
      ? serviceReadyByDate < packageLatestAllowedDate
        ? serviceReadyByDate
        : packageLatestAllowedDate
      : (serviceReadyByDate ?? null)
    : packageLatestAllowedDate;
  const serviceDateMissing = hasServiceDateConstraint && !serviceReadyByDate;
  const outsideReadinessWindow = Boolean(
    value.dueDate &&
    preparationStartDate &&
    packageLatestAllowedDate &&
    (value.dueDate < preparationStartDate ||
      value.dueDate > packageLatestAllowedDate),
  );
  const afterServiceReadyBy = Boolean(
    serviceReadyByDate && value.dueDate && value.dueDate > serviceReadyByDate,
  );
  const update = <K extends keyof DeliverableDraft>(
    key: K,
    next: DeliverableDraft[K],
  ) => onChange({ ...value, [key]: next });

  return (
    <FormControlGroup className="gap-4">
      <FormControl>
        <FormControlLabel htmlFor={`${idPrefix}-name`}>
          Deliverable name
        </FormControlLabel>
        <TextInput
          id={`${idPrefix}-name`}
          value={value.name}
          onChange={(event) => update("name", event.target.value)}
        />
      </FormControl>
      <FormControl>
        <FormControlLabel htmlFor={`${idPrefix}-description`}>
          Description
        </FormControlLabel>
        <TextAreaInput
          id={`${idPrefix}-description`}
          value={value.description}
          onChange={(event) => update("description", event.target.value)}
        />
      </FormControl>
      <FormControl>
        <FormControlLabel htmlFor={`${idPrefix}-criteria`}>
          Acceptance criteria
        </FormControlLabel>
        <TextAreaInput
          id={`${idPrefix}-criteria`}
          value={value.acceptanceCriteria}
          onChange={(event) => update("acceptanceCriteria", event.target.value)}
        />
      </FormControl>
      <FormControl>
        <FormControlLabel htmlFor={`${idPrefix}-owner`}>
          Output owner
        </FormControlLabel>
        <SelectControl
          value={value.ownerPackageMemberId || undefined}
          onValueChange={(owner) => update("ownerPackageMemberId", owner)}
        >
          <SelectControlTrigger id={`${idPrefix}-owner`}>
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
      <FormControl>
        <FormControlLabel htmlFor={`${idPrefix}-date`}>
          Due date
        </FormControlLabel>
        <DatePicker
          disabled={
            !preparationStartDate ||
            !latestAllowedDate ||
            preparationStartDate > latestAllowedDate ||
            serviceDateMissing
          }
          maxDate={latestAllowedDate ?? undefined}
          minDate={preparationStartDate ?? undefined}
          onChange={(date) => update("dueDate", date)}
          placeholder="Select date"
          value={value.dueDate}
        />
        {!preparationStartDate ||
        !latestAllowedDate ||
        preparationStartDate > latestAllowedDate ? (
          <InlineNotice
            title="Set the package readiness window first"
            tone="warning"
          >
            Set the package window and event start date before scheduling an
            output.
          </InlineNotice>
        ) : outsideReadinessWindow ? (
          <InlineNotice
            title="Due date is outside the readiness window"
            tone="warning"
          >
            {`Choose a date from ${formatEventWindowDate(preparationStartDate)} through ${formatEventWindowDate(latestAllowedDate)}. All package work must be ready before the event starts.`}
          </InlineNotice>
        ) : serviceDateMissing ? (
          <InlineNotice
            title="Set the service ready-by date first"
            tone="warning"
          >
            A service deliverable must be due on or before its service ready-by
            date.
          </InlineNotice>
        ) : afterServiceReadyBy ? (
          <InlineNotice
            title="Due date is after the service ready-by date"
            tone="warning"
          >
            Choose a date on or before{" "}
            {formatEventWindowDate(serviceReadyByDate!)}.
          </InlineNotice>
        ) : null}
      </FormControl>
      <SwitchControl
        checked={value.deemedAcceptanceEnabled}
        description="A submitted output can be accepted automatically after the selected number of days."
        id={`${idPrefix}-deemed`}
        label="Allow auto-accept if left unreviewed"
        onCheckedChange={(enabled) =>
          update("deemedAcceptanceEnabled", enabled)
        }
      />
      {value.deemedAcceptanceEnabled ? (
        <FormControl>
          <FormControlLabel htmlFor={`${idPrefix}-days`}>
            Days before auto-accept
          </FormControlLabel>
          <TextInput
            id={`${idPrefix}-days`}
            min="1"
            type="number"
            value={value.deemedAcceptanceDays}
            onChange={(event) =>
              update("deemedAcceptanceDays", event.target.value)
            }
          />
        </FormControl>
      ) : null}
    </FormControlGroup>
  );
}
