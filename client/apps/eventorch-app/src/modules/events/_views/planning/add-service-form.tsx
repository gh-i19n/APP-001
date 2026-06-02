'use client';

import { Button } from '@eventorch/ui/components/button';
import { FormField } from '@eventorch/ui/lib/inputs';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm } from 'react-hook-form';
import { z } from 'zod';

import type { Priority, WorkstreamOption } from './service-edit-form';

const PRIORITY_OPTIONS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;

const addServiceSchema = z.object({
  serviceName: z.string().min(1, 'Service name is required.'),
  workstreamId: z.string(),
  priority: z.enum(PRIORITY_OPTIONS),
});

export type AddServiceFormValues = z.infer<typeof addServiceSchema>;

export interface AddServiceSubmit {
  readonly serviceName: string;
  readonly workstreamId: string | null;
  readonly priority: Priority;
}

interface AddServiceFormProps {
  readonly workstreams: readonly WorkstreamOption[];
  readonly defaultWorkstreamId: string | null;
  readonly saving: boolean;
  readonly onSubmit: (values: AddServiceSubmit) => void;
  readonly onCancel: () => void;
}

const humanize = (value: string): string =>
  value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();

/**
 * Minimal create form for a planner adding a service to a workstream: name, workstream
 * (preselected to the gap's lane), and priority. Everything else defaults server-side and is
 * refined later through the edit form.
 */
export function AddServiceForm({
  workstreams,
  defaultWorkstreamId,
  saving,
  onSubmit,
  onCancel,
}: AddServiceFormProps) {
  const methods = useForm<AddServiceFormValues>({
    resolver: zodResolver(addServiceSchema),
    defaultValues: {
      serviceName: '',
      workstreamId: defaultWorkstreamId ?? workstreams[0]?.id ?? '',
      priority: 'MEDIUM',
    },
  });

  const handleSubmit = methods.handleSubmit((values) =>
    onSubmit({
      serviceName: values.serviceName.trim(),
      workstreamId: values.workstreamId || null,
      priority: values.priority,
    }),
  );

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <FormField
          name="serviceName"
          label="Service name"
          type="text"
          placeholder="Name this service"
          disabled={saving}
        />
        <FormField
          name="workstreamId"
          label="Workstream"
          type="select"
          options={workstreams.map((workstream) => ({
            value: workstream.id,
            label: workstream.label,
          }))}
          disabled={saving}
        />
        <FormField
          name="priority"
          label="Priority"
          type="select"
          options={PRIORITY_OPTIONS.map((priority) => ({
            value: priority,
            label: humanize(priority),
          }))}
          disabled={saving}
        />
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="primaryOutline"
            size="sm"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={saving}>
            {saving ? 'Adding…' : 'Add service'}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
