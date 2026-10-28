"use client";

import { riskPriorities } from "@/features/risk-management/utilities/risk-presentation";
import type {
  EventRiskDraft,
  RiskPriority,
} from "@eventorch/api/contracts/event-risk";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { DatePicker } from "@eventorch/ui/components/inputs/index";
import { cn } from "@eventorch/ui/lib/utils";
import { FormControl, FormControlGroup, FormControlLabel } from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlGroup,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";

export interface RiskEditFieldsProperties {
  readonly draft: EventRiskDraft;
  readonly onChange: (draft: EventRiskDraft) => void;
  readonly people: readonly { readonly id: string; readonly name: string }[];
  readonly packages: readonly { readonly id: string; readonly name: string }[];
  readonly packageLeadOwners: Readonly<Record<string, string>>;
  readonly teamLoading: boolean;
  readonly teamError: boolean;
  readonly onRetryTeam: () => void;
}

export function RiskEditFields({
  draft,
  onChange,
  people,
  packages,
  packageLeadOwners,
  teamLoading,
  teamError,
  onRetryTeam,
}: RiskEditFieldsProperties) {
  return (
    <FormControlGroup className={cn("grid grid-cols-1 gap-5 sm:grid-cols-2")}>
      <FormControl className={cn("sm:col-span-2")}>
        <FormControlLabel htmlFor="risk-headline">Short headline</FormControlLabel>
        <TextInput
          id="risk-headline"
          autoFocus
          maxLength={160}
          value={draft.headline ?? ""}
          placeholder="Brief possible outcome, up to 12 words"
          onChange={(event) =>
            onChange({ ...draft, headline: event.target.value || null })
          }
        />
      </FormControl>
      <FormControl className={cn("sm:col-span-2")}>
        <FormControlLabel htmlFor="risk-description">What could happen?</FormControlLabel>
        <TextAreaInput
          id="risk-description"
          maxLength={2000}
          value={draft.risk}
          className={cn("min-h-24")}
          onChange={(event) => onChange({ ...draft, risk: event.target.value })}
        />
      </FormControl>
      {(["likelihood", "impact"] as const).map((field) => (
        <FormControl key={field}>
          <FormControlLabel id={`risk-${field}-label`} className={cn("capitalize")}>
            {field}
          </FormControlLabel>
          <SelectControl
            value={draft[field]}
            onValueChange={(value) =>
              onChange({ ...draft, [field]: value as RiskPriority })
            }
          >
            <SelectControlTrigger
              aria-labelledby={`risk-${field}-label`}
              className={cn("w-full")}
            >
              <SelectControlValue />
            </SelectControlTrigger>
            <SelectControlContent>
              <SelectControlGroup>
                {riskPriorities.map((value) => (
                  <SelectControlItem key={value} value={value}>
                    {value.charAt(0) + value.slice(1).toLowerCase()}
                  </SelectControlItem>
                ))}
              </SelectControlGroup>
            </SelectControlContent>
          </SelectControl>
        </FormControl>
      ))}
      <FormControl>
        <FormControlLabel id="risk-package-label">Affected package</FormControlLabel>
        <SelectControl
          value={draft.affectedPackageId ?? "__event__"}
          onValueChange={(value) => {
            const affectedPackageId = value === "__event__" ? null : value;
            const previousLead = draft.affectedPackageId
              ? packageLeadOwners[draft.affectedPackageId]
              : undefined;
            const ownerFollowsPackageLead =
              !draft.ownerUserId || draft.ownerUserId === previousLead;
            onChange({
              ...draft,
              affectedPackageId,
              ownerUserId: ownerFollowsPackageLead
                ? affectedPackageId
                  ? (packageLeadOwners[affectedPackageId] ?? null)
                  : null
                : draft.ownerUserId,
            });
          }}
        >
          <SelectControlTrigger
            aria-labelledby="risk-package-label"
            className={cn("w-full")}
          >
            <SelectControlValue />
          </SelectControlTrigger>
          <SelectControlContent>
            <SelectControlGroup>
              <SelectControlItem value="__event__">Event-wide</SelectControlItem>
              {draft.affectedPackageId &&
              !packages.some((item) => item.id === draft.affectedPackageId) ? (
                <SelectControlItem value={draft.affectedPackageId}>
                  Current package
                </SelectControlItem>
              ) : null}
              {packages.map((item) => (
                <SelectControlItem key={item.id} value={item.id}>
                  {item.name}
                </SelectControlItem>
              ))}
            </SelectControlGroup>
          </SelectControlContent>
        </SelectControl>
      </FormControl>
      <FormControl>
        <FormControlLabel id="risk-owner-label">Accountable owner</FormControlLabel>
        <SelectControl
          disabled={teamLoading || teamError}
          value={draft.ownerUserId ?? "__unassigned__"}
          onValueChange={(value) =>
            onChange({
              ...draft,
              ownerUserId: value === "__unassigned__" ? null : value,
            })
          }
        >
          <SelectControlTrigger
            aria-labelledby="risk-owner-label"
            className={cn("w-full")}
          >
            <SelectControlValue />
          </SelectControlTrigger>
          <SelectControlContent>
            <SelectControlGroup>
              <SelectControlItem value="__unassigned__">Unassigned</SelectControlItem>
              {draft.ownerUserId &&
              !people.some((person) => person.id === draft.ownerUserId) ? (
                <SelectControlItem value={draft.ownerUserId}>Current owner</SelectControlItem>
              ) : null}
              {people.map((person) => (
                <SelectControlItem key={person.id} value={person.id}>
                  {person.name}
                </SelectControlItem>
              ))}
            </SelectControlGroup>
          </SelectControlContent>
        </SelectControl>
      </FormControl>
      {teamError ? (
        <InlineNotice
          className={cn("sm:col-span-2")}
          tone="danger"
          title="Event team could not be loaded"
          actions={
            <ActionButton
              type="button"
              size="sm"
              variant="outline"
              onClick={onRetryTeam}
            >
              Retry team
            </ActionButton>
          }
        >
          Retry to change the owner. Your other edits are still available.
        </InlineNotice>
      ) : null}
      <FormControl className={cn("sm:col-span-2")}>
        <FormControlLabel htmlFor="risk-treatment">
          Treatment or mitigation
        </FormControlLabel>
        <TextAreaInput
          id="risk-treatment"
          maxLength={4000}
          value={draft.mitigation ?? ""}
          className={cn("min-h-24")}
          onChange={(event) =>
            onChange({ ...draft, mitigation: event.target.value || null })
          }
        />
      </FormControl>
      <FormControl className={cn("sm:col-span-2")}>
        <FormControlLabel htmlFor="risk-trigger">Trigger to watch</FormControlLabel>
        <TextAreaInput
          id="risk-trigger"
          maxLength={1000}
          value={draft.triggerCondition ?? ""}
          onChange={(event) =>
            onChange({ ...draft, triggerCondition: event.target.value || null })
          }
        />
      </FormControl>
      <FormControl className={cn("sm:col-span-2")}>
        <FormControlLabel htmlFor="risk-review-date">Next review</FormControlLabel>
        <DatePicker
          id="risk-review-date"
          value={draft.reviewDueDate ?? ""}
          onChange={(value) =>
            onChange({ ...draft, reviewDueDate: value || null })
          }
        />
      </FormControl>
    </FormControlGroup>
  );
}
