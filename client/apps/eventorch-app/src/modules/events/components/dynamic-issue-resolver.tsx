'use client';

import { Button } from '@eventorch/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@eventorch/ui/components/dialog';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { useState } from 'react';
import type { PlanningIssue } from '../hooks/use-planning-issues';
import { useResolveIssueMutation } from '../hooks/use-planning-issues';

interface AnswerSchemaField {
  readonly key: string;
  readonly label: string;
  readonly type: string;
  readonly options?: readonly string[];
  readonly visibleWhen?: Record<string, boolean>;
}

interface AnswerSchema {
  readonly required?: readonly string[];
  readonly fields: readonly AnswerSchemaField[];
}

interface ResolveResult {
  readonly issue: PlanningIssue;
  readonly appliedPatches: readonly unknown[];
  readonly remainingOpenIssues: number;
  readonly message: string;
}

interface DynamicIssueResolverProperties {
  readonly eventId: string | undefined;
  readonly issue: PlanningIssue;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

function parseSchema(schemaJson: string | null): AnswerSchema | null {
  if (!schemaJson) return null;
  try { return JSON.parse(schemaJson) as AnswerSchema; }
  catch { return null; }
}

function parseAffectedObjects(objJson: string | null): readonly { type: string; id: string }[] {
  if (!objJson) return [];
  try { return JSON.parse(objJson) as { type: string; id: string }[]; }
  catch { return []; }
}

export function DynamicIssueResolver({
  eventId,
  issue,
  open,
  onOpenChange,
}: DynamicIssueResolverProperties) {
  const schema = parseSchema(issue.answerSchemaJson);
  const affectedObjects = parseAffectedObjects(issue.affectedObjectsJson);
  const resolveMutation = useResolveIssueMutation(eventId);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [result, setResult] = useState<ResolveResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFieldChange = (key: string, value: unknown) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async () => {
    setError(null);
    try {
      const res = await resolveMutation.mutateAsync({ issueId: issue.id, answer: form });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resolve issue');
    }
  };

  const isVisible = (field: AnswerSchemaField): boolean => {
    if (!field.visibleWhen) return true;
    return Object.entries(field.visibleWhen).every(([key, val]) => form[key] === val);
  };

  const severityColor: Record<string, string> = {
    CRITICAL: 'text-risk',
    HIGH: 'text-warn',
    MEDIUM: 'text-accent',
    LOW: 'text-ink-4',
  };

  const handleReset = () => { setForm({}); setResult(null); setError(null); };

  return (
    <Dialog open={open} onOpenChange={(next) => { onOpenChange(next); if (!next) handleReset(); }}>
      <DialogContent className="max-w-[560px]">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <span className={`text-[11px] font-semibold uppercase tracking-[0.12em] ${severityColor[issue.severity] ?? 'text-ink-4'}`}>
              {issue.severity}
            </span>
            <span className="text-ink-5 text-[11px] font-mono">{issue.source.replaceAll('_', ' ')}</span>
          </div>
          <DialogTitle className="font-serif text-[24px] font-medium text-ink">{issue.question}</DialogTitle>
          {issue.reason ? (
            <DialogDescription className="text-ink-4 text-[13px] leading-relaxed mt-1">
              {issue.reason}
            </DialogDescription>
          ) : null}
        </DialogHeader>

        {result ? (
          <div className="space-y-5 py-2">
            <div className="flex items-start gap-3 p-4 rounded-lg bg-ok-tint border border-ok/20">
              <Icon className="text-ok mt-0.5 shrink-0" name="CheckCircle2" size={20} />
              <div>
                <p className="text-ink font-medium text-[14px]">{result.message}</p>
                <p className="text-ink-4 text-[13px] mt-1">{result.remainingOpenIssues} open issues remaining</p>
              </div>
            </div>
            {result.appliedPatches.length > 0 ? (
              <div>
                <p className="text-ink-4 text-[11px] uppercase tracking-[0.12em] font-medium mb-2">Applied changes</p>
                <div className="grid gap-1.5">
                  {(result.appliedPatches as Array<Record<string, string>>).map((patch, i) => (
                    <div className="flex items-center gap-2 text-[13px] text-ink-4 bg-paper-2 rounded-md px-3 py-2" key={i}>
                      <Icon className="shrink-0" name="ChevronRight" size={12} />
                      <span className="font-mono text-[11px] text-ink-5">{patch.operation}</span>
                      <span className="text-ink-3">{patch.targetType}</span>
                      <span className="font-mono text-[11px]">{patch.targetId}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            <Button className="w-full" onClick={() => onOpenChange(false)} variant="outline">Close</Button>
          </div>
        ) : (
          <div className="space-y-5 py-2">
            {affectedObjects.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {affectedObjects.map((obj) => (
                  <span
                    className="inline-flex items-center gap-1.5 h-[24px] px-2.5 rounded-full text-[11px] font-medium bg-paper-2 border border-rule text-ink-4"
                    key={`${obj.type}-${obj.id}`}
                  >
                    <span className="w-[5px] h-[5px] rounded-full bg-accent" />
                    {obj.type} — {obj.id}
                  </span>
                ))}
              </div>
            ) : null}

            {schema ? (
              <div className="grid gap-4">
                {schema.fields.map((field) =>
                  isVisible(field) ? (
                    <div key={field.key}>
                      <label className="block text-[13px] font-medium text-ink mb-1.5">
                        {field.label}
                        {schema.required?.includes(field.key) ? <span className="text-risk ml-0.5">*</span> : null}
                      </label>
                      {renderField(field, form[field.key], (v) => handleFieldChange(field.key, v))}
                    </div>
                  ) : null,
                )}
              </div>
            ) : (
              <p className="text-ink-4 text-[13px]">This issue requires confirmation with no additional details.</p>
            )}

            {error ? (
              <div className="flex items-start gap-2 p-3 rounded-md bg-risk-tint border border-risk/20 text-risk text-[13px]">
                <span className="mt-0.5 shrink-0 font-mono font-bold text-[14px]">!</span>
                <span>{error}</span>
              </div>
            ) : null}

            <div className="flex items-center gap-3 pt-1">
              <Button
                disabled={resolveMutation.isPending}
                onClick={handleSubmit}
                size="lg"
                variant="default"
                className="flex-1"
              >
                {resolveMutation.isPending ? 'Resolving...' : 'Resolve and update plan'}
              </Button>
              <Button
                disabled={resolveMutation.isPending}
                onClick={() => onOpenChange(false)}
                variant="outline"
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function renderField(
  field: AnswerSchemaField,
  value: unknown,
  onChange: (value: unknown) => void,
) {
  switch (field.type) {
    case 'boolean':
    case 'confirmation_checkbox':
      return (
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            checked={value === true}
            className="w-4 h-4 rounded border-rule text-accent focus:ring-accent"
            onChange={(e) => onChange(e.target.checked)}
            type="checkbox"
          />
          <span className="text-[13px] text-ink-3">{field.label}</span>
        </label>
      );

    case 'select':
      return (
        <select
          className="w-full h-[38px] rounded-md border border-rule bg-eo-card text-ink text-[13px] px-3 focus:outline-none focus:ring-1 focus:ring-accent"
          onChange={(e) => onChange(e.target.value)}
          value={(value as string) ?? ''}
        >
          <option value="">Select...</option>
          {field.options?.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      );

    case 'multi_select': {
      const selected: string[] = (value as string[]) ?? [];
      return (
        <div className="grid grid-cols-2 gap-2">
          {field.options?.map((opt) => (
            <label className="flex items-center gap-2 cursor-pointer" key={opt}>
              <input
                checked={selected.includes(opt)}
                className="w-4 h-4 rounded border-rule text-accent focus:ring-accent"
                onChange={(e) => {
                  if (e.target.checked) onChange([...selected, opt]);
                  else onChange(selected.filter((s) => s !== opt));
                }}
                type="checkbox"
              />
              <span className="text-[13px] text-ink-3">{opt}</span>
            </label>
          ))}
        </div>
      );
    }

    case 'number':
    case 'currency':
      return (
        <input
          className="w-full h-[38px] rounded-md border border-rule bg-eo-card text-ink text-[13px] px-3 focus:outline-none focus:ring-1 focus:ring-accent"
          onChange={(e) => onChange(field.type === 'number' ? Number(e.target.value) : e.target.value)}
          placeholder="0"
          type={field.type === 'currency' ? 'text' : 'number'}
          value={(value as string | number) ?? ''}
        />
      );

    case 'text_area':
      return (
        <textarea
          className="w-full min-h-[80px] rounded-md border border-rule bg-eo-card text-ink text-[13px] px-3 py-2 resize-y focus:outline-none focus:ring-1 focus:ring-accent"
          onChange={(e) => onChange(e.target.value)}
          placeholder="Enter details..."
          value={(value as string) ?? ''}
        />
      );

    case 'date':
      return (
        <input
          className="w-full h-[38px] rounded-md border border-rule bg-eo-card text-ink text-[13px] px-3 focus:outline-none focus:ring-1 focus:ring-accent"
          onChange={(e) => onChange(e.target.value)}
          type="date"
          value={(value as string) ?? ''}
        />
      );

    default:
      return (
        <input
          className="w-full h-[38px] rounded-md border border-rule bg-eo-card text-ink text-[13px] px-3 focus:outline-none focus:ring-1 focus:ring-accent"
          onChange={(e) => onChange(e.target.value)}
          placeholder={`Enter ${field.label.toLowerCase()}...`}
          type="text"
          value={(value as string) ?? ''}
        />
      );
  }
}
