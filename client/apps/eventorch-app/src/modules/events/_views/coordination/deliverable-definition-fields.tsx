"use client";

import { Field, FieldGroup, FieldLabel } from "@eventorch/ui/components/field";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Switch } from "@eventorch/ui/components/switch";
import { Textarea } from "@eventorch/ui/components/textarea";
import { DatePicker } from "@eventorch/ui/lib/inputs";
import type {
  PackageDeliverable,
  PackageScheduleWindow,
  ServiceDeliverableInput,
} from "../../types/coordination-commercial";
import type { PackageMemberOption } from "./package-team-options";
import { DELIVERABLE_TIMING_LABELS } from "./planner-language";
import {
  formatEventWindowDate,
  isOutsideEventWindow,
} from "./package-readiness-action";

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
    timingProfile: draft.timingProfile,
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
  readonly eventStart?: string | null;
  readonly eventEnd?: string | null;
}

/** Shared output definition for package outputs and provider-service outputs. */
export function DeliverableDefinitionFields({
  value,
  onChange,
  ownerOptions,
  idPrefix,
  eventStart,
  eventEnd,
}: DeliverableDefinitionFieldsProps) {
  const outsideEventWindow =
    Boolean(eventStart && eventEnd) &&
    isOutsideEventWindow(value.dueDate, eventStart!, eventEnd!);
  const update = <K extends keyof DeliverableDraft>(
    key: K,
    next: DeliverableDraft[K],
  ) => onChange({ ...value, [key]: next });

  return (
    <FieldGroup className="gap-4">
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-name`}>Deliverable name</FieldLabel>
        <Input
          id={`${idPrefix}-name`}
          value={value.name}
          onChange={(event) => update("name", event.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-description`}>Description</FieldLabel>
        <Textarea
          id={`${idPrefix}-description`}
          value={value.description}
          onChange={(event) => update("description", event.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-criteria`}>
          Acceptance criteria
        </FieldLabel>
        <Textarea
          id={`${idPrefix}-criteria`}
          value={value.acceptanceCriteria}
          onChange={(event) => update("acceptanceCriteria", event.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-owner`}>Output owner</FieldLabel>
        <Select
          value={value.ownerPackageMemberId || undefined}
          onValueChange={(owner) => update("ownerPackageMemberId", owner)}
        >
          <SelectTrigger id={`${idPrefix}-owner`}>
            <SelectValue placeholder="Choose who prepares this output" />
          </SelectTrigger>
          <SelectContent>
            {ownerOptions.map((owner) => (
              <SelectItem
                key={owner.packageMemberId}
                value={owner.packageMemberId}
              >
                {owner.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor={`${idPrefix}-timing`}>
            When is this due?
          </FieldLabel>
          <Select
            value={value.timingProfile}
            onValueChange={(timing) =>
              update("timingProfile", timing as PackageScheduleWindow)
            }
          >
            <SelectTrigger id={`${idPrefix}-timing`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(DELIVERABLE_TIMING_LABELS).map(
                ([timing, label]) => (
                  <SelectItem key={timing} value={timing}>
                    {label}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${idPrefix}-date`}>Due date</FieldLabel>
          <DatePicker
            onChange={(date) => update("dueDate", date)}
            placeholder="Select date"
            value={value.dueDate}
          />
          {outsideEventWindow && eventStart && eventEnd ? (
            <InlineNotice title="Outside the event window" tone="warning">
              {`This due date falls outside the event (${formatEventWindowDate(eventStart)} – ${formatEventWindowDate(eventEnd)}). Confirm the date is intentional.`}
            </InlineNotice>
          ) : null}
        </Field>
      </div>
      <Field orientation="horizontal">
        <div className="min-w-0 flex-1">
          <Label htmlFor={`${idPrefix}-deemed`}>
            Allow auto-accept if left unreviewed
          </Label>
          <p className="mt-1 text-xs text-foreground-muted">
            A submitted output can be accepted automatically after the selected
            number of days.
          </p>
        </div>
        <Switch
          id={`${idPrefix}-deemed`}
          checked={value.deemedAcceptanceEnabled}
          onCheckedChange={(enabled) =>
            update("deemedAcceptanceEnabled", enabled)
          }
        />
      </Field>
      {value.deemedAcceptanceEnabled ? (
        <Field>
          <FieldLabel htmlFor={`${idPrefix}-days`}>
            Days before auto-accept
          </FieldLabel>
          <Input
            id={`${idPrefix}-days`}
            min="1"
            type="number"
            value={value.deemedAcceptanceDays}
            onChange={(event) =>
              update("deemedAcceptanceDays", event.target.value)
            }
          />
        </Field>
      ) : null}
    </FieldGroup>
  );
}
