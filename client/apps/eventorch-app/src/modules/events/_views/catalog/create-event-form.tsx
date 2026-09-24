"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import { MainButton } from "@eventorch/ui/lib/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { FormField } from "@eventorch/ui/lib/inputs";
import { FormSection } from "@eventorch/ui/components/form-section";
import { FormDisclosure } from "@eventorch/ui/components/form-disclosure";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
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
import { useEffect, useRef, useState } from "react";
import { cn } from "@eventorch/ui/lib/utils";

const groupedFields = getGroupedFields(
  CreateEventFormSchema,
  CreateEventFormGroups,
);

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
  const revealInvalidFields = useRef(false);
  const [validationAttempt, setValidationAttempt] = useState(0);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [planningOpen, setPlanningOpen] = useState(false);
  const {
    data: members,
    isLoading: isMembersLoading,
    isError: isMembersError,
    refetch: refetchMembers,
  } = useOrganizationMembers();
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
      timezone: "",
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

  useEffect(() => {
    if (!form.getValues("timezone")) {
      form.setValue(
        "timezone",
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      );
    }
  }, [form]);

  useEffect(() => {
    if (!revealInvalidFields.current || form.formState.isSubmitting) return;
    const names = Object.keys(form.formState.errors).filter(
      (name) => name !== "root",
    );
    if (names.length === 0) {
      revealInvalidFields.current = false;
      return;
    }

    const detailsFields = groupedFields.find(
      ({ group }) => group.key === "details",
    )?.fields;
    const planningFields = groupedFields.find(
      ({ group }) => group.key === "planning",
    )?.fields;
    const hasDetailsError = detailsFields?.some(([name]) =>
      names.includes(name),
    );
    const hasPlanningError = planningFields?.some(([name]) =>
      names.includes(name),
    );

    if (hasDetailsError && !detailsOpen) {
      setDetailsOpen(true);
      return;
    }
    if (hasPlanningError && !planningOpen) {
      setPlanningOpen(true);
      return;
    }

    revealInvalidFields.current = false;
    document.getElementById(names[0])?.focus();
  }, [
    detailsOpen,
    form.formState.errors,
    form.formState.isSubmitting,
    planningOpen,
    validationAttempt,
  ]);

  const submitForm = form.handleSubmit(
    (payload) => {
      if (mutation.isPending) return;
      form.clearErrors("root");
      const selectedMember = members?.find(
        (m) => m.id === payload.leadPlannerId,
      );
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
    },
    () => {
      revealInvalidFields.current = true;
      setValidationAttempt((attempt) => attempt + 1);
    },
  );

  const rootError = form.formState.errors.root?.message;

  return (
    <div className="space-y-5">
      {rootError ? (
        <InlineNotice
          icon={<Icon name="Danger" size={16} />}
          title="The event could not be created"
          tone="risk"
        >
          {rootError}
        </InlineNotice>
      ) : null}

      <Card>
        <CardContent className="p-4 sm:p-6">
          <FormProvider {...form}>
            <form
              aria-busy={mutation.isPending}
              className="space-y-6"
              noValidate
              onSubmit={submitForm}
            >
              <p className="text-sm text-foreground-muted">
                Start with the event name and date. You can add the remaining
                details now or later.
              </p>
              {groupedFields.map(({ group, fields }) =>
                (() => {
                  const fieldsContent = (
                    <>
                      {group.key === "planning" && isMembersLoading ? (
                        <p
                          aria-live="polite"
                          className="mb-4 text-sm text-foreground-muted"
                          role="status"
                        >
                          Loading organization planners…
                        </p>
                      ) : null}
                      {group.key === "planning" && isMembersError ? (
                        <InlineNotice
                          className="mb-4"
                          icon={<Icon name="Warning2" size={16} />}
                          title="Organization planners could not be loaded"
                          tone="risk"
                        >
                          <div className="flex flex-wrap items-center gap-3">
                            <span>
                              You can still create the event and assign its lead
                              planner later.
                            </span>
                            <MainButton
                              onClick={() => void refetchMembers()}
                              size="sm"
                              variant="outline"
                            >
                              Try again
                            </MainButton>
                          </div>
                        </InlineNotice>
                      ) : null}
                      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {fields.map(([name, fieldSchema]) => (
                          <FormField
                            key={name}
                            name={name}
                            label={fieldSchema["x-label"]}
                            type={resolveFieldType(
                              fieldSchema["x-source"],
                              name,
                            )}
                            placeholder={fieldSchema["x-description"]}
                            required={isRequired(CreateEventFormSchema, name)}
                            options={
                              name === "leadPlannerId"
                                ? memberOptions
                                : resolveFieldOptions(fieldSchema["x-source"])
                            }
                            disabled={
                              mutation.isPending ||
                              (name === "leadPlannerId" && isMembersLoading)
                            }
                            className={cn(
                              name === "description" && "sm:col-span-2",
                            )}
                          />
                        ))}
                      </section>
                    </>
                  );

                  if (group.key === "essentials") {
                    return (
                      <FormSection
                        key={group.key}
                        title={group.label}
                        description={group.description}
                        divider={false}
                      >
                        {fieldsContent}
                      </FormSection>
                    );
                  }

                  const errors = form.formState.errors;
                  const errorCount = fields.filter(([name]) =>
                    Boolean(errors[name as keyof typeof errors]),
                  ).length;
                  const isDetails = group.key === "details";

                  return (
                    <FormDisclosure
                      key={group.key}
                      description={group.description}
                      errorCount={errorCount}
                      onOpenChange={
                        isDetails ? setDetailsOpen : setPlanningOpen
                      }
                      open={isDetails ? detailsOpen : planningOpen}
                      title={group.label}
                    >
                      {fieldsContent}
                    </FormDisclosure>
                  );
                })(),
              )}

              <div className="space-y-3 pt-2">
                <p className="text-sm text-foreground-muted">
                  Creating this event opens its Concept workspace. You can add a
                  brief there at any time.
                </p>
                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <MainButton
                    isDisabled={mutation.isPending}
                    onClick={onCancel}
                    type="button"
                    variant="outline"
                  >
                    Back to brief
                  </MainButton>
                  <MainButton
                    isDisabled={mutation.isPending}
                    isLoading={mutation.isPending}
                    type="submit"
                    variant="primary"
                  >
                    <Icon name="Add" size={16} />
                    Create event
                  </MainButton>
                </div>
              </div>
            </form>
          </FormProvider>
        </CardContent>
      </Card>
    </div>
  );
}
