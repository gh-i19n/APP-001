'use client';

import { Button } from '@eventorch/ui/components/button';
import {
  FormField,
  type FieldType,
  type Option,
} from '@eventorch/ui/lib/inputs';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm } from 'react-hook-form';
import { useEffect } from 'react';
import { z } from 'zod';

import type {
  ServiceRequirementStatus,
  ServiceTiming,
} from '../../types/corporate-planning';

/**
 * Priority is not exported as a named union from the planning types (the
 * `priority` field is typed as a plain string there), so the closed set the
 * editor offers is declared locally.
 */
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface ServiceEditValues {
  readonly status: ServiceRequirementStatus;
  readonly priority: Priority;
  readonly timing: ServiceTiming;
  readonly workstreamId: string | null;
  readonly ownerRole: string;
}

export interface WorkstreamOption {
  readonly id: string;
  readonly label: string;
}

export interface ServiceEditFormField {
  readonly name: keyof ServiceEditFormValues;
  readonly label: string;
  readonly type: FieldType;
  readonly options?: readonly Option[];
}

interface ServiceEditFormProps {
  readonly values: ServiceEditValues;
  readonly workstreams: readonly WorkstreamOption[];
  readonly saving: boolean;
  readonly onSave: (values: ServiceEditValues) => void;
  readonly onCancel: () => void;
}

const PLANNER_STATUS_OPTIONS = [
  {
    value: 'REQUIRED',
    label: 'Required',
    description: 'This service must be part of the plan.',
  },
  {
    value: 'OPTIONAL',
    label: 'Optional',
    description: 'Useful for this event, but not required for plan approval.',
  },
  {
    value: 'NOT_APPLICABLE',
    label: 'Not needed',
    description: 'This service does not apply to this event.',
  },
  {
    value: 'SCOPED',
    label: 'Details added',
    description: 'The service requirements are clear enough for plan review.',
  },
  {
    value: 'NEEDS_REVIEW',
    label: 'Needs review',
    description: 'Someone should check this service before approval.',
  },
] as const satisfies readonly {
  readonly value: ServiceRequirementStatus;
  readonly label: string;
  readonly description: string;
}[];

const PLANNER_STATUS_VALUES = PLANNER_STATUS_OPTIONS.map(
  (option) => option.value,
) as [
  'REQUIRED',
  'OPTIONAL',
  'NOT_APPLICABLE',
  'SCOPED',
  'NEEDS_REVIEW',
];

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
  'LOW',
  'MEDIUM',
  'HIGH',
  'CRITICAL',
] as const satisfies readonly Priority[];

const TIMING_OPTIONS = [
  'PRE_EVENT',
  'HYBRID',
  'EVENT_DAY',
  'POST_EVENT',
] as const satisfies readonly ServiceTiming[];

const serviceEditSchema = z.object({
  status: z.enum(PLANNER_STATUS_VALUES),
  priority: z.enum(PRIORITY_OPTIONS),
  timing: z.enum(TIMING_OPTIONS),
  workstreamId: z.string(),
  ownerRole: z.string(),
});

export type ServiceEditFormValues = z.infer<typeof serviceEditSchema>;

export const UNASSIGNED_WORKSTREAM_VALUE = '__UNASSIGNED__';

const humanize = (value: string): string =>
  value
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

const toOptions = (values: readonly string[]): Option[] =>
  values.map((value) => ({ value, label: humanize(value) }));

const isPlannerStatus = (status: ServiceRequirementStatus): status is PlannerStatus =>
  PLANNER_STATUS_VALUES.includes(status as PlannerStatus);

const toPlannerStatus = (status: ServiceRequirementStatus): PlannerStatus =>
  isPlannerStatus(status) ? status : 'NEEDS_REVIEW';

export function toServiceEditFormValues(
  values: ServiceEditValues,
): ServiceEditFormValues {
  return {
    ...values,
    status: toPlannerStatus(values.status),
    workstreamId: values.workstreamId ?? UNASSIGNED_WORKSTREAM_VALUE,
  };
}

export function toServiceEditValues(
  values: ServiceEditFormValues,
): ServiceEditValues {
  return {
    ...values,
    workstreamId:
      values.workstreamId === UNASSIGNED_WORKSTREAM_VALUE
        ? null
        : values.workstreamId,
  };
}

export function buildServiceEditFormSchema(
  workstreams: readonly WorkstreamOption[],
): readonly ServiceEditFormField[] {
  return [
    {
      name: 'status',
      label: 'Planning decision',
      type: 'select',
      options: PLANNER_STATUS_OPTIONS.map((option) => ({
        value: option.value,
        label: option.label,
      })),
    },
    {
      name: 'priority',
      label: 'Priority',
      type: 'select',
      options: toOptions(PRIORITY_OPTIONS),
    },
    {
      name: 'timing',
      label: 'Timing',
      type: 'select',
      options: toOptions(TIMING_OPTIONS),
    },
    {
      name: 'workstreamId',
      label: 'Workstream',
      type: 'select',
      options: [
        { value: UNASSIGNED_WORKSTREAM_VALUE, label: 'Unassigned' },
        ...workstreams.map((workstream) => ({
          value: workstream.id,
          label: workstream.label,
        })),
      ],
    },
    {
      name: 'ownerRole',
      label: 'Owner role',
      type: 'text',
    },
  ];
}

export function ServiceEditForm({
  values,
  workstreams,
  saving,
  onSave,
  onCancel,
}: ServiceEditFormProps) {
  const methods = useForm<ServiceEditFormValues>({
    resolver: zodResolver(serviceEditSchema),
    defaultValues: toServiceEditFormValues(values),
  });
  const formSchema = buildServiceEditFormSchema(workstreams);
  const selectedStatus = methods.watch('status');

  useEffect(() => {
    methods.reset(toServiceEditFormValues(values));
  }, [methods, values]);

  const handleSubmit = methods.handleSubmit((formValues) =>
    onSave(toServiceEditValues(formValues)),
  );

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {formSchema.map((field) => (
          <div key={field.name} className="flex flex-col gap-1">
            <FormField
              name={field.name}
              label={field.label}
              type={field.type}
              options={field.options ? [...field.options] : undefined}
              disabled={saving}
            />
            {field.name === 'status' ? (
              <p className="m-0 text-[12px] leading-[1.4] text-ink-4">
                {PLANNER_STATUS_HELP[selectedStatus]}
              </p>
            ) : null}
          </div>
        ))}

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="primaryOutline"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
