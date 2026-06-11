"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import { Button } from "@eventorch/ui/components/button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { FormField } from "@eventorch/ui/lib/inputs";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import {
  useUpdateEventMutation,
  useOrganizationMembers,
} from "../../hooks/use-planner-event";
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
    readonly planningDeadline: string | null;
    readonly planningCurrency: string | null;
  };
}

export function EditEventForm({
  open,
  onOpenChange,
  eventId,
  defaults,
}: EditEventFormProps) {
  const mutation = useUpdateEventMutation();
  const { data: members } = useOrganizationMembers();
  const memberOptions = (members ?? []).map((m) => ({
    label: `${m.firstName} ${m.lastName}`,
    value: m.id,
  }));

  const form = useForm<UpdateEventFormData>({
    resolver: zodResolver(updateEventSchema),
    defaultValues: {
      name: defaults.name ?? "",
      eventType:
        (defaults.eventType as UpdateEventFormData["eventType"]) ??
        "CORPORATE_EVENT",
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

  const submitForm = form.handleSubmit((payload) => {
    const selectedMember = members?.find((m) => m.id === payload.leadPlannerId);
    const plannerName = selectedMember
      ? `${selectedMember.firstName} ${selectedMember.lastName}`
      : undefined;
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
    <AppDialog
      className="max-w-2xl!"
      footer={
        <div className="flex justify-end gap-3">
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
            form="edit-event-form"
          >
            {mutation.isPending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      }
      onOpenChange={onOpenChange}
      open={open}
      title="Edit event"
    >
      {rootError ? (
        <div className="flex items-center gap-2 rounded-lg border border-danger-100 bg-danger-50 px-4 py-2 text-sm text-danger mb-4">
          <Icon name="AlertTriangle" size={16} />
          {rootError}
        </div>
      ) : null}

      <FormProvider {...form}>
        <form
          className="grid grid-cols-2 gap-4"
          id="edit-event-form"
          onSubmit={submitForm}
        >
          {sortedFields.map(([name, fieldSchema]) => (
            <FormField
              key={name}
              name={name}
              label={fieldSchema["x-label"]}
              type={resolveFieldType(fieldSchema["x-source"], name)}
              placeholder={fieldSchema["x-description"]}
              required={false}
              options={
                name === "leadPlannerId"
                  ? memberOptions
                  : resolveFieldOptions(fieldSchema["x-source"])
              }
              className={cn(name === "description" && "col-span-2")}
            />
          ))}
        </form>
      </FormProvider>
    </AppDialog>
  );
}
