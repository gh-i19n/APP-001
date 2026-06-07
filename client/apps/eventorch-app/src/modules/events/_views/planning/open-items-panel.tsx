'use client';

import { useMemo, useState } from 'react';
import {
  ResolutionAnswerLog,
  type ResolutionLogEntry,
} from './resolution-answer-log';
import {
  isResolvedItem,
  type OpenItem,
  type ResolutionEngineProps,
  type ResolutionQueueStatus,
} from './resolution-engine-types';
import {
  ResolutionItemCard,
} from './resolution-item-card';

export type { OpenItem } from './resolution-engine-types';

export function ResolutionEngine({
  items,
  saving,
  clientContactsJson,
  onResolveField,
  onResolveIssue,
  onAddService,
  onEscalateIssue,
}: ResolutionEngineProps) {
  const [filter, setFilter] = useState<ResolutionQueueStatus>('ALL');
  const [resolvedOverrides, setResolvedOverrides] = useState<
    Readonly<Record<string, { answerJson: string; resolvedAt: string }>>
  >({});
  const [answerLog, setAnswerLog] = useState<readonly ResolutionLogEntry[]>([]);

  const queue = useMemo(
    () =>
      items.map((item) => {
        const override = resolvedOverrides[item.id];
        return override
          ? {
              ...item,
              status: 'RESOLVED',
              answerJson: override.answerJson,
              resolvedAt: override.resolvedAt,
            }
          : item;
      }),
    [items, resolvedOverrides],
  );
  const visibleItems = queue.filter((item) => {
    if (filter === 'ALL') return true;
    return filter === 'RESOLVED' ? isResolvedItem(item) : !isResolvedItem(item);
  });
  const totalWeight = queue.reduce((sum, item) => sum + (item.readinessWeight ?? 1), 0);
  const resolvedWeight = queue.reduce(
    (sum, item) => sum + (isResolvedItem(item) ? item.readinessWeight ?? 1 : 0),
    0,
  );
  const readiness = totalWeight === 0 ? 100 : Math.round((resolvedWeight / totalWeight) * 100);

  const markResolved = (
    item: OpenItem,
    answer: Readonly<Record<string, unknown>>,
    resolvedAt: string,
  ) => {
    setResolvedOverrides((current) => ({
      ...current,
      [item.id]: { answerJson: JSON.stringify(answer), resolvedAt },
    }));
    if (Object.keys(answer).length > 0) {
      setAnswerLog((current) => [...current, { id: item.id, answerJson: answer, resolvedAt }]);
    }
  };

  return (
    <section className="flex flex-col gap-3" aria-label="Resolution queue">
      {/* Readiness summary — dial style matching the right rail */}
      <div className="grid grid-cols-[auto_1fr] gap-3 p-3 bg-eo-card border border-rule rounded-lg">
        <div
          className="relative grid place-items-center w-10 h-10 rounded-full flex-shrink-0 self-start"
          style={{ background: `conic-gradient(var(--ok) ${readiness}%, var(--rule) 0)` }}
        >
          <span className="absolute inset-[3px] bg-eo-card rounded-full" />
          <span className="relative z-[1] font-serif text-[10.5px] font-medium text-ink">{readiness}</span>
        </div>
        <div>
          <div className="text-[11.5px] font-semibold text-ink">
            {readiness === 100 ? 'All items resolved' : 'Resolution readiness'}
          </div>
          <div className="text-ink-4 text-[10px] mt-0.5">
            {resolvedWeight} of {totalWeight} weighted points
          </div>
          <div className="flex gap-1 mt-2.5">
            {(['ALL', 'OPEN', 'RESOLVED'] as const).map((status) => (
              <button
                key={status}
                type="button"
                aria-pressed={filter === status}
                onClick={() => setFilter(status)}
                className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold uppercase tracking-[0.08em] transition-colors ${
                  filter === status
                    ? 'bg-accent text-paper'
                    : 'text-ink-4 hover:text-ink'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="px-2.5 py-4 text-center">
          <p className="m-0 text-[10px] text-ink-5">
            No {filter === 'ALL' ? '' : `${filter.toLowerCase()} `}items.
          </p>
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {visibleItems.map((item) => (
            <ResolutionItemCard
              key={item.id}
              item={item}
              saving={saving}
              clientContactsJson={clientContactsJson}
              onResolveField={onResolveField}
              onResolveIssue={onResolveIssue}
              onAddService={onAddService}
              onEscalateIssue={onEscalateIssue}
              onResolved={markResolved}
            />
          ))}
        </ul>
      )}

      <ResolutionAnswerLog entries={answerLog} />
    </section>
  );
}
