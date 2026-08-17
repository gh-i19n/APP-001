"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import { MainButton } from "@eventorch/ui/lib/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { FormField } from "@eventorch/ui/lib/inputs";
import { FormSection } from "@eventorch/ui/components/form-section";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  useCreateEventMutation,
  useOrganizationMembers,
} from "../../hooks/use-planner-event";
import { createEventSchema, type CreateEventFormData } from "../../schemas";
import {
  CreateEventFormSchema,
  CreateEventFormGroups,
  getGroupedFields,
  resolveFieldType,
  resolveFieldOptions,
  isRequired,
} from "../../form-schemas";
import { useRouter } from "next/navigation";
import { cn } from "@eventorch/ui/lib/utils";

/**
 * The manual "Start from details" form. Creates one real event and lands the
 * planner inside it (parallel to the brief-first path), then they can add a
 * brief later. Embeddable in the New-event chooser via onCancel.
 */
export function CreateEventForm({
  onCancel,
  onCreated,
}: {
  readonly onCancel: () => void;
  readonly onCreated?: (eventSlug: string) => void;
}) {
  const router = useRouter();
  const mutation = useCreateEventMutation();
  const { data: members } = useOrganizationMembers();
  const memberOptions = (members ?? []).map((m) => ({
    label: `${m.firstName} ${m.lastName}`,
    value: m.id,
  }));

  const form = useForm<CreateEventFormData>({
    resolver: zodResolver(createEventSchema),
    defaultValues: {
      name: "",
      eventType: "CORPORATE_EVENT",
      venueName: "",
      venueAddress: "",
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      startDate: "",
      endDate: "",
      description: "",
      attendeeCount: undefined,
      planningBudget: undefined,
      corporateClient: "",
      leadPlannerId: "",
      planningDeadline: "",
      planningCurrency: "",
    },
  });

  const submitForm = form.handleSubmit((payload) => {
    const selectedMember = members?.find((m) => m.id === payload.leadPlannerId);
    const plannerName = selectedMember
      ? `${selectedMember.firstName} ${selectedMember.lastName}`
      : undefined;
    mutation.mutate(
      {
        name: payload.name.trim(),
        description: payload.description?.trim() || undefined,
        eventType: payload.eventType,
        startDate: payload.startDate,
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
      {
        onError: (err) =>
          form.setError("root", {
            message:
              err instanceof Error ? err.message : "Failed to create event.",
          }),
        onSuccess: (event) => {
          const target = event.slug ?? event.id;
          if (onCreated) onCreated(target);
          else router.push(`/events/${target}/overview`);
        },
      },
    );
  });

  const rootError = form.formState.errors.root?.message;
  const groupedFields = getGroupedFields(CreateEventFormSchema, CreateEventFormGroups);

  return (
    <div className="space-y-5">
      {rootError ? (
        <div className="flex items-center gap-2 rounded-lg border border-danger-subtle bg-danger-subtle px-4 py-2 text-sm text-danger">
          <Icon name="AlertTriangle" size={16} />
          {rootError}
        </div>
      ) : null}

      <Card>
        <CardContent className="p-4 sm:p-6">
          <FormProvider {...form}>
            <form className="space-y-6" onSubmit={submitForm}>
              {groupedFields.map(({ group, fields }, groupIndex) => (
                <FormSection
                  key={group.key}
                  title={group.label}
                  description={group.description}
                  divider={groupIndex > 0}
                >
                  <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {fields.map(([name, fieldSchema]) => (
                      <FormField
                        key={name}
                        name={name}
                        label={fieldSchema["x-label"]}
                        type={resolveFieldType(fieldSchema["x-source"], name)}
                        placeholder={fieldSchema["x-description"]}
                        required={isRequired(CreateEventFormSchema, name)}
                        options={
                          name === "leadPlannerId"
                            ? memberOptions
                            : resolveFieldOptions(fieldSchema["x-source"])
                        }
                        className={cn(name === "description" && "sm:col-span-2")}
                      />
                    ))}
                  </section>
                </FormSection>
              ))}

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
                <MainButton onClick={onCancel} type="button" variant="outline">
                  Back
                </MainButton>
                <MainButton
                  isDisabled={mutation.isPending}
                  isLoading={mutation.isPending}
                  type="submit"
                  variant="primary"
                >
                  <Icon name="Plus" size={16} />
                  Create event
                </MainButton>
              </div>
            </form>
          </FormProvider>
        </CardContent>
      </Card>
    </div>
  );
}
