'use client';

import { Button } from '@eventorch/ui/components/button';
import { FormField, type FieldType } from '@eventorch/ui/lib/inputs';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm } from 'react-hook-form';
import { z } from 'zod';

export interface OpenItem {
  readonly kind: 'missing-field' | 'issue' | 'empty-workstream';
  readonly id: string;
  readonly label: string;
  readonly severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  /** present for missing-field items */
  readonly fieldPath?: string;
  /** present for empty-workstream items — the workstream a new service would be added to */
  readonly workstreamId?: string;
}

export interface OpenItemFormField {
  readonly name: string;
  readonly label: string;
  readonly type: FieldType;
  readonly placeholder: string;
}

interface OpenItemsPanelProps {
  readonly items: readonly OpenItem[];
  readonly saving: boolean;
  readonly onResolveField: (input: { fieldPath: string; resolvedValue: string }) => void;
  readonly onResolveIssue: (input: { issueId: string; answer: Record<string, unknown> }) => void;
  readonly onDismissIssue: (input: { issueId: string }) => void;
  readonly onAddService: (input: { workstreamId: string }) => void;
}

const SEVERITY_TONE: Record<OpenItem['severity'], string> = {
  LOW: 'bg-paper-2 text-ink-4',
  MEDIUM: 'bg-warn-tint text-warn',
  HIGH: 'bg-warn-tint text-warn',
  CRITICAL: 'bg-danger-50 text-danger',
};

const openItemValueSchema = z.record(z.string(), z.string());

const fieldNameFor = (id: string): string =>
  `response_${id.replace(/[^a-zA-Z0-9_]/g, '_')}`;

export function buildOpenItemFormSchema(item: OpenItem): readonly OpenItemFormField[] {
  return [
    {
      name: fieldNameFor(item.id),
      label: `Answer for ${item.label}`,
      type: 'text',
      placeholder: 'Enter resolution details',
    },
  ];
}

function OpenItemResolutionForm({
  item,
  saving,
  onResolveField,
  onResolveIssue,
  onDismissIssue,
}: {
  readonly item: OpenItem;
  readonly saving: boolean;
  readonly onResolveField: OpenItemsPanelProps['onResolveField'];
  readonly onResolveIssue: OpenItemsPanelProps['onResolveIssue'];
  readonly onDismissIssue: OpenItemsPanelProps['onDismissIssue'];
}) {
  const formSchema = buildOpenItemFormSchema(item);
  const [responseField] = formSchema;
  const methods = useForm<Record<string, string>>({
    resolver: zodResolver(openItemValueSchema),
    defaultValues: { [responseField.name]: '' },
  });

  const handleSubmit = methods.handleSubmit((values) => {
    const response = values[responseField.name] ?? '';
    if (item.kind === 'missing-field') {
      onResolveField({ fieldPath: item.fieldPath!, resolvedValue: response });
    } else {
      onResolveIssue({ issueId: item.id, answer: { response } });
    }
  });

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit} className="flex items-end gap-2">
        {formSchema.map((field) => (
          <FormField
            key={field.name}
            name={field.name}
            label={field.label}
            type={field.type}
            placeholder={field.placeholder}
            disabled={saving}
            className="flex-1"
            hideRequiredIndicator
          />
        ))}
        <Button
          type="submit"
          variant="primary"
          size="sm"
          aria-label={`resolve-${item.id}`}
          disabled={saving}
        >
          Resolve
        </Button>
        {item.kind === 'issue' ? (
          <Button
            type="button"
            variant="primaryOutline"
            size="sm"
            aria-label={`dismiss-${item.id}`}
            disabled={saving}
            onClick={() => onDismissIssue({ issueId: item.id })}
          >
            Dismiss
          </Button>
        ) : null}
      </form>
    </FormProvider>
  );
}

export function OpenItemsPanel({
  items,
  saving,
  onResolveField,
  onResolveIssue,
  onDismissIssue,
  onAddService,
}: OpenItemsPanelProps) {
  if (items.length === 0) {
    return (
      <div className="bg-eo-card border border-rule rounded-lg px-5 py-6 text-center">
        <p className="text-ink-4 text-[13px] m-0">
          No open items — nothing blocking the plan.
        </p>
      </div>
    );
  }

  return (
    <ul className="bg-eo-card border border-rule rounded-lg overflow-hidden m-0 p-0 list-none">
      {items.map((item) => (
        <li
          className="flex flex-col gap-2.5 px-5 py-4 border-b border-rule last:border-b-0"
          key={item.id}
        >
          <div className="flex items-start gap-2.5">
            <span
              className={`inline-flex items-center flex-shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-[0.1em] ${SEVERITY_TONE[item.severity]}`}
            >
              {item.severity}
            </span>
            <span className="text-[13.5px] leading-[1.5] text-ink">{item.label}</span>
          </div>
          {item.kind === 'empty-workstream' ? (
            <div className="flex justify-start">
              <Button
                type="button"
                variant="primary"
                size="sm"
                aria-label={`add-service-${item.id}`}
                disabled={saving}
                onClick={() => onAddService({ workstreamId: item.workstreamId! })}
              >
                Add service
              </Button>
            </div>
          ) : (
            <OpenItemResolutionForm
              item={item}
              saving={saving}
              onResolveField={onResolveField}
              onResolveIssue={onResolveIssue}
              onDismissIssue={onDismissIssue}
            />
          )}
        </li>
      ))}
    </ul>
  );
}
