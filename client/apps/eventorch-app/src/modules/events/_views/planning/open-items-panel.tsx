'use client';

import { Button } from '@eventorch/ui/components/button';
import { FormField, type FieldType } from '@eventorch/ui/lib/inputs';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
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

function smartFieldType(fieldPath?: string): FieldType {
  if (!fieldPath) return 'text';
  const p = fieldPath.toLowerCase();
  if (p.includes('date') || p.includes('start') || p.includes('end')) return 'date';
  if (
    p.includes('count') ||
    p.includes('attendance') ||
    p.includes('attendee') ||
    p.includes('number')
  )
    return 'number';
  if (p.includes('budget') || p.includes('cost') || p.includes('amount')) return 'number';
  return 'text';
}

function smartPlaceholder(fieldPath?: string): string {
  if (!fieldPath) return 'Enter resolution details';
  const p = fieldPath.toLowerCase();
  if (p.includes('venue')) return 'Enter venue name or location';
  if (p.includes('date') || p.includes('start') || p.includes('end')) return 'Select date';
  if (p.includes('count') || p.includes('attendance') || p.includes('attendee'))
    return 'Enter expected number';
  if (p.includes('budget') || p.includes('cost') || p.includes('amount'))
    return 'Enter amount (numeric)';
  return 'Enter resolution details';
}

const openItemValueSchema = z.record(z.string(), z.string());
const fieldNameFor = (id: string): string =>
  `response_${id.replace(/[^a-zA-Z0-9_]/g, '_')}`;

export function buildOpenItemFormSchema(item: OpenItem): readonly OpenItemFormField[] {
  return [
    {
      name: fieldNameFor(item.id),
      label: `Answer for ${item.label}`,
      type: smartFieldType(item.fieldPath),
      placeholder: smartPlaceholder(item.fieldPath),
    },
  ];
}

function ResolveForm({
  item,
  saving,
  onResolveField,
  onResolveIssue,
  onCancel,
}: {
  readonly item: OpenItem;
  readonly saving: boolean;
  readonly onResolveField: OpenItemsPanelProps['onResolveField'];
  readonly onResolveIssue: OpenItemsPanelProps['onResolveIssue'];
  readonly onCancel: () => void;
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
      <form onSubmit={handleSubmit} className="flex flex-col gap-3 mt-1">
        {formSchema.map((field) => (
          <FormField
            key={field.name}
            name={field.name}
            label={field.label}
            type={field.type}
            placeholder={field.placeholder}
            disabled={saving}
            hideRequiredIndicator
          />
        ))}
        <div className="flex items-center gap-2">
          <Button
            type="submit"
            variant="primary"
            size="sm"
            aria-label={`resolve-${item.id}`}
            disabled={saving}
          >
            Confirm resolution
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={saving}
            onClick={onCancel}
          >
            Cancel
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}

function OpenItemRow({
  item,
  saving,
  onResolveField,
  onResolveIssue,
  onDismissIssue,
  onAddService,
}: {
  readonly item: OpenItem;
  readonly saving: boolean;
  readonly onResolveField: OpenItemsPanelProps['onResolveField'];
  readonly onResolveIssue: OpenItemsPanelProps['onResolveIssue'];
  readonly onDismissIssue: OpenItemsPanelProps['onDismissIssue'];
  readonly onAddService: OpenItemsPanelProps['onAddService'];
}) {
  const [mode, setMode] = useState<'idle' | 'resolve' | 'escalate'>('idle');

  if (item.kind === 'empty-workstream') {
    return (
      <li className="flex flex-col gap-2.5 px-5 py-4 border-b border-rule last:border-b-0">
        <div className="flex items-start gap-2.5">
          <span
            className={`inline-flex items-center flex-shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-[0.1em] ${SEVERITY_TONE[item.severity]}`}
          >
            {item.severity}
          </span>
          <span className="text-[13.5px] leading-[1.5] text-ink">{item.label}</span>
        </div>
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
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-2.5 px-5 py-4 border-b border-rule last:border-b-0">
      <div className="flex items-start gap-2.5">
        <span
          className={`inline-flex items-center flex-shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-[0.1em] ${SEVERITY_TONE[item.severity]}`}
        >
          {item.severity}
        </span>
        <span className="text-[13.5px] leading-[1.5] text-ink">{item.label}</span>
      </div>

      {mode === 'idle' ? (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={saving}
            onClick={() => setMode('resolve')}
          >
            Resolve
          </Button>
          <Button
            type="button"
            variant="primaryOutline"
            size="sm"
            disabled={saving}
            onClick={() => setMode('escalate')}
          >
            Escalate to client
          </Button>
        </div>
      ) : mode === 'resolve' ? (
        <ResolveForm
          item={item}
          saving={saving}
          onResolveField={onResolveField}
          onResolveIssue={onResolveIssue}
          onCancel={() => setMode('idle')}
        />
      ) : (
        <div className="flex flex-col gap-3 mt-1 p-3.5 rounded-lg bg-warn-tint border border-warn/20">
          <p className="text-[12.5px] text-ink-3 m-0">
            This item will be flagged and escalated to the client for input. It will be removed from
            your open items.
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={saving}
              onClick={() => onDismissIssue({ issueId: item.id })}
            >
              Confirm escalation
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={saving}
              onClick={() => setMode('idle')}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </li>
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
        <OpenItemRow
          key={item.id}
          item={item}
          saving={saving}
          onResolveField={onResolveField}
          onResolveIssue={onResolveIssue}
          onDismissIssue={onDismissIssue}
          onAddService={onAddService}
        />
      ))}
    </ul>
  );
}
