'use client';

import {MainButton} from '@eventorch/ui/lib/button';
import {Icon} from '@eventorch/ui/lib/icons/icon';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@eventorch/ui/components/select';
import {FormProvider, useForm} from 'react-hook-form';
import {useState} from 'react';
import type {
  OpenItem,
  ResolvableOpenItem,
  ResolutionEngineProps,
} from './resolution-engine-types';
import {isResolvedItem} from './resolution-engine-types';
import {ResolutionField} from './resolution-field-registry';
import {
  answerValue,
  buildMissingFieldResolutionSchema,
  coerceResolutionValue,
  parseResolutionSchema,
  type ResolutionFieldSchema,
  validateResolutionValue,
} from './resolution-schema';

const SEVERITY_DOT: Record<OpenItem['severity'], string> = {
  LOW: 'bg-ink-5',
  MEDIUM: 'bg-warn',
  HIGH: 'bg-warn',
  CRITICAL: 'bg-risk',
};

const SEVERITY_HOVER: Record<OpenItem['severity'], string> = {
  LOW: 'hover:border-ink-5/30 hover:bg-paper-2',
  MEDIUM: 'hover:border-warn/40 hover:bg-warn-tint/20',
  HIGH: 'hover:border-warn/40 hover:bg-warn-tint/20',
  CRITICAL: 'hover:border-risk/30 hover:bg-risk-tint/20',
};

const SEVERITY_ACTIVE: Record<OpenItem['severity'], string> = {
  LOW: 'border-ink-5/30 bg-paper-2',
  MEDIUM: 'border-warn/40 bg-warn-tint/20',
  HIGH: 'border-warn/40 bg-warn-tint/20',
  CRITICAL: 'border-risk/30 bg-risk-tint/20',
};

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

interface ClientContact {
  readonly name: string;
  readonly email: string;
  readonly role: string;
}

function parseClientContacts(json?: string | null): ClientContact[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json) as ClientContact[];
    return parsed.filter((c) => c.name && c.email);
  } catch {
    return [];
  }
}

export function ResolutionItemCard({
                                     item,
                                     saving,
                                     clientContactsJson,
                                     onResolveField,
                                     onResolveIssue,
                                     onAddService,
                                     onEscalateIssue,
                                     onResolved,
                                   }: {
  readonly item: OpenItem;
  readonly saving: boolean;
  readonly clientContactsJson?: string | null;
  readonly onResolveField: ResolutionEngineProps['onResolveField'];
  readonly onResolveIssue: ResolutionEngineProps['onResolveIssue'];
  readonly onAddService: ResolutionEngineProps['onAddService'];
  readonly onEscalateIssue?: ResolutionEngineProps['onEscalateIssue'];
  readonly onResolved: (
    item: ResolvableOpenItem,
    answer: Readonly<Record<string, unknown>>,
    resolvedAt: string,
  ) => void;
}) {
  const resolved = isResolvedItem(item);
  const [mode, setMode] = useState<'idle' | 'resolve' | 'escalate'>('idle');
  const [localEscalated, setLocalEscalated] = useState(false);
  const isEscalated = item.status === 'ESCALATED' || localEscalated;
  const [selectedContactEmail, setSelectedContactEmail] = useState('');
  const [escSaving, setEscSaving] = useState(false);
  const [escError, setEscError] = useState<string | null>(null);
  const contacts = parseClientContacts(clientContactsJson);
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
      methods.setError(field.key, {type: 'validate', message: error});
      return;
    }
    const value = coerceResolutionValue(rawValue, field.valueType);
    const answer = {[field.key]: value};
    if (item.kind === 'missing-field') {
      await onResolveField({
        fieldPath: item.fieldPath!,
        resolvedValue: typeof value === 'string' ? value : JSON.stringify(value),
      });
    } else {
      await onResolveIssue({issueId: item.id, answer});
    }
    const resolvedAt = new Date().toISOString();
    onResolved(item, answer, resolvedAt);
    setMode('idle');
  });

  async function handleEscalate(e: React.FormEvent) {
    e.preventDefault();
    const contact = contacts.find((c) => c.email === selectedContactEmail);
    if (!contact) {
      setEscError('Select a client contact.');
      return;
    }
    setEscError(null);
    setEscSaving(true);
    try {
      await onEscalateIssue?.({
        issueId: item.id,
        kind: item.kind as 'issue' | 'missing-field',
        clientEmail: contact.email,
        clientName: contact.name,
        answerSchemaJson: item.kind === 'issue' ? item.answerSchemaJson : null,
      });
      setLocalEscalated(true);
      setMode('idle');
      setSelectedContactEmail('');
    } catch {
      setEscError('Failed to send escalation. Please try again.');
    } finally {
      setEscSaving(false);
    }
  }

  if (resolved) {
    return (
      <li className="flex items-start gap-2.5 bg-eo-card border border-rule rounded-md p-2.5">
        <span className="flex-shrink-0 w-[6px] h-[6px] mt-[5px] rounded-full bg-ok"/>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium text-ink-4 leading-snug line-through decoration-ink-5">
            {item.label}
          </div>
          {item.resolvedAt ? (
            <span className="text-[9.5px] text-ink-5 mt-0.5 block font-mono">resolved</span>
          ) : null}
        </div>
        <Icon name="Check" size={11} className="flex-shrink-0 text-ok mt-[3px]"/>
      </li>
    );
  }

  if (isEscalated && mode === 'idle') {
    return (
      <li className="bg-eo-card border border-amber-500/20 rounded-md p-2.5">
        <div className="flex items-start gap-2.5">
          <span className="flex-shrink-0 w-[6px] h-[6px] mt-[5px] rounded-full bg-amber-400"/>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium text-ink leading-snug">{item.label}</div>
            <span className="text-[9.5px] text-amber-600 mt-0.5 block">Awaiting client response</span>
          </div>
          {onEscalateIssue ? (
            <button
              type="button"
              onClick={() => setMode('escalate')}
              className="flex-shrink-0 text-[9.5px] font-semibold text-ink-4 hover:text-accent transition-colors mt-0.5"
            >
              Resend
            </button>
          ) : null}
        </div>
      </li>
    );
  }

  if (item.kind === 'empty-workstream') {
    return (
      <li
        className={`group flex items-start gap-2.5 bg-eo-card border border-rule rounded-md p-2.5 transition-colors ${SEVERITY_HOVER[item.severity]}`}>
        <span className={`flex-shrink-0 w-[6px] h-[6px] mt-[5px] rounded-full ${SEVERITY_DOT[item.severity]}`}/>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium text-ink leading-snug">{item.label}</div>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => onAddService({workstreamId: item.workstreamId!})}
          className="flex-shrink-0 flex items-center gap-1 text-[9.5px] font-semibold text-accent hover:text-accent-ink transition-colors mt-0.5"
        >
          <Icon name="Plus" size={10}/>
          Add
        </button>
      </li>
    );
  }

  if (!field) return null;

  if (mode === 'escalate') {
    return (
      <li className="bg-eo-card border border-amber-500/20 rounded-md p-2.5 flex flex-col gap-2.5">
        <div className="flex items-start gap-2.5">
          <span className={`shrink-0 w-1.5 h-1.5 mt-1.25 rounded-full ${SEVERITY_DOT[item.severity]}`}/>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium text-ink leading-snug">{item.label}</div>
            {item.reason ? (
              <p className="text-[10px] text-ink-4 leading-snug mt-0.5 m-0">{item.reason}</p>
            ) : null}
          </div>
        </div>
        <form onSubmit={handleEscalate} className="flex flex-col gap-2 pl-4.5">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-amber-600">
            Escalate to client
          </div>
          {contacts.length > 0 ? (
            <Select
              value={selectedContactEmail}
              onValueChange={setSelectedContactEmail}
              disabled={escSaving}
            >
              <SelectTrigger className="h-7 w-full text-[11px] bg-paper border-rule shadow-none">
                <SelectValue placeholder="Select client contact"/>
              </SelectTrigger>
              <SelectContent>
                {contacts.map((c) => (
                  <SelectItem key={c.email} value={c.email} className="text-[11px]">
                    {c.name} · {c.role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <p className="text-[10px] text-danger m-0">
              No client contacts saved. Add contacts in the event details first.
            </p>
          )}
          {escError ? (
            <p className="text-[9.5px] text-danger m-0">{escError}</p>
          ) : null}
          <div className="flex gap-1.5">
            <MainButton
              type="submit"
              variant="primary"
              size="sm"
              className="h-6 px-2.5 text-xs"
              ariaLabel={`escalate-${item.id}`}
              isDisabled={escSaving || !selectedContactEmail || contacts.length === 0}
            >
              {escSaving ? 'Sending…' : 'Send'}
            </MainButton>
            <MainButton
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              isDisabled={escSaving}
              onClick={() => {
                setMode('idle');
                setEscError(null);
              }}
            >
              Cancel
            </MainButton>
          </div>
        </form>
      </li>
    );
  }

  if (mode === 'resolve') {
    return (
      <li className={`bg-eo-card border rounded-md p-2.5 flex flex-col gap-2.5 ${SEVERITY_ACTIVE[item.severity]}`}>
        <div className="flex items-start gap-2.5">
          <span className={`flex-shrink-0 w-[6px] h-[6px] mt-[5px] rounded-full ${SEVERITY_DOT[item.severity]}`}/>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium text-ink leading-snug">{item.label}</div>
            {item.reason ? (
              <p className="text-[10px] text-ink-4 leading-snug mt-0.5 m-0">{item.reason}</p>
            ) : null}
          </div>
        </div>
        <FormProvider {...methods}>
          <form onSubmit={resolve} className="flex flex-col gap-2 pl-4.5">
            <ResolutionField field={field} disabled={saving}/>
            <div className="flex gap-1.5 flex-wrap">
              <MainButton
                type="submit"
                variant="primary"
                size="sm"
                className="h-6 px-2.5 text-xs"
                ariaLabel={`resolve-${item.id}`}
                isDisabled={saving}
              >
                Confirm
              </MainButton>
              <MainButton
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs"
                isDisabled={saving}
                onClick={() => setMode('idle')}
              >
                Cancel
              </MainButton>
              {onEscalateIssue ? (
                <MainButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs text-amber-600"
                  isDisabled={saving}
                  onClick={() => setMode('escalate')}
                >
                  Escalate to client
                </MainButton>
              ) : null}
            </div>
          </form>
        </FormProvider>
      </li>
    );
  }

  return (
    <li
      className={`group flex items-start gap-2.5 bg-eo-card border border-rule rounded-md p-2.5 transition-colors cursor-pointer ${SEVERITY_HOVER[item.severity]}`}
      onClick={() => setMode('resolve')}
    >
      <span className={`flex-shrink-0 w-[6px] h-[6px] mt-[5px] rounded-full ${SEVERITY_DOT[item.severity]}`}/>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-medium text-ink leading-snug">{item.label}</div>
        {item.reason ? (
          <p className="text-[10px] text-ink-4 leading-snug mt-0.5 m-0 line-clamp-2">{item.reason}</p>
        ) : null}
      </div>
      <svg
        className="flex-shrink-0 w-3 h-3 mt-[3px] text-ink-5 group-hover:text-accent transition-colors"
        viewBox="0 0 12 12"
        fill="none"
      >
        <path
          d="M2.5 6h7M6.5 3l3 3-3 3"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </li>
  );
}
