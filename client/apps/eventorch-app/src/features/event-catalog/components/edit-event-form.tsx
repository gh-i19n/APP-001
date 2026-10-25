"use client";

import {
  CreateEventFormGroups,
  CreateEventFormSchema,
  getGroupedFields,
  isRequired,
  resolveFieldOptions,
  resolveFieldType,
} from "@/features/event-catalog/config/form-schemas";
import {
  updateEventSchema,
  type UpdateEventFormData,
} from "@/features/event-catalog/schemas/event-schema";
import {
  useOrganizationMembers,
  useUpdateEventMutation,
} from "@/features/event-workspace/hooks/use-planner-event";
import {
  useApplyEventChangesMutation,
  usePreviewEventImpactMutation,
} from "@/features/event-workspace/hooks/use-planning";
import type { PlanImpactPreviewResponse } from "@eventorch/api/contracts/corporate-planning";
import type { EventMutationPayload } from "@eventorch/api/contracts/orchestration";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { FormDisclosure } from "@eventorch/ui/components/form-disclosure";
import { FormSection } from "@eventorch/ui/components/form-section";
import {
  ImpactConfirmDialog,
  type ImpactPreviewData,
} from "@eventorch/ui/components/impact-preview/index";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { FormField } from "@eventorch/ui/components/inputs/index";
import { cn } from "@eventorch/ui/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useEffect, useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";

type ImpactState = {
  readonly previewData: ImpactPreviewData;
  readonly previewId: string;
  readonly changedImpactFields: Record<string, unknown>;
  readonly nonImpactPayload: EventMutationPayload;
  readonly changedFieldLabel: string;
  readonly nonImpactSaved?: boolean;
};

function mapImpactData(response: PlanImpactPreviewResponse): ImpactPreviewData {
  const bd = response.preview.budgetDelta;
  return {
    serviceImpacts: response.preview.serviceImpacts,
    budgetDelta: bd
      ? { estimatedDelta: bd.estimatedDelta, notes: bd.notes ?? undefined }
      : null,
    readinessDelta: response.preview.readinessDelta ?? null,
    blockingServiceIds: response.preview.blockingServiceIds,
  };
}

/**
 * Fields nobody edits here, ever — not merely once a brief exists.
 *
 * Event type is derived from the Understanding of the Brief and is the input
 * that selects the catalog an event plans against. Letting it be re-picked by
 * hand would silently swap that catalog underneath a plan already built from
 * the other one, which is not an edit so much as a different event. It stays
 * visible because planners need to see what the brief concluded.
 */
const ALWAYS_READ_ONLY_FIELDS: ReadonlySet<string> = new Set(["eventType"]);
const groupedFields = getGroupedFields(
  CreateEventFormSchema,
  CreateEventFormGroups,
);

export interface EditEventFormProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly initialFocusField?: "leadPlannerId";
  readonly eventId: string;
  readonly planActive?: boolean;
  /** When true, edits to shared details update the Brief Understanding. */
  readonly hasUnderstanding?: boolean;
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

function toFormValues(
  defaults: EditEventFormProps["defaults"],
): UpdateEventFormData {
  return {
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
  };
}

export function EditEventForm({
  open,
  onOpenChange,
  initialFocusField,
  eventId,
  planActive,
  hasUnderstanding = false,
  defaults,
}: EditEventFormProps) {
  const mutation = useUpdateEventMutation();
  const previewMutation = usePreviewEventImpactMutation(eventId);
  const applyMutation = useApplyEventChangesMutation(eventId);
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

  const [impactState, setImpactState] = useState<ImpactState | null>(null);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [planningOpen, setPlanningOpen] = useState(false);
  const [validationAttempt, setValidationAttempt] = useState(0);
  const revealInvalidFields = useRef(false);

  const form = useForm<UpdateEventFormData>({
    resolver: zodResolver(updateEventSchema),
    defaultValues: toFormValues(defaults),
  });

  // The dialog stays mounted, so re-seed the fields from the latest canonical
  // values every time it opens — otherwise React Hook Form serves the values
  // frozen at first mount and the budget reads stale.
  const wasOpen = useRef(false);
  const pendingFocusField =
    useRef<EditEventFormProps["initialFocusField"]>(undefined);
  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset(toFormValues(defaults));
      setDetailsOpen(false);
      setPlanningOpen(initialFocusField === "leadPlannerId");
      pendingFocusField.current = initialFocusField;
    }
    wasOpen.current = open;
  }, [open, defaults, form, initialFocusField]);

  useEffect(() => {
    const focusField = pendingFocusField.current;
    if (!open || !focusField) return;
    if (focusField === "leadPlannerId" && (!planningOpen || isMembersLoading))
      return;

    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById(focusField);
      target?.focus();
      if (target) pendingFocusField.current = undefined;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, initialFocusField, planningOpen, isMembersLoading]);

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
    if (detailsFields?.some(([name]) => names.includes(name)) && !detailsOpen) {
      setDetailsOpen(true);
      return;
    }
    if (
      planningFields?.some(([name]) => names.includes(name)) &&
      !planningOpen
    ) {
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

  const buildEventPayload = useCallback(
    (payload: UpdateEventFormData): EventMutationPayload => {
      const selectedMember = members?.find(
        (m) => m.id === payload.leadPlannerId,
      );
      const plannerName = selectedMember
        ? `${selectedMember.firstName} ${selectedMember.lastName}`
        : undefined;
      return {
        name: payload.name?.trim() || undefined,
        description: payload.description?.trim(),
        eventType: payload.eventType,
        startDate: payload.startDate || undefined,
        endDate: payload.endDate || undefined,
        venueName: payload.venueName?.trim(),
        venueAddress: payload.venueAddress?.trim(),
        timezone: payload.timezone,
        attendeeCount: payload.attendeeCount ?? undefined,
        planningBudget: payload.planningBudget ?? undefined,
        corporateClient: payload.corporateClient?.trim(),
        leadPlannerName: plannerName,
        leadPlannerId: payload.leadPlannerId || undefined,
        planningDeadline: payload.planningDeadline || undefined,
        planningCurrency: payload.planningCurrency?.trim(),
      };
    },
    [members],
  );

  const submitForm = form.handleSubmit(
    async (payload) => {
      const allValues = buildEventPayload(payload);
      const dirtyFields = form.formState.dirtyFields;
      const fullPayload = Object.fromEntries(
        Object.entries(allValues).filter(([name]) =>
          name === "leadPlannerName"
            ? dirtyFields.leadPlannerId
            : dirtyFields[name as keyof UpdateEventFormData],
        ),
      ) as EventMutationPayload;

      // Detect which impact-sensitive fields actually changed
      const changedImpactFields: Record<string, unknown> = {};
      if (
        planActive &&
        payload.attendeeCount != null &&
        payload.attendeeCount !== (defaults.attendeeCount ?? undefined)
      ) {
        changedImpactFields.attendeeCount = payload.attendeeCount;
      }
      if (
        planActive &&
        payload.planningBudget != null &&
        payload.planningBudget !== (defaults.planningBudget ?? undefined)
      ) {
        changedImpactFields.planningBudget = payload.planningBudget;
      }

      // No impact-sensitive changes — save directly
      if (Object.keys(changedImpactFields).length === 0) {
        mutation.mutate(
          { eventId, event: fullPayload },
          {
            onError: (err) =>
              form.setError("root", {
                message:
                  err instanceof Error
                    ? err.message
                    : "Failed to update event.",
              }),
            onSuccess: () => onOpenChange(false),
          },
        );
        return;
      }

      // Preview the downstream impact before saving
      try {
        const result = await previewMutation.mutateAsync({
          changedFields: changedImpactFields,
        });

        // Build the non-impact payload (saved separately on accept)
        const nonImpact = {
          ...fullPayload,
          attendeeCount: undefined,
          planningBudget: undefined,
        };

        const labels: string[] = [];
        if (changedImpactFields.attendeeCount !== undefined)
          labels.push("attendee count");
        if (changedImpactFields.planningBudget !== undefined)
          labels.push("planning budget");

        setImpactState({
          previewData: mapImpactData(result),
          previewId: result.previewId,
          changedImpactFields,
          nonImpactPayload: nonImpact,
          changedFieldLabel: labels.join(" and "),
        });
      } catch {
        form.setError("root", {
          message: "Unable to preview the downstream impact. Please try again.",
        });
      }
    },
    () => {
      revealInvalidFields.current = true;
      setValidationAttempt((attempt) => attempt + 1);
    },
  );

  const handleImpactAccept = useCallback(async () => {
    if (!impactState) return;
    setAcceptError(null);

    let eventDetailsSaved = impactState.nonImpactSaved ?? false;
    try {
      if (!eventDetailsSaved) {
        await mutation.mutateAsync({
          eventId,
          event: impactState.nonImpactPayload,
        });
        eventDetailsSaved = true;
        setImpactState((current) =>
          current ? { ...current, nonImpactSaved: true } : current,
        );
      }
      await applyMutation.mutateAsync({
        changedFields: impactState.changedImpactFields,
        previewId: impactState.previewId,
      });
      setImpactState(null);
      onOpenChange(false);
    } catch (err) {
      setAcceptError(
        eventDetailsSaved
          ? `Event details were saved, but ${impactState.changedFieldLabel} could not be updated. Retry to finish saving those changes.${err instanceof Error ? ` ${err.message}` : ""}`
          : err instanceof Error
            ? err.message
            : "Event details could not be saved. Please try again.",
      );
    }
  }, [impactState, mutation, applyMutation, eventId, onOpenChange]);

  const handleGoBack = useCallback(() => {
    setImpactState(null);
    setAcceptError(null);
  }, []);

  const handleFormClose = useCallback(
    (isOpen: boolean) => {
      if (!isOpen) {
        setImpactState(null);
        setAcceptError(null);
        previewMutation.reset();
      }
      onOpenChange(isOpen);
    },
    [onOpenChange, previewMutation],
  );

  const rootError = form.formState.errors.root?.message;
  const isPreviewing = previewMutation.isPending;
  const isSaving = mutation.isPending;

  return (
    <>
      <AppDialog
        className="max-w-2xl!"
        footer={
          <div className="flex justify-end gap-3">
            <ActionButton
              onClick={() => onOpenChange(false)}
              size="default"
              type="button"
              variant="outline"
            >
              Cancel
            </ActionButton>
            <ActionButton
              isDisabled={isSaving || isPreviewing}
              size="default"
              type="submit"
              variant="primary"
              form="edit-event-form"
            >
              {isPreviewing
                ? "Checking impact…"
                : isSaving
                  ? "Saving…"
                  : "Save changes"}
            </ActionButton>
          </div>
        }
        onOpenChange={handleFormClose}
        open={open}
        title="Edit event"
      >
        {rootError ? (
          <InlineNotice
            className="mb-4"
            icon={<Icon name="Danger" size={16} />}
            title="Event changes could not be saved"
            tone="danger"
          >
            {rootError}
          </InlineNotice>
        ) : null}

        {hasUnderstanding ? (
          <InlineNotice
            className="mb-4"
            icon={<Icon name="DocumentText" size={16} />}
            title="Event details and brief understanding stay in sync"
            tone="info"
          >
            Changes to shared details update the Brief Understanding. Review any
            affected chapters before sending it to the client.
          </InlineNotice>
        ) : null}

        <FormProvider {...form}>
          <form
            className="space-y-6"
            id="edit-event-form"
            noValidate
            onSubmit={submitForm}
          >
            <p className="text-sm text-foreground-muted">
              Update event details and planning ownership. Your changes take
              effect when you save.
            </p>
            {groupedFields.map(({ group, fields }) => {
              const errorCount = fields.filter(([name]) =>
                Boolean(
                  form.formState.errors[
                    name as keyof typeof form.formState.errors
                  ],
                ),
              ).length;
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
                      tone="danger"
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <span>
                          You can save other changes and assign a lead planner
                          later.
                        </span>
                        <ActionButton
                          onClick={() => void refetchMembers()}
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          Try again
                        </ActionButton>
                      </div>
                    </InlineNotice>
                  ) : null}
                  <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {fields.map(([name, fieldSchema]) => {
                      const readOnly = ALWAYS_READ_ONLY_FIELDS.has(name);
                      return (
                        <FormField
                          key={name}
                          name={name}
                          label={fieldSchema["x-label"]}
                          type={resolveFieldType(fieldSchema["x-source"], name)}
                          placeholder={fieldSchema["x-description"]}
                          required={isRequired(CreateEventFormSchema, name)}
                          readOnly={readOnly}
                          disabled={
                            isSaving ||
                            isPreviewing ||
                            (name === "leadPlannerId" && isMembersLoading)
                          }
                          options={
                            name === "leadPlannerId"
                              ? memberOptions
                              : resolveFieldOptions(fieldSchema["x-source"])
                          }
                          className={cn(
                            name === "description" && "sm:col-span-2",
                          )}
                        />
                      );
                    })}
                  </section>
                </>
              );

              if (group.key === "essentials") {
                return (
                  <FormSection
                    key={group.key}
                    title={group.label}
                    description={group.description}
                    headingLevel={3}
                    divider={false}
                  >
                    {fieldsContent}
                  </FormSection>
                );
              }

              return (
                <FormDisclosure
                  key={group.key}
                  description={group.description}
                  errorCount={errorCount}
                  onOpenChange={
                    group.key === "details" ? setDetailsOpen : setPlanningOpen
                  }
                  open={group.key === "details" ? detailsOpen : planningOpen}
                  title={group.label}
                >
                  {fieldsContent}
                </FormDisclosure>
              );
            })}
          </form>
        </FormProvider>
      </AppDialog>

      {impactState && (
        <ImpactConfirmDialog
          open={true}
          onGoBack={handleGoBack}
          data={impactState.previewData}
          error={acceptError}
          onAccept={() => void handleImpactAccept()}
          accepting={mutation.isPending || applyMutation.isPending}
          changedFieldLabel={impactState.changedFieldLabel}
        />
      )}
    </>
  );
}
