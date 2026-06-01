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

const STATUS_OPTIONS = [
  'IDENTIFIED',
  'REQUIRED',
  'OPTIONAL',
  'NOT_APPLICABLE',
  'SCOPED',
  'VALIDATED',
  'READY_FOR_COORDINATION',
  'CONFIRMED',
  'MISSING',
  'NEEDS_REVIEW',
] as const satisfies readonly ServiceRequirementStatus[];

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
  status: z.enum(STATUS_OPTIONS),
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

export function toServiceEditFormValues(
  values: ServiceEditValues,
): ServiceEditFormValues {
  return {
    ...values,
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
      label: 'Status',
      type: 'select',
      options: toOptions(STATUS_OPTIONS),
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
          <FormField
            key={field.name}
            name={field.name}
            label={field.label}
            type={field.type}
            options={field.options ? [...field.options] : undefined}
            disabled={saving}
          />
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
