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
import { Field, FieldGroup, FieldLabel } from "@eventorch/ui/primitives/field";
import { Input } from "@eventorch/ui/primitives/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/primitives/select";
import { Textarea } from "@eventorch/ui/primitives/textarea";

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
    <FieldGroup className={cn("grid grid-cols-1 gap-5 sm:grid-cols-2")}>
      <Field className={cn("sm:col-span-2")}>
        <FieldLabel htmlFor="risk-headline">Short headline</FieldLabel>
        <Input
          id="risk-headline"
          autoFocus
          maxLength={160}
          value={draft.headline ?? ""}
          placeholder="Brief possible outcome, up to 12 words"
          onChange={(event) =>
            onChange({ ...draft, headline: event.target.value || null })
          }
        />
      </Field>
      <Field className={cn("sm:col-span-2")}>
        <FieldLabel htmlFor="risk-description">What could happen?</FieldLabel>
        <Textarea
          id="risk-description"
          maxLength={2000}
          value={draft.risk}
          className={cn("min-h-24")}
          onChange={(event) => onChange({ ...draft, risk: event.target.value })}
        />
      </Field>
      {(["likelihood", "impact"] as const).map((field) => (
        <Field key={field}>
          <FieldLabel id={`risk-${field}-label`} className={cn("capitalize")}>
            {field}
          </FieldLabel>
          <Select
            value={draft[field]}
            onValueChange={(value) =>
              onChange({ ...draft, [field]: value as RiskPriority })
            }
          >
            <SelectTrigger
              aria-labelledby={`risk-${field}-label`}
              className={cn("w-full")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {riskPriorities.map((value) => (
                  <SelectItem key={value} value={value}>
                    {value.charAt(0) + value.slice(1).toLowerCase()}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
      ))}
      <Field>
        <FieldLabel id="risk-package-label">Affected package</FieldLabel>
        <Select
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
          <SelectTrigger
            aria-labelledby="risk-package-label"
            className={cn("w-full")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="__event__">Event-wide</SelectItem>
              {draft.affectedPackageId &&
              !packages.some((item) => item.id === draft.affectedPackageId) ? (
                <SelectItem value={draft.affectedPackageId}>
                  Current package
                </SelectItem>
              ) : null}
              {packages.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel id="risk-owner-label">Accountable owner</FieldLabel>
        <Select
          disabled={teamLoading || teamError}
          value={draft.ownerUserId ?? "__unassigned__"}
          onValueChange={(value) =>
            onChange({
              ...draft,
              ownerUserId: value === "__unassigned__" ? null : value,
            })
          }
        >
          <SelectTrigger
            aria-labelledby="risk-owner-label"
            className={cn("w-full")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="__unassigned__">Unassigned</SelectItem>
              {draft.ownerUserId &&
              !people.some((person) => person.id === draft.ownerUserId) ? (
                <SelectItem value={draft.ownerUserId}>Current owner</SelectItem>
              ) : null}
              {people.map((person) => (
                <SelectItem key={person.id} value={person.id}>
                  {person.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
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
      <Field className={cn("sm:col-span-2")}>
        <FieldLabel htmlFor="risk-treatment">
          Treatment or mitigation
        </FieldLabel>
        <Textarea
          id="risk-treatment"
          maxLength={4000}
          value={draft.mitigation ?? ""}
          className={cn("min-h-24")}
          onChange={(event) =>
            onChange({ ...draft, mitigation: event.target.value || null })
          }
        />
      </Field>
      <Field className={cn("sm:col-span-2")}>
        <FieldLabel htmlFor="risk-trigger">Trigger to watch</FieldLabel>
        <Textarea
          id="risk-trigger"
          maxLength={1000}
          value={draft.triggerCondition ?? ""}
          onChange={(event) =>
            onChange({ ...draft, triggerCondition: event.target.value || null })
          }
        />
      </Field>
      <Field className={cn("sm:col-span-2")}>
        <FieldLabel htmlFor="risk-review-date">Next review</FieldLabel>
        <DatePicker
          id="risk-review-date"
          value={draft.reviewDueDate ?? ""}
          onChange={(value) =>
            onChange({ ...draft, reviewDueDate: value || null })
          }
        />
      </Field>
    </FieldGroup>
  );
}
