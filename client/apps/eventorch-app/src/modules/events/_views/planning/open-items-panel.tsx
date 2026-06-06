'use client';

import { Button } from '@eventorch/ui/components/button';
import { Progress } from '@eventorch/ui/components/progress';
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
  onResolveField,
  onResolveIssue,
  onAddService,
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
    <section className="flex flex-col gap-4" aria-label="Resolution queue">
      <div className="rounded-lg border border-rule bg-eo-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-sm font-semibold text-ink">Resolution readiness</h3>
            <p className="mt-1 mb-0 text-xs text-ink-4">
              {resolvedWeight} of {totalWeight} weighted points resolved
            </p>
          </div>
          <strong className="text-sm text-ink">{readiness}%</strong>
        </div>
        <Progress value={readiness} className="mt-3" aria-label="Resolution readiness" />
        <div className="mt-4 flex flex-wrap gap-2" aria-label="Resolution status filters">
          {(['ALL', 'OPEN', 'RESOLVED'] as const).map((status) => (
            <Button
              key={status}
              type="button"
              size="sm"
              variant={filter === status ? 'primary' : 'primaryOutline'}
              aria-pressed={filter === status}
              onClick={() => setFilter(status)}
            >
              {status}
            </Button>
          ))}
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="rounded-lg border border-rule bg-eo-card px-5 py-6 text-center">
          <p className="m-0 text-sm text-ink-4">
            No {filter === 'ALL' ? '' : `${filter.toLowerCase()} `}items.
          </p>
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {visibleItems.map((item) => (
            <ResolutionItemCard
              key={item.id}
              item={item}
              saving={saving}
              onResolveField={onResolveField}
              onResolveIssue={onResolveIssue}
              onAddService={onAddService}
              onResolved={markResolved}
            />
          ))}
        </ul>
      )}

      <ResolutionAnswerLog entries={answerLog} />
    </section>
  );
}
