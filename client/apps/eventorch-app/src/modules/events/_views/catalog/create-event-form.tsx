"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import { Button } from "@eventorch/ui/components/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { FormField } from "@eventorch/ui/lib/inputs";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useCreateEventMutation } from "../../hooks/use-planner-event";
import { createEventSchema, type CreateEventFormData } from "../../schemas";
import {
  CreateEventFormSchema,
  getSortedFields,
  resolveFieldType,
  resolveFieldOptions,
  isRequired,
} from "../../form-schemas";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@eventorch/ui/lib/utils";

export function CreateEventFormView() {
  const router = useRouter();
  const mutation = useCreateEventMutation();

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
    },
  });

  const submitForm = form.handleSubmit((payload) => {
    mutation.mutate(
      {
        name: payload.name.trim(),
        description: payload.description?.trim() || undefined,
        eventType: payload.eventType,
        startDate: payload.startDate,
        endDate: payload.endDate || undefined,
        venueName: payload.venueName?.trim() || undefined,
        timezone: payload.timezone || undefined,
      },
      {
        onError: (err) =>
          form.setError("root", {
            message:
              err instanceof Error ? err.message : "Failed to create event.",
          }),
        onSuccess: (data) => {
          router.push(`/events/${data.slug ?? data.id}/planning`);
        },
      },
    );
  });

  const rootError = form.formState.errors.root?.message;
  const sortedFields = getSortedFields(CreateEventFormSchema);

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-5 sm:px-6 lg:px-8">
      <nav className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link className="hover:text-foreground" href="/events">
          Events
        </Link>

        <Icon name="ChevronRight" size={14} />
        <span className="text-foreground">New event</span>
      </nav>

      <div>
        <h1 className="text-2xl font-semibold text-foreground">Create event</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Create a new event blueprint. You will be taken to the planning
          workspace after creation.
        </p>
      </div>

      {rootError ? (
        <div className="flex items-center gap-2 rounded-lg border border-danger-100 bg-danger-50 px-4 py-2 text-sm text-danger">
          <Icon name="AlertTriangle" size={16} />
          {rootError}
        </div>
      ) : null}

      <Card>
        <CardContent className="p-6">
          <FormProvider {...form}>
            <form className="space-y-5" onSubmit={submitForm}>
              <section className={`grid grid-cols-2 gap-4`}>
                {sortedFields.map(([name, fieldSchema]) => (
                  <FormField
                    key={name}
                    name={name}
                    label={fieldSchema["x-label"]}
                    type={resolveFieldType(fieldSchema["x-source"], name)}
                    placeholder={fieldSchema["x-description"]}
                    required={isRequired(CreateEventFormSchema, name)}
                    options={resolveFieldOptions(fieldSchema["x-source"])}
                    className={cn(name === `description` && `col-span-2`)}
                  />
                ))}
              </section>

              <div className="flex justify-end gap-3 pt-2">
                <Link href="/events">
                  <Button type="button" variant="outline">
                    Cancel
                  </Button>
                </Link>
                <Button
                  disabled={mutation.isPending}
                  type="submit"
                  variant="primary"
                >
                  <Icon name="Plus" size={16} />
                  {mutation.isPending ? "Creating…" : "Create event"}
                </Button>
              </div>
            </form>
          </FormProvider>
        </CardContent>
      </Card>
    </div>
  );
}
