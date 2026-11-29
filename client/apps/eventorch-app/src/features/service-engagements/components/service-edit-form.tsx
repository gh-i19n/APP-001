"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import {
  FormField,
  type FieldType,
  type Option,
} from "@eventorch/ui/components/inputs/index";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import {
  FormProvider,
  useFieldArray,
  useForm,
  type Control,
} from "react-hook-form";
import { z } from "zod";

import type {
  ServiceConstraintDef,
  ServiceDeliverableDef,
  ServiceDependenciesDef,
  ServiceDependencyRefDef,
  ServiceOwnerDef,
  ServiceProviderDef,
  ServiceRequirementDef,
  ServiceRequirementStatus,
  ServiceScopeDef,
  ServiceTiming,
  ServiceTimingDef,
} from "@eventorch/api/contracts/corporate-planning";

export type Priority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type DependencyType = "FS" | "SS" | "FF" | "SF";
export type DependencyCriticality = "MEDIUM" | "HIGH" | "CRITICAL";

export interface ServiceDependencyDraft {
  readonly upstreamServiceId: string;
  readonly dependencyType: DependencyType;
  readonly criticality: DependencyCriticality;
  readonly reason: string;
}

export interface ServiceEditValues {
  readonly serviceName: string;
  readonly category: string;
  readonly description: string;
  readonly riskIfMissing: string;
  readonly status: ServiceRequirementStatus;
  readonly priority: Priority;
  readonly timing: ServiceTiming;
  readonly capabilityType: string | null;
  readonly owner: ServiceOwnerDef | null;
  readonly provider: ServiceProviderDef | null;
  readonly scope: ServiceScopeDef | null;
  readonly requirements: readonly ServiceRequirementDef[];
  readonly deliverables: readonly ServiceDeliverableDef[];
  readonly acceptanceCriteria: readonly string[];
  readonly constraints: readonly ServiceConstraintDef[];
  readonly timingDetails: ServiceTimingDef | null;
  readonly serviceDependencies: ServiceDependenciesDef | null;
  readonly newDependency: ServiceDependencyDraft | null;
}

export interface CapabilityOption {
  readonly id: string;
  readonly label: string;
}

export interface ServiceOption {
  readonly id: string;
  readonly label: string;
}

export interface ServiceEditFormField {
  readonly name: keyof ServiceEditFormValues;
  readonly label: string;
  readonly type: FieldType;
  readonly options?: readonly Option[];
  readonly helper?: string;
  readonly placeholder?: string;
}

export interface ServiceEditFormSection {
  readonly title: string;
  readonly description?: string;
  readonly fields: readonly ServiceEditFormField[];
}

interface ServiceEditFormProps {
  readonly values: ServiceEditValues;
  /** Reserved: the capability and dependency UIs are hidden for now (call sites still pass these). */
  readonly capabilities: readonly CapabilityOption[];
  readonly services: readonly ServiceOption[];
  readonly saving: boolean;
  readonly onSave: (values: ServiceEditValues) => void;
  readonly onCancel: () => void;
  /** When set, the <form> gets this id so an external submit button can target it via `form=`. */
  readonly formId?: string;
  /** Hide the built-in Cancel/Save bar (e.g. when the host renders them in a fixed footer). */
  readonly hideActions?: boolean;
}

const PLANNER_STATUS_OPTIONS = [
  {
    value: "REQUIRED",
    label: "Required",
    description: "This service must be part of the plan.",
  },
  {
    value: "OPTIONAL",
    label: "Optional",
    description: "Useful for this event, but not required for plan approval.",
  },
  {
    value: "NOT_APPLICABLE",
    label: "Not needed",
    description: "This service does not apply to this event.",
  },
  {
    value: "SCOPED",
    label: "Definition complete",
    description:
      "The planner has filled enough detail for coordination handoff.",
  },
  {
    value: "NEEDS_REVIEW",
    label: "Needs review",
    description: "Someone should check this service before approval.",
  },
] as const satisfies readonly {
  readonly value: ServiceRequirementStatus;
  readonly label: string;
  readonly description: string;
}[];

const PLANNER_STATUS_VALUES = PLANNER_STATUS_OPTIONS.map(
  (option) => option.value,
) as ["REQUIRED", "OPTIONAL", "NOT_APPLICABLE", "SCOPED", "NEEDS_REVIEW"];

type PlannerStatus = (typeof PLANNER_STATUS_VALUES)[number];

const PLANNER_STATUS_HELP: Record<PlannerStatus, string> =
  PLANNER_STATUS_OPTIONS.reduce(
    (accumulator, option) => ({
      ...accumulator,
      [option.value]: option.description,
    }),
    {} as Record<PlannerStatus, string>,
  );

const PRIORITY_OPTIONS = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
] as const satisfies readonly Priority[];

const TIMING_OPTIONS = [
  "PRE_EVENT",
  "HYBRID",
  "EVENT_DAY",
  "POST_EVENT",
] as const satisfies readonly ServiceTiming[];

const DEPENDENCY_TYPES = ["FS", "SS", "FF", "SF"] as const;
const DEPENDENCY_CRITICALITIES = ["MEDIUM", "HIGH", "CRITICAL"] as const;

const CONSTRAINT_TYPES = [
  { value: "BUDGET", label: "Budget" },
  { value: "REGULATORY", label: "Regulatory" },
  { value: "LOGISTICAL", label: "Logistical" },
  { value: "TIMING", label: "Timing" },
  { value: "CAPACITY", label: "Capacity" },
  { value: "CONTRACTUAL", label: "Contractual" },
  { value: "OTHER", label: "Other" },
] as const;

const CONSTRAINT_SEVERITIES = [
  { value: "CRITICAL", label: "Critical" },
  { value: "HIGH", label: "High" },
  { value: "MEDIUM", label: "Medium" },
  { value: "LOW", label: "Low" },
] as const;

const serviceEditSchema = z.object({
  // serviceName and category are no longer edited in the form (shown read-only in the
  // detail view); their seeded values round-trip unchanged, so no user-facing validation.
  serviceName: z.string(),
  category: z.string(),
  description: z.string(),
  riskIfMissing: z.string(),
  status: z.enum(PLANNER_STATUS_VALUES),
  priority: z.enum(PRIORITY_OPTIONS),
  timing: z.enum(TIMING_OPTIONS),
  capabilityType: z.string(),
  ownerRole: z.string(),
  ownerName: z.string(),
  responsibleTeam: z.string(),
  providerName: z.string(),
  scopeKnown: z.string(),
  scopeUnknown: z.string(),
  scopeExcluded: z.string(),
  scopeOpenQuestions: z.string(),
  requirements: z.array(z.object({ value: z.string() })),
  deliverables: z.array(z.object({ value: z.string() })),
  acceptanceCriteria: z.array(z.object({ value: z.string() })),
  constraints: z.array(
    z.object({
      description: z.string(),
      type: z.string(),
      severity: z.string(),
    }),
  ),
  planningStartDate: z.string(),
  requiredByDate: z.string(),
  executionStart: z.string(),
  executionEnd: z.string(),
  dependencyServiceId: z.string(),
  dependencyType: z.enum(DEPENDENCY_TYPES),
  dependencyCriticality: z.enum(DEPENDENCY_CRITICALITIES),
  dependencyReason: z.string(),
});

export type ServiceEditFormValues = z.infer<typeof serviceEditSchema>;

/** One row in a repeatable single-line list (requirements / deliverables). */
type FieldItem = { value: string };

export const UNASSIGNED_CAPABILITY_VALUE = "__UNASSIGNED__";
export const NO_DEPENDENCY_VALUE = "__NO_DEPENDENCY__";

const humanize = (value: string): string =>
  value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const toOptions = (values: readonly string[]): Option[] =>
  values.map((value) => ({ value, label: humanize(value) }));

const linesToText = (values: readonly (string | null | undefined)[]): string =>
  values.filter((value): value is string => Boolean(value?.trim())).join("\n");

const textToLines = (value: string): string[] =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

// Requirements and deliverables are edited as repeatable single-line inputs. The form models
// each as an array of `{ value }` rows (react-hook-form's useFieldArray needs object items).
const requirementsToItems = (
  requirements: readonly ServiceRequirementDef[],
): FieldItem[] =>
  requirements.map((item) => ({ value: item.description ?? "" }));

const deliverablesToItems = (
  deliverables: readonly ServiceDeliverableDef[],
): FieldItem[] => deliverables.map((item) => ({ value: item.name ?? "" }));

const itemsToRequirements = (
  items: readonly FieldItem[],
  existing: readonly ServiceRequirementDef[],
): ServiceRequirementDef[] =>
  items
    .map((item) => item.value.trim())
    .filter(Boolean)
    .map((description, index) => ({
      id: existing[index]?.id ?? null,
      type: existing[index]?.type ?? "PLANNING",
      description,
      source: existing[index]?.source ?? "planner",
      priority: existing[index]?.priority ?? "MEDIUM",
      needsHumanReview: false,
    }));

const itemsToDeliverables = (
  items: readonly FieldItem[],
  existing: readonly ServiceDeliverableDef[],
): ServiceDeliverableDef[] =>
  items
    .map((item) => item.value.trim())
    .filter(Boolean)
    .map((name, index) => ({
      id: existing[index]?.id ?? null,
      serviceId: existing[index]?.serviceId ?? null,
      name,
      description: existing[index]?.description ?? null,
      dueDate: existing[index]?.dueDate ?? null,
      status: existing[index]?.status ?? "PLANNED",
      phase: existing[index]?.phase ?? "PLANNING",
      dependsOn: existing[index]?.dependsOn ?? [],
    }));

const isPlannerStatus = (
  status: ServiceRequirementStatus,
): status is PlannerStatus =>
  PLANNER_STATUS_VALUES.includes(status as PlannerStatus);

const toPlannerStatus = (status: ServiceRequirementStatus): PlannerStatus =>
  isPlannerStatus(status) ? status : "NEEDS_REVIEW";

export function toServiceEditFormValues(
  values: ServiceEditValues,
): ServiceEditFormValues {
  return {
    serviceName: values.serviceName,
    category: values.category,
    description: values.description,
    riskIfMissing: values.riskIfMissing,
    status: toPlannerStatus(values.status),
    priority: values.priority,
    timing: values.timing,
    capabilityType: values.capabilityType ?? UNASSIGNED_CAPABILITY_VALUE,
    ownerRole: values.owner?.ownerRole ?? "",
    ownerName: values.owner?.ownerName ?? "",
    responsibleTeam: values.owner?.responsibleTeam ?? "",
    providerName: values.provider?.providerName ?? "",
    scopeKnown: linesToText(values.scope?.known ?? []),
    scopeUnknown: linesToText(values.scope?.unknown ?? []),
    scopeExcluded: linesToText(values.scope?.excluded ?? []),
    scopeOpenQuestions: linesToText(values.scope?.openQuestions ?? []),
    requirements: requirementsToItems(values.requirements),
    deliverables: deliverablesToItems(values.deliverables),
    acceptanceCriteria: values.acceptanceCriteria.map((s) => ({ value: s })),
    constraints: values.constraints.map((c) => ({
      description: c.description ?? "",
      type: c.type ?? "OTHER",
      severity: c.severity ?? "MEDIUM",
    })),
    planningStartDate: values.timingDetails?.planningStartDate ?? "",
    requiredByDate: values.timingDetails?.requiredByDate ?? "",
    executionStart: values.timingDetails?.executionWindow?.start ?? "",
    executionEnd: values.timingDetails?.executionWindow?.end ?? "",
    dependencyServiceId:
      values.newDependency?.upstreamServiceId ?? NO_DEPENDENCY_VALUE,
    dependencyType: values.newDependency?.dependencyType ?? "FS",
    dependencyCriticality: values.newDependency?.criticality ?? "HIGH",
    dependencyReason: values.newDependency?.reason ?? "",
  };
}

export function toServiceEditValues(
  formValues: ServiceEditFormValues,
  current?: ServiceEditValues,
): ServiceEditValues {
  const existing = current ?? {
    serviceName: "",
    category: "",
    description: "",
    riskIfMissing: "",
    status: "NEEDS_REVIEW" as ServiceRequirementStatus,
    priority: "MEDIUM" as Priority,
    timing: "PRE_EVENT" as ServiceTiming,
    capabilityType: null,
    owner: null,
    provider: null,
    scope: null,
    requirements: [],
    deliverables: [],
    acceptanceCriteria: [],
    constraints: [],
    timingDetails: null,
    serviceDependencies: null,
    newDependency: null,
  };
  const dependencySelected =
    formValues.dependencyServiceId !== NO_DEPENDENCY_VALUE;
  const dependencyReason = formValues.dependencyReason.trim();
  const newDependency: ServiceDependencyDraft | null = dependencySelected
    ? {
        upstreamServiceId: formValues.dependencyServiceId,
        dependencyType: formValues.dependencyType,
        criticality: formValues.dependencyCriticality,
        reason: dependencyReason,
      }
    : null;
  return {
    serviceName: formValues.serviceName.trim(),
    category: formValues.category.trim(),
    description: formValues.description.trim(),
    riskIfMissing: formValues.riskIfMissing.trim(),
    status: formValues.status,
    priority: formValues.priority,
    timing: formValues.timing,
    capabilityType:
      formValues.capabilityType === UNASSIGNED_CAPABILITY_VALUE
        ? null
        : formValues.capabilityType,
    owner: {
      ...(existing.owner ?? {}),
      ownerRole: formValues.ownerRole.trim() || null,
      stakeholderId: existing.owner?.stakeholderId ?? null,
      ownerName: formValues.ownerName.trim() || null,
      responsibleTeam: formValues.responsibleTeam.trim() || null,
    },
    provider: {
      ...(existing.provider ?? {}),
      providerKnown: existing.provider?.providerKnown ?? null,
      providerName: formValues.providerName.trim() || null,
      providerType: existing.provider?.providerType ?? null,
      contractStatus: existing.provider?.contractStatus ?? null,
      contactName: existing.provider?.contactName ?? null,
      contactEmail: existing.provider?.contactEmail ?? null,
      needsHumanReview: existing.provider?.needsHumanReview ?? null,
    },
    scope: {
      known: textToLines(formValues.scopeKnown),
      unknown: textToLines(formValues.scopeUnknown),
      excluded: textToLines(formValues.scopeExcluded),
      openQuestions: textToLines(formValues.scopeOpenQuestions),
    },
    requirements: itemsToRequirements(
      formValues.requirements,
      existing.requirements,
    ),
    deliverables: itemsToDeliverables(
      formValues.deliverables,
      existing.deliverables,
    ),
    acceptanceCriteria: formValues.acceptanceCriteria
      .map((item) => item.value.trim())
      .filter(Boolean),
    constraints: formValues.constraints
      .filter((item) => item.description.trim())
      .map((item, index) => ({
        id: existing.constraints[index]?.id ?? null,
        description: item.description.trim(),
        type: item.type || null,
        severity: item.severity || null,
      })),
    timingDetails: {
      ...(existing.timingDetails ?? {}),
      planningStartDate: formValues.planningStartDate.trim() || null,
      requiredByDate: formValues.requiredByDate.trim() || null,
      executionWindow: {
        start: formValues.executionStart.trim() || null,
        end: formValues.executionEnd.trim() || null,
      },
      milestones: existing.timingDetails?.milestones ?? [],
    },
    serviceDependencies: appendServiceDependency(
      existing.serviceDependencies,
      newDependency,
    ),
    newDependency,
  };
}

function appendServiceDependency(
  current: ServiceDependenciesDef | null,
  draft: ServiceDependencyDraft | null,
): ServiceDependenciesDef | null {
  if (!draft) return current;
  const dependsOn = current?.dependsOn ?? [];
  const duplicate = dependsOn.some(
    (item) => item.serviceId === draft.upstreamServiceId,
  );
  const nextDependency: ServiceDependencyRefDef = {
    serviceId: draft.upstreamServiceId,
    dependencyType: draft.dependencyType,
    criticality: draft.criticality,
    reason: draft.reason || null,
  };
  return {
    dependsOn: duplicate ? dependsOn : [...dependsOn, nextDependency],
    blocks: current?.blocks ?? [],
  };
}

export function buildServiceEditFormSchema(
  capabilities: readonly CapabilityOption[],
): readonly ServiceEditFormSection[] {
  const capabilityOptions: Option[] = [
    { value: UNASSIGNED_CAPABILITY_VALUE, label: "Unassigned" },
    ...capabilities.map((item) => ({ value: item.id, label: item.label })),
  ];
  return [
    {
      title: "Decision",
      fields: [
        {
          name: "status",
          label: "Planning decision",
          type: "select",
          options: PLANNER_STATUS_OPTIONS.map((option) => ({
            value: option.value,
            label: option.label,
          })),
        },
        {
          name: "priority",
          label: "Priority",
          type: "select",
          options: toOptions(PRIORITY_OPTIONS),
        },
      ],
    },
    {
      title: "Ownership",
      fields: [
        // TODO: replace this free-text field with a team-planner dropdown once the
        // EventOrch users/team feature ships (it will then set a planner reference).
        {
          name: "ownerName",
          label: "Owner",
          type: "text",
          placeholder: "Planner name",
        },
      ],
    },
    {
      title: "Timing",
      fields: [
        {
          name: "timing",
          label: "Timing bucket",
          type: "select",
          options: toOptions(TIMING_OPTIONS),
        },
      ],
    },
    {
      title: "Capability",
      fields: [
        {
          name: "capabilityType",
          label: "Capability",
          type: "select",
          options: capabilityOptions,
        },
      ],
    },
  ];
}

export function toServiceUpdateFields(
  values: ServiceEditValues,
): Record<string, unknown> {
  return {
    serviceName: values.serviceName,
    category: values.category,
    description: values.description || null,
    riskIfMissing: values.riskIfMissing || null,
    status: values.status,
    priority: values.priority,
    timing: values.timing,
    capabilityType: values.capabilityType,
    owner: values.owner,
    provider: values.provider,
    scope: values.scope,
    requirements: values.requirements,
    deliverables: values.deliverables,
    acceptanceCriteria: values.acceptanceCriteria,
    constraints: values.constraints,
    timingDetails: values.timingDetails,
    serviceDependencies: values.serviceDependencies,
  };
}

/**
 * A repeatable single-line input list bound to a react-hook-form field array. Renders one text
 * input per row with a Remove control, plus an Add button that appends an empty row.
 */
function RepeatableInputList({
  control,
  name,
  label,
  addLabel,
  placeholder,
  disabled,
}: {
  readonly control: Control<ServiceEditFormValues>;
  readonly name: "requirements" | "deliverables" | "acceptanceCriteria";
  readonly label: string;
  readonly addLabel: string;
  readonly placeholder: string;
  readonly disabled: boolean;
}) {
  const { fields, append, remove } = useFieldArray({ control, name });

  return (
    <section className="flex flex-col gap-2">
      <h4 className="text-xs font-semibold text-foreground-muted">{label}</h4>
      <div className="flex flex-col gap-1.5">
        {fields.length === 0 ? (
          <p className="m-0 text-xs text-foreground-muted italic">None yet.</p>
        ) : (
          fields.map((field, index) => (
            <div key={field.id} className="flex items-center gap-2">
              <div className="flex-1">
                <FormField
                  name={`${name}.${index}.value`}
                  type="text"
                  placeholder={placeholder}
                  disabled={disabled}
                />
              </div>
              <ActionButton
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => remove(index)}
                isDisabled={disabled}
                ariaLabel="Remove"
                isIconOnly
                icon={<Icon name="CloseCircle" size={12} />}
                className="w-6 h-6 rounded text-foreground-muted shadow-none hover:text-danger hover:bg-danger/10 shrink-0"
              />
            </div>
          ))
        )}
      </div>
      <ActionButton
        type="button"
        variant="ghost"
        onClick={() => append({ value: "" })}
        isDisabled={disabled}
        className="h-auto w-fit gap-1 p-0 text-xs font-medium text-primary shadow-none hover:bg-transparent hover:text-primary/80"
        icon={<Icon name="Add" size={11} />}
        isLeftIconVisible
      >
        {addLabel}
      </ActionButton>
    </section>
  );
}

/**
 * A repeatable multi-field list for the service's constraints (description +
 * type + severity per row), bound to the same `useFieldArray` pattern as
 * `RepeatableInputList` but with three inputs per row instead of one.
 */
function RepeatableConstraintList({
  control,
  disabled,
}: {
  readonly control: Control<ServiceEditFormValues>;
  readonly disabled: boolean;
}) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: "constraints",
  });

  return (
    <section className="flex flex-col gap-2">
      <h4 className="text-xs font-semibold text-foreground-muted">
        Constraints
      </h4>
      <div className="flex flex-col gap-2">
        {fields.length === 0 ? (
          <p className="m-0 text-xs text-foreground-muted italic">None yet.</p>
        ) : (
          fields.map((field, index) => (
            <div
              key={field.id}
              className="flex flex-col gap-1.5 p-3 rounded-lg border border-border bg-surface"
            >
              <div className="flex items-start gap-2">
                <div className="flex-1">
                  <FormField
                    name={`constraints.${index}.description`}
                    type="text"
                    placeholder="Describe the constraint"
                    disabled={disabled}
                  />
                </div>
                <ActionButton
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => remove(index)}
                  isDisabled={disabled}
                  ariaLabel="Remove constraint"
                  isIconOnly
                  icon={<Icon name="CloseCircle" size={12} />}
                  className="w-6 h-6 mt-1 rounded text-foreground-muted shadow-none hover:text-danger hover:bg-danger/10 shrink-0"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <FormField
                  name={`constraints.${index}.type`}
                  type="select"
                  options={CONSTRAINT_TYPES.map(({ value, label }) => ({
                    value,
                    label,
                  }))}
                  disabled={disabled}
                />
                <FormField
                  name={`constraints.${index}.severity`}
                  type="select"
                  options={CONSTRAINT_SEVERITIES.map(({ value, label }) => ({
                    value,
                    label,
                  }))}
                  disabled={disabled}
                />
              </div>
            </div>
          ))
        )}
      </div>
      <ActionButton
        type="button"
        variant="ghost"
        onClick={() =>
          append({ description: "", type: "OTHER", severity: "MEDIUM" })
        }
        isDisabled={disabled}
        className="h-auto w-fit gap-1 p-0 text-xs font-medium text-primary shadow-none hover:bg-transparent hover:text-primary/80"
        icon={<Icon name="Add" size={11} />}
        isLeftIconVisible
      >
        Add constraint
      </ActionButton>
    </section>
  );
}

export function ServiceEditForm({
  values,
  capabilities,
  saving,
  onSave,
  onCancel,
  formId,
  hideActions = false,
}: ServiceEditFormProps) {
  const methods = useForm<ServiceEditFormValues>({
    resolver: zodResolver(serviceEditSchema),
    defaultValues: toServiceEditFormValues(values),
  });
  const selectedStatus = methods.watch("status");

  useEffect(() => {
    methods.reset(toServiceEditFormValues(values));
  }, [methods, values]);

  const handleSubmit = methods.handleSubmit((formValues) =>
    onSave(toServiceEditValues(formValues, values)),
  );

  const capabilityOptions: Option[] = [
    { value: UNASSIGNED_CAPABILITY_VALUE, label: "Unassigned" },
    ...capabilities.map((item) => ({ value: item.id, label: item.label })),
  ];

  return (
    <FormProvider {...methods}>
      <form
        id={formId}
        onSubmit={handleSubmit}
        className={[
          "[&_input]:h-8! [&_input]:text-xs! [&_input]:shadow-none! [&_input]:px-2.5!",
          "[&_textarea]:text-xs! [&_textarea]:min-h-12! [&_textarea]:shadow-none! [&_textarea]:px-2.5!",
          "[&_button[role=combobox]]:h-8! [&_button[role=combobox]]:text-xs! [&_button[role=combobox]]:shadow-none! [&_button[role=combobox]]:px-2.5!",
          "[&_label]:text-xs! [&_label]:font-medium! [&_label]:leading-none!",
        ].join(" ")}
      >
        <div className="grid grid-cols-[2fr_3fr] gap-0">
          {/* Left column — decision metadata */}
          <div className="pr-6 flex flex-col gap-5">
            <section className="flex flex-col gap-3">
              <h4 className="text-xs font-semibold text-foreground-muted">
                Decision
              </h4>
              <FormField
                name="status"
                label="Planning decision"
                type="select"
                options={PLANNER_STATUS_OPTIONS.map((o) => ({
                  value: o.value,
                  label: o.label,
                }))}
                disabled={saving}
              />
              {selectedStatus ? (
                <p className="m-0 -mt-1.5 text-xs leading-snug text-foreground-muted">
                  {PLANNER_STATUS_HELP[selectedStatus]}
                </p>
              ) : null}
              <div className="grid grid-cols-2 gap-2">
                <FormField
                  name="priority"
                  label="Priority"
                  type="select"
                  options={toOptions(PRIORITY_OPTIONS)}
                  disabled={saving}
                />
                <FormField
                  name="timing"
                  label="Timing"
                  type="select"
                  options={toOptions(TIMING_OPTIONS)}
                  disabled={saving}
                />
              </div>
            </section>

            <section className="flex flex-col gap-3">
              <h4 className="text-xs font-semibold text-foreground-muted">
                Assignment
              </h4>
              <FormField
                name="ownerName"
                label="Owner"
                type="text"
                placeholder="Planner name"
                disabled={saving}
              />
              <FormField
                name="capabilityType"
                label="Capability"
                type="select"
                options={capabilityOptions}
                disabled={saving}
              />
            </section>
          </div>

          {/* Right column — repeatable content */}
          <div className="pl-6 border-l border-border flex flex-col gap-5">
            <RepeatableInputList
              control={methods.control}
              name="requirements"
              label="Requirements"
              addLabel="Add requirement"
              placeholder="Describe one requirement"
              disabled={saving}
            />
            <RepeatableInputList
              control={methods.control}
              name="deliverables"
              label="Deliverables"
              addLabel="Add deliverable"
              placeholder="Describe one deliverable"
              disabled={saving}
            />
            <RepeatableInputList
              control={methods.control}
              name="acceptanceCriteria"
              label="Acceptance criteria"
              addLabel="Add criterion"
              placeholder="e.g. Contract counter-signed by venue"
              disabled={saving}
            />
            <RepeatableConstraintList
              control={methods.control}
              disabled={saving}
            />
          </div>
        </div>

        {hideActions ? null : (
          <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-border">
            <ActionButton
              type="button"
              variant="outline"
              size="sm"
              onClick={onCancel}
              isDisabled={saving}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              variant="primary"
              size="sm"
              isDisabled={saving}
            >
              {saving ? "Saving…" : "Save definition"}
            </ActionButton>
          </div>
        )}
      </form>
    </FormProvider>
  );
}
