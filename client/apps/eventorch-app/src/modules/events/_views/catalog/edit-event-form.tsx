"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormProvider, useForm } from "react-hook-form";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { FormField } from "@eventorch/ui/lib/inputs";
import { FormSection } from "@eventorch/ui/components/form-section";
import { FormDisclosure } from "@eventorch/ui/components/form-disclosure";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import {
  ImpactConfirmDialog,
  type ImpactPreviewData,
} from "@eventorch/ui/lib/impact-preview";
import {
  useUpdateEventMutation,
  useOrganizationMembers,
} from "../../hooks/use-planner-event";
import { useBudget } from "../../hooks/use-budget";
import type { BudgetResponse } from "../../types/budget";
import {
  usePreviewEventImpactMutation,
  useApplyEventChangesMutation,
} from "../../hooks/use-corporate-plan";
import { updateEventSchema, type UpdateEventFormData } from "../../schemas";
import {
  CreateEventFormSchema,
  CreateEventFormGroups,
  getGroupedFields,
  resolveFieldType,
  resolveFieldOptions,
  isRequired,
} from "../../form-schemas";
import type { PlanImpactPreviewResponse } from "../../types/corporate-planning";
import type { EventMutationPayload } from "../../types/orchestration";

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
 * Fields the Brief Understanding owns. When a UOB exists these are read-only on
 * the event form — they are edited in the Brief Understanding and projected onto
 * the event one-directionally (brief → UOB → event), so the form can never push
 * a rival value or raise a contradiction. Planner-operational fields
 * (lead planner, planning deadline, event type) stay editable here.
 */
const BRIEF_DERIVED_FIELDS: ReadonlySet<string> = new Set([
  "name",
  "description",
  "startDate",
  "endDate",
  "venueName",
  "venueAddress",
  "timezone",
  "attendeeCount",
  "planningBudget",
  "planningCurrency",
  "corporateClient",
]);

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
  /** When true, brief-derived fields render read-only (edited in the UOB). */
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

/**
 * Budget is a single source of truth: prefer the canonical EventBudget for
 * the budget/currency fields, falling back to the snapshot-derived defaults
 * only until it loads, so the form never opens on a stale budget.
 */
function toFormValues(
  defaults: EditEventFormProps["defaults"],
  budget?: BudgetResponse | null,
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
    planningBudget: budget?.totalAmount ?? defaults.planningBudget ?? undefined,
    corporateClient: defaults.corporateClient ?? "",
    leadPlannerName: defaults.leadPlannerName ?? "",
    leadPlannerId: defaults.leadPlannerId ?? "",
    planningDeadline: defaults.planningDeadline ?? "",
    planningCurrency: budget?.currency ?? defaults.planningCurrency ?? "",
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
  // Budget must be read under the same identifier the Budget page and UOB
  // section use (the URL param, which pages canonicalize between UUID and
  // slug) — not the `eventId` prop, which callers sometimes pass as a raw
  // UUID even while the URL has already moved to the slug — otherwise this
  // form ends up on a second, silently-stale cache entry.
  const params = useParams<{ readonly eventId?: string }>();
  const budgetIdentifier =
    typeof params.eventId === "string" ? params.eventId : eventId;
  const { data: budget } = useBudget(budgetIdentifier);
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
    defaultValues: toFormValues(defaults, budget),
  });

  // The dialog stays mounted, so re-seed the fields from the latest canonical
  // values every time it opens — otherwise React Hook Form serves the values
  // frozen at first mount and the budget reads stale.
  const wasOpen = useRef(false);
  const pendingFocusField = useRef<EditEventFormProps["initialFocusField"]>(
    undefined,
  );
  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset(toFormValues(defaults, budget));
      setDetailsOpen(false);
      setPlanningOpen(initialFocusField === "leadPlannerId");
      pendingFocusField.current = initialFocusField;
    }
    wasOpen.current = open;
  }, [open, defaults, budget, form, initialFocusField]);

  useEffect(() => {
    const focusField = pendingFocusField.current;
    if (!open || !focusField) return;
    if (
      focusField === "leadPlannerId" &&
      (!planningOpen || isMembersLoading)
    ) return;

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
    if (
      detailsFields?.some(([name]) => names.includes(name)) &&
      !detailsOpen
    ) {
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

  // Budget is a live reflection of the single source of truth. Keep the
  // field tracking the canonical value even after the form is open (e.g. the
  // budget query was mid-revalidation at open, or another surface just edited
  // it), unless the user is actively editing it here.
  useEffect(() => {
    if (!open) return;
    if (
      budget?.totalAmount != null &&
      !form.formState.dirtyFields.planningBudget
    ) {
      form.setValue("planningBudget", budget.totalAmount);
    }
    if (budget?.currency && !form.formState.dirtyFields.planningCurrency) {
      form.setValue("planningCurrency", budget.currency);
    }
  }, [open, budget, form]);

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
      };
    },
    [members],
  );

  const submitForm = form.handleSubmit(async (payload) => {
    const fullPayload = buildEventPayload(payload);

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
                err instanceof Error ? err.message : "Failed to update event.",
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
  }, () => {
    revealInvalidFields.current = true;
    setValidationAttempt((attempt) => attempt + 1);
  });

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
            <MainButton
              onClick={() => onOpenChange(false)}
              size="default"
              type="button"
              variant="outline"
            >
              Cancel
            </MainButton>
            <MainButton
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
            </MainButton>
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
            tone="risk"
          >
            {rootError}
          </InlineNotice>
        ) : null}

        {hasUnderstanding ? (
          <InlineNotice
            className="mb-4"
            icon={<Icon name="DocumentText" size={16} />}
            title="Some event details come from the brief"
            tone="neutral"
          >
            <p className="m-0">
              Brief details are managed in the Brief Understanding — the source
              of truth for this event.{" "}
              <Link
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                href={`/events/${params.eventId ?? eventId}/concept/understanding`}
              >
                Edit in Brief Understanding
                <Icon name="ArrowRight2" size={12} />
              </Link>
            </p>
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
              Update event details and planning ownership. Your changes take effect when you save.
            </p>
            {groupedFields.map(({ group, fields }) => {
              const errorCount = fields.filter(([name]) =>
                Boolean(form.formState.errors[name as keyof typeof form.formState.errors]),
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
                      tone="risk"
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <span>
                          You can save other changes and assign a lead planner later.
                        </span>
                        <MainButton
                          onClick={() => void refetchMembers()}
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          Try again
                        </MainButton>
                      </div>
                    </InlineNotice>
                  ) : null}
                  <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {fields.map(([name, fieldSchema]) => {
                      const readOnly =
                        ALWAYS_READ_ONLY_FIELDS.has(name) ||
                        (hasUnderstanding && BRIEF_DERIVED_FIELDS.has(name));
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
