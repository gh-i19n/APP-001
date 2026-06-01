'use client';

import { Button } from '@eventorch/ui/components/button';
import { Input } from '@eventorch/ui/components/input';
import { useState } from 'react';

export interface OpenItem {
  readonly kind: 'missing-field' | 'issue';
  readonly id: string;
  readonly label: string;
  readonly severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  readonly fieldPath?: string;
}

interface OpenItemsPanelProps {
  readonly items: readonly OpenItem[];
  readonly saving: boolean;
  readonly onResolveField: (input: { fieldPath: string; resolvedValue: string }) => void;
  readonly onResolveIssue: (input: { issueId: string; answer: Record<string, unknown> }) => void;
  readonly onDismissIssue: (input: { issueId: string }) => void;
}

const SEVERITY_TONE: Record<OpenItem['severity'], string> = {
  LOW: 'bg-paper-2 text-ink-4',
  MEDIUM: 'bg-warn-tint text-warn',
  HIGH: 'bg-warn-tint text-warn',
  CRITICAL: 'bg-danger-50 text-danger',
};

export function OpenItemsPanel({
  items,
  saving,
  onResolveField,
  onResolveIssue,
  onDismissIssue,
}: OpenItemsPanelProps) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const setDraft = (id: string, value: string) =>
    setDrafts((previous) => ({ ...previous, [id]: value }));

  const handleResolve = (item: OpenItem) => {
    const draft = drafts[item.id] ?? '';
    if (item.kind === 'missing-field') {
      onResolveField({ fieldPath: item.fieldPath!, resolvedValue: draft });
    } else {
      onResolveIssue({ issueId: item.id, answer: { response: draft } });
    }
  };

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
          <div className="flex items-center gap-2">
            <Input
              aria-label={`answer-${item.id}`}
              value={drafts[item.id] ?? ''}
              disabled={saving}
              onChange={(event) => setDraft(item.id, event.target.value)}
            />
            <Button
              type="button"
              variant="primary"
              size="sm"
              aria-label={`resolve-${item.id}`}
              disabled={saving}
              onClick={() => handleResolve(item)}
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
          </div>
        </li>
      ))}
    </ul>
  );
}
