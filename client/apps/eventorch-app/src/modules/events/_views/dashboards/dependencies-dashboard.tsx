'use client';

import { Icon } from '@eventorch/ui/lib/icons/icon';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { PlanningGraph } from '../planning/planning-graph';
import { DesignShell } from './shared/design-shell';

export function EventorchDependenciesDashboard() {
  const params = useParams<{ eventId: string }>();
  const eventId = params?.eventId ?? null;

  return (
    <DesignShell active="deps" useRail={false}>
      {(data) => (
        <div className="animate-[eo-fade-in_180ms_ease-out]">
          <div className="px-10 pb-6 pt-8 border-b border-rule">
            <div className="flex justify-between items-end gap-4">
              <div>
                <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-2">
                  04 - Service relationships
                </div>
                <h1 className="font-serif text-[32px] font-normal tracking-[-0.015em] text-ink mb-1.5 m-0">
                  Dependencies
                </h1>
                <p className="text-ink-4 text-[13.5px] max-w-[680px]">
                  {data.dependencyEdges.length} dependency relationships across
                  {' '}{data.services.length} services, grouped by workstream
                  lane. Arrows point from a prerequisite to the service that
                  depends on it.
                </p>
              </div>
              {eventId ? (
                <div className="flex items-center gap-2">
                  <Link
                    className="inline-flex items-center justify-center gap-2 h-[26px] px-2.5 rounded-[5px] text-[11px] font-medium bg-eo-card border border-rule-2 text-ink hover:bg-paper-2 hover:border-ink-5 transition-[background,border-color,transform] duration-160"
                    href={`/events/${eventId}/planning/timeline`}
                  >
                    <Icon name="Calendar" size={12} />
                    Timeline
                  </Link>
                  <Link
                    className="inline-flex items-center justify-center gap-2 h-[26px] px-2.5 rounded-[5px] text-[11px] font-medium bg-eo-card border border-rule-2 text-ink hover:bg-paper-2 hover:border-ink-5 transition-[background,border-color,transform] duration-160"
                    href={`/events/${eventId}/planning/graph`}
                  >
                    <Icon name="Diagram" size={12} />
                    Open full screen
                  </Link>
                </div>
              ) : null}
            </div>
          </div>

          <div className="px-10 pb-10 pt-6">
            <div className="h-[calc(100svh-260px)] min-h-[480px] rounded-lg border border-rule bg-eo-card overflow-hidden">
              {eventId ? <PlanningGraph eventId={eventId} /> : null}
            </div>
          </div>
        </div>
      )}
    </DesignShell>
  );
}
