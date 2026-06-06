'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { FormProvider, useForm } from 'react-hook-form';
import { useState } from 'react';
import type {
  OpenItem,
  ResolvableOpenItem,
  ResolutionEngineProps,
} from './resolution-engine-types';
import { isResolvedItem } from './resolution-engine-types';
import { ResolutionField } from './resolution-field-registry';
import {
  answerValue,
  buildMissingFieldResolutionSchema,
  coerceResolutionValue,
  parseResolutionSchema,
  type ResolutionFieldSchema,
  validateResolutionValue,
} from './resolution-schema';

const SEVERITY_VARIANT = {
  LOW: 'secondary',
  MEDIUM: 'warning',
  HIGH: 'warning',
  CRITICAL: 'danger',
} as const;

export function resolutionFieldFor(item: ResolvableOpenItem): ResolutionFieldSchema {
  if (item.kind === 'missing-field') {
    return buildMissingFieldResolutionSchema(item.fieldPath!, item.label).field;
  }

  return parseResolutionSchema(item.answerSchemaJson)?.field ?? {
    key: 'value',
    label: item.label,
    valueType: 'STRING',
    control: 'INVALID_SCHEMA',
    required: true,
    placeholder: null,
    options: [],
    constraints: {},
  };
}

export function ResolutionItemCard({
  item,
  saving,
  onResolveField,
  onResolveIssue,
  onAddService,
  onResolved,
}: {
  readonly item: OpenItem;
  readonly saving: boolean;
  readonly onResolveField: ResolutionEngineProps['onResolveField'];
  readonly onResolveIssue: ResolutionEngineProps['onResolveIssue'];
  readonly onAddService: ResolutionEngineProps['onAddService'];
  readonly onResolved: (
    item: ResolvableOpenItem,
    answer: Readonly<Record<string, unknown>>,
    resolvedAt: string,
  ) => void;
}) {
  const resolved = isResolvedItem(item);
  const [mode, setMode] = useState<'idle' | 'resolve'>('idle');
  const field = item.kind === 'empty-workstream' ? null : resolutionFieldFor(item);
  const methods = useForm<Record<string, unknown>>({
    defaultValues: {
      [field?.key ?? 'value']: resolved && field
        ? answerValue(item.answerJson, field.key)
        : '',
    },
  });

  const resolve = methods.handleSubmit(async (values) => {
    if (!field || item.kind === 'empty-workstream') return;
    const rawValue = values[field.key];
    const error = validateResolutionValue(rawValue, field);
    if (error) {
      methods.setError(field.key, { type: 'validate', message: error });
      return;
    }
    const value = coerceResolutionValue(rawValue, field.valueType);
    const answer = { [field.key]: value };
    if (item.kind === 'missing-field') {
      await onResolveField({
        fieldPath: item.fieldPath!,
        resolvedValue: typeof value === 'string' ? value : JSON.stringify(value),
      });
    } else {
      await onResolveIssue({ issueId: item.id, answer });
    }
    const resolvedAt = new Date().toISOString();
    onResolved(item, answer, resolvedAt);
    setMode('idle');
  });

  if (item.kind === 'empty-workstream') {
    return (
      <li className="rounded-lg border border-rule bg-eo-card p-4">
        <CardHeader item={item} />
        <Button
          type="button"
          variant="primary"
          size="sm"
          className="mt-3"
          disabled={saving}
          onClick={() => onAddService({ workstreamId: item.workstreamId! })}
        >
          Add service
        </Button>
      </li>
    );
  }

  if (!field) return null;

  return (
    <li className="rounded-lg border border-rule bg-eo-card p-4">
      <CardHeader item={item} />
      {resolved ? (
        <FormProvider {...methods}>
          <div className="mt-4">
            <ResolutionField field={field} disabled />
          </div>
        </FormProvider>
      ) : mode === 'resolve' ? (
        <FormProvider {...methods}>
          <form onSubmit={resolve} className="mt-4 flex flex-col gap-3">
            <ResolutionField field={field} disabled={saving} />
            <div className="flex gap-2">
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
                onClick={() => setMode('idle')}
              >
                Cancel
              </Button>
            </div>
          </form>
        </FormProvider>
      ) : (
        <div className="mt-4 flex gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={saving}
            onClick={() => setMode('resolve')}
          >
            Resolve
          </Button>
        </div>
      )}
    </li>
  );
}

function CardHeader({ item }: { readonly item: OpenItem }) {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge
          variant={SEVERITY_VARIANT[item.severity]}
          className="px-2 py-0.5 text-[10px] uppercase tracking-wide"
        >
          {item.severity}
        </Badge>
        {item.source ? (
          <Badge variant="outline" className="px-2 py-0.5 text-[10px] uppercase tracking-wide">
            {item.source}
          </Badge>
        ) : null}
        <Badge
          variant={isResolvedItem(item) ? 'success' : 'primary'}
          className="px-2 py-0.5 text-[10px] uppercase tracking-wide"
        >
          {isResolvedItem(item) ? 'RESOLVED' : 'OPEN'}
        </Badge>
        <span className="text-xs text-ink-4">
          Weight {item.readinessWeight ?? 1}
        </span>
      </div>
      <h4 className="mt-2 mb-0 text-sm font-semibold leading-relaxed text-ink">
        {item.label}
      </h4>
      {item.reason ? (
        <p className="mt-1 mb-0 text-sm leading-relaxed text-ink-4">{item.reason}</p>
      ) : null}
      {item.resolvedAt ? (
        <p className="mt-2 mb-0 text-xs text-ink-4">
          Resolved <time dateTime={item.resolvedAt}>{item.resolvedAt}</time>
        </p>
      ) : null}
    </div>
  );
}
