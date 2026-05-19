"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { Field } from "@eventorch/ui/components/field";
import { FormField } from "@eventorch/ui/lib/inputs";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { EventWorkspaceShell } from "../../components/event-workspace-shell";
import { ProviderPicker } from "../../components/provider-picker";
import { addServiceSchema, type AddServiceFormData } from "../../schemas";
import {
  AddServiceFormSchema,
  getSortedFields,
  resolveFieldType,
  resolveFieldOptions,
  isRequired,
} from "../../form-schemas";
import { useCreateServiceMutation } from "../../hooks/use-planning-services";
import { eventTypeOptions } from "../../types/orchestration";
import type { EventType, ServiceTiming } from "../../types/orchestration";

const serviceTimingValues: readonly ServiceTiming[] = [
  "PRE_EVENT",
  "HYBRID",
  "EVENT_DAY",
  "POST_EVENT",
];

function getInitialTiming(value: string | null): ServiceTiming {
  if (serviceTimingValues.includes(value as ServiceTiming)) {
    return value as ServiceTiming;
  }
  return "PRE_EVENT";
}

function deriveEventType(blueprintCategory: string): EventType {
  for (const option of eventTypeOptions) {
    if (blueprintCategory === option.label) return option.value;
    if (blueprintCategory.toUpperCase().replace(/\s+/g, "_") === option.value)
      return option.value;
  }
  return "OTHER";
}

export function AddServiceFormView() {
  const params = useParams<{ eventId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const eventId = params.eventId;
  const initialTiming = getInitialTiming(searchParams.get("timing"));
  const createService = useCreateServiceMutation();

  const form = useForm<AddServiceFormData>({
    resolver: zodResolver(addServiceSchema),
    defaultValues: {
      name: "",
      timing: initialTiming,
      providerId: null,
      provider: "",
      budget: undefined,
      scheduleStart: "",
      scheduleEnd: "",
      deliverables: "",
      notes: "",
    },
  });

  const submitForm = form.handleSubmit((payload) => {
    createService.mutate(
      {
        eventId,
        data: {
          name: payload.name.trim(),
          timing: payload.timing,
          providerId: payload.providerId,
          providerName: payload.provider || undefined,
          budgetPlanned: payload.budget ?? undefined,
          scheduleStart: payload.scheduleStart || undefined,
          scheduleEnd: payload.scheduleEnd || undefined,
          notes: payload.notes || undefined,
          deliverables: payload.deliverables
            ? payload.deliverables
                .split("\n")
                .filter(Boolean)
                .map((line) => ({
                  description: line.trim(),
                  status: "NOT_STARTED",
                }))
            : undefined,
        },
      },
      {
        onError: (err) =>
          form.setError("root", {
            message: err instanceof Error ? err.message : "Failed to create service.",
          }),
        onSuccess: () => {
          router.push(`/events/${eventId}/planning/services`);
        },
      },
    );
  });

  const rootError = form.formState.errors.root?.message;
  const EXCLUDE_FIELDS = new Set(["providerId", "provider"]);
  const sortedFields = getSortedFields(AddServiceFormSchema, EXCLUDE_FIELDS);

  return (
    <EventWorkspaceShell activeStage="PLANNING" eventId={eventId}>
      {({ blueprint }) => {
        const eventType = deriveEventType(blueprint.category);

        return (
          <div className="mx-auto max-w-5xl space-y-5">
            <nav className="flex items-center gap-2 text-sm text-muted-foreground">
              <Link
                className="hover:text-foreground"
                href={`/events/${eventId}/planning`}
              >
                Planning
              </Link>
              <Icon name="ChevronRight" size={14} />
              <Link
                className="hover:text-foreground"
                href={`/events/${eventId}/planning/services`}
              >
                Services
              </Link>
              <Icon name="ChevronRight" size={14} />
              <span className="text-foreground">New service</span>
            </nav>

            <div>
              <h1 className="text-2xl font-semibold text-foreground">
                Add service
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Define a new service for {blueprint.name}. Save as a draft
                &mdash; you can wire dependencies later.
              </p>
            </div>

            {rootError && (
              <div className="flex items-center gap-2 rounded-lg border border-danger-100 bg-danger-50 px-4 py-2 text-sm text-danger">
                <Icon name="AlertTriangle" size={16} />
                {rootError}
              </div>
            )}

            <Card className="rounded-lg border py-0 shadow-sm">
              <CardContent className="p-6">
                <FormProvider {...form}>
                  <form onSubmit={submitForm}>
                    <Field className="grid grid-cols-2 space-y-5 gap-4">
                      {sortedFields.map(([name, fieldSchema]) => (
                        <FormField
                          key={name}
                          name={name}
                          label={fieldSchema["x-label"]}
                          type={resolveFieldType(fieldSchema["x-source"], name)}
                          placeholder={fieldSchema["x-description"]}
                          required={isRequired(AddServiceFormSchema, name)}
                          options={resolveFieldOptions(fieldSchema["x-source"])}
                        />
                      ))}
                      <Controller
                        name="providerId"
                        control={form.control}
                        render={({ field }) => (
                          <div className="space-y-2">
                            <div className="text-sm font-medium">Provider</div>
                            <ProviderPicker
                              eventType={eventType}
                              onSelect={(id, name, metadata) => {
                                field.onChange(metadata?.isMock ? null : id);
                                form.setValue("provider", name);
                              }}
                              selectedProviderId={field.value ?? null}
                            />
                            <p className="text-xs text-muted-foreground">
                              Search your provider directory by name, category,
                              or location. Providers are filtered by event type
                              &mdash; only vendors serving{" "}
                              {blueprint.category.toLowerCase()} events are
                              shown.
                            </p>
                          </div>
                        )}
                      />

                      <div className="flex justify-end col-span-2 gap-3 pt-2">
                        <MainButton
                          onClick={() =>
                            router.push(`/events/${eventId}/planning/services`)
                          }
                          type="button"
                          variant="outline"
                        >
                          Cancel
                        </MainButton>
                        <MainButton
                          disabled={
                            !form.watch("name")?.trim() ||
                            createService.isPending
                          }
                          type="submit"
                          variant="default"
                        >
                          <Icon name="Plus" size={16} />
                          {createService.isPending ? "Adding…" : "Add service"}
                        </MainButton>
                      </div>
                    </Field>
                  </form>
                </FormProvider>
              </CardContent>
            </Card>
          </div>
        );
      }}
    </EventWorkspaceShell>
  );
}
