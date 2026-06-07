"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import { Button } from "@eventorch/ui/components/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@eventorch/ui/components/sheet";
import { FormField } from "@eventorch/ui/lib/inputs";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { useUpdateEventMutation, useOrganizationMembers } from "../../hooks/use-planner-event";
import { PlanningTeamPicker, type PlanningTeamMember } from "../../components/planning-team-picker";
import { ClientContactPicker, type ClientContact } from "../../components/client-contact-picker";
import { useEffect, useState } from "react";
import { updateEventSchema, type UpdateEventFormData } from "../../schemas";
import {
  CreateEventFormSchema,
  getSortedFields,
  resolveFieldType,
  resolveFieldOptions,
} from "../../form-schemas";

export interface EditEventFormProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly eventId: string;
  readonly defaults: {
    readonly name: string;
    readonly eventType: string | null;
    readonly venueName: string | null;
    readonly venueAddress: string | null;
    readonly timezone: string | null;
    readonly startDate: string | null;
    readonly endDate: string | null;
    readonly description: string | null;
    readonly attendeeCount: number | null;
    readonly planningBudget: number | null;
    readonly corporateClient: string | null;
    readonly leadPlannerName: string | null;
    readonly leadPlannerId: string | null;
    readonly planningTeamJson: string | null;
    readonly clientContactsJson: string | null;
    readonly planningDeadline: string | null;
    readonly planningCurrency: string | null;
  };
}

export function EditEventForm({ open, onOpenChange, eventId, defaults }: EditEventFormProps) {
  const mutation = useUpdateEventMutation();
  const { data: members } = useOrganizationMembers();
  const [team, setTeam] = useState<PlanningTeamMember[]>(() => {
    if (!defaults.planningTeamJson) return [];
    try {
      return JSON.parse(defaults.planningTeamJson) as PlanningTeamMember[];
    } catch {
      return [];
    }
  });
  const [clientContacts, setClientContacts] = useState<ClientContact[]>(() => {
    return parseClientContacts(defaults.clientContactsJson);
  });
  const memberOptions = (members ?? []).map((m) => ({
    label: `${m.firstName} ${m.lastName}`,
    value: m.id,
  }));

  const form = useForm<UpdateEventFormData>({
    resolver: zodResolver(updateEventSchema),
    defaultValues: {
      name: defaults.name ?? "",
      eventType: (defaults.eventType as UpdateEventFormData["eventType"]) ?? "CORPORATE_EVENT",
      venueName: defaults.venueName ?? "",
      venueAddress: defaults.venueAddress ?? "",
      timezone: defaults.timezone ?? "",
      startDate: defaults.startDate ?? "",
      endDate: defaults.endDate ?? "",
      description: defaults.description ?? "",
      attendeeCount: defaults.attendeeCount ?? undefined,
      planningBudget: defaults.planningBudget ?? undefined,
      corporateClient: defaults.corporateClient ?? "",
      leadPlannerName: defaults.leadPlannerName ?? "",
      leadPlannerId: defaults.leadPlannerId ?? "",
      planningDeadline: defaults.planningDeadline ?? "",
      planningCurrency: defaults.planningCurrency ?? "",
    },
  });

  useEffect(() => {
    if (!open) return;
    setClientContacts(parseClientContacts(defaults.clientContactsJson));
  }, [defaults.clientContactsJson, open]);

  const submitForm = form.handleSubmit((payload) => {
    const selectedMember = members?.find((m) => m.id === payload.leadPlannerId);
    const plannerName = selectedMember ? `${selectedMember.firstName} ${selectedMember.lastName}` : undefined;
    mutation.mutate(
      {
        eventId,
        event: {
          name: payload.name?.trim() || undefined,
          description: payload.description?.trim() || undefined,
          eventType: payload.eventType,
          startDate: payload.startDate || undefined,
          endDate: payload.endDate || undefined,
          venueName: payload.venueName?.trim() || undefined,
          venueAddress: payload.venueAddress?.trim() || undefined,
          timezone: payload.timezone || undefined,
          attendeeCount: payload.attendeeCount ?? undefined,
          planningBudget: payload.planningBudget ?? undefined,
          corporateClient: payload.corporateClient?.trim() || undefined,
          leadPlannerName: plannerName,
          leadPlannerId: payload.leadPlannerId || undefined,
          planningTeamJson: team.length > 0 ? JSON.stringify(team) : undefined,
          clientContactsJson: JSON.stringify(clientContacts),
          planningDeadline: payload.planningDeadline || undefined,
          planningCurrency: payload.planningCurrency?.trim() || undefined,
        },
      },
      {
        onError: (err) =>
          form.setError("root", {
            message:
              err instanceof Error ? err.message : "Failed to update event.",
          }),
        onSuccess: () => onOpenChange(false),
      },
    );
  });

  const rootError = form.formState.errors.root?.message;
  const sortedFields = getSortedFields(CreateEventFormSchema);

  return (
    <Sheet onOpenChange={onOpenChange} open={open}>
      <SheetContent className="w-[540px] max-w-[100vw] sm:max-w-[540px] gap-0 bg-paper border-rule p-0 shadow-sh-3 flex flex-col" side="right">
        <div className="shrink-0 pt-[34px] pb-6 px-7 border-b border-rule bg-paper">
          <SheetTitle className="font-serif text-[24px] font-medium text-ink">Edit event</SheetTitle>
          <SheetDescription className="text-[13px] leading-[1.5] text-ink-4 mt-1">
            Update the event blueprint. Changes take effect immediately.
          </SheetDescription>
          {rootError ? (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-danger-100 bg-danger-50 px-4 py-2 text-sm text-danger">
              <Icon name="AlertTriangle" size={16} />
              {rootError}
            </div>
          ) : null}
        </div>

        <FormProvider {...form}>
          <form className="flex-1 overflow-y-auto px-7 py-5 space-y-4" onSubmit={submitForm}>
            {sortedFields.map(([name, fieldSchema]) => (
              <FormField
                key={name}
                name={name}
                label={fieldSchema["x-label"]}
                type={resolveFieldType(fieldSchema["x-source"], name)}
                placeholder={fieldSchema["x-description"]}
                required={false}
                options={name === 'leadPlannerId' ? memberOptions : resolveFieldOptions(fieldSchema["x-source"])}
                className={cn(name === "description" && "col-span-2")}
              />
            ))}

            <div className="border-t border-rule pt-4 space-y-3">
              <p className="text-sm font-medium">Planning team</p>
              <PlanningTeamPicker
                members={members ?? []}
                onChange={setTeam}
                value={team}
              />
            </div>

            <div className="border-t border-rule pt-4 space-y-3">
              <p className="text-sm font-medium">Client contacts</p>
              <ClientContactPicker
                onChange={setClientContacts}
                value={clientContacts}
              />
            </div>

            <div className="shrink-0 flex justify-end gap-3 pt-2 pb-2 border-t border-rule mt-4 -mx-7 px-7 sticky bottom-0 bg-paper pt-4">
              <Button
                onClick={() => onOpenChange(false)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                disabled={mutation.isPending}
                type="submit"
                variant="primary"
              >
                {mutation.isPending ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </form>
        </FormProvider>
      </SheetContent>
    </Sheet>
  );
}

function parseClientContacts(value: string | null): ClientContact[] {
  if (!value) return [];
  try {
    const contacts = JSON.parse(value) as ClientContact[];
    return Array.isArray(contacts) ? contacts : [];
  } catch {
    return [];
  }
}
