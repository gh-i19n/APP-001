'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { Input } from '@eventorch/ui/components/input';
import { Progress } from '@eventorch/ui/components/progress';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { calculateReadiness } from './orchestration-dashboard/helpers';
import { usePlannerEventBlueprint } from '../hooks/use-planner-event';
import { eventBlueprint as fallbackBlueprint } from './orchestration-dashboard/data';
import Link from 'next/link';
import { useState } from 'react';
import type { EventBlueprint, EventStatus } from '../types/orchestration';

const stageBadge: Record<EventStatus, { variant: 'info' | 'warning' | 'danger' | 'success' | 'outline'; label: string }> = {
  PLANNING: { variant: 'info', label: 'Planning' },
  COORDINATION: { variant: 'warning', label: 'Coordination' },
  EXECUTION: { variant: 'danger', label: 'Execution' },
  COMPLETED: { variant: 'success', label: 'Completed' },
  CANCELLED: { variant: 'outline', label: 'Cancelled' },
};

const stageFilters: readonly { label: string; value: EventStatus | null }[] = [
  { label: 'All', value: null },
  { label: 'Planning', value: 'PLANNING' },
  { label: 'Coordination', value: 'COORDINATION' },
  { label: 'Execution', value: 'EXECUTION' },
  { label: 'Completed', value: 'COMPLETED' },
];

export function EventListView() {
  const { data: blueprint, isFetching } = usePlannerEventBlueprint();
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<EventStatus | null>(null);

  const resolved = blueprint ?? fallbackBlueprint;

  // In a real implementation, this would be a paginated list from the backend.
  // For now, we show the current planner blueprint as the event list entry.
  const events: readonly EventBlueprint[] = [resolved];

  const filtered = events.filter((e) => {
    if (stageFilter && e.status !== stageFilter) return false;
    if (search && !e.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-[96rem] space-y-5 px-4 py-5 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Events</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage your event blueprints and lifecycle stages.</p>
        </div>
        <Link href="/events/new">
          <Button variant="primary">
            <Icon name="Plus" size={16} />
            Create event
          </Button>
        </Link>
      </div>

      {/* Search and filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 sm:w-72">
          <Icon
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            name="Search"
            size={16}
          />
          <Input
            aria-label="Search events"
            className="pl-9"
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events"
            value={search}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {stageFilters.map((f) => {
            const isActive = stageFilter === f.value;
            return (
              <button
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  isActive
                    ? 'border-default bg-default text-default-foreground'
                    : 'border-border bg-background text-muted-foreground hover:border-default/50 hover:text-foreground'
                }`}
                key={f.label}
                onClick={() => setStageFilter(f.value)}
                type="button"
              >
                {f.label}
              </button>
            );
          })}
        </div>
        {isFetching ? (
          <span className="text-xs text-muted-foreground">Syncing…</span>
        ) : null}
      </div>

      {/* Event list */}
      {filtered.length === 0 ? (
        <Card className="rounded-lg border py-0 shadow-sm">
          <CardContent className="flex flex-col items-center justify-center px-4 py-16 text-center">
            <Icon className="mb-3 size-12 text-muted-foreground/50" name="Calendar" size={48} />
            <h2 className="text-lg font-semibold text-foreground">No events found</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {search || stageFilter
                ? 'Try adjusting your search or filter criteria.'
                : 'Create your first event to get started with the planning workflow.'}
            </p>
            {!search && !stageFilter ? (
              <Link className="mt-4" href="/events/new">
                <Button variant="primary">
                  <Icon name="Plus" size={16} />
                  Create your first event
                </Button>
              </Link>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <Card className="rounded-lg border py-0 shadow-sm">
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="px-4 py-3 text-left font-semibold">Event</th>
                  <th className="px-4 py-3 text-left font-semibold">Dates</th>
                  <th className="px-4 py-3 text-left font-semibold">Stage</th>
                  <th className="px-4 py-3 text-left font-semibold">Services</th>
                  <th className="px-4 py-3 text-left font-semibold">Readiness</th>
                  <th className="px-4 py-3 text-left font-semibold">Blocked</th>
                  <th className="px-4 py-3 text-right font-semibold" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((event) => {
                  const readiness = calculateReadiness(event);
                  const stage = stageBadge[event.status];
                  return (
                    <tr className="border-b last:border-0 hover:bg-muted/30" key={event.id}>
                      <td className="px-4 py-3">
                        <Link
                          className="font-medium text-foreground hover:underline"
                          href={`/events/${event.id}/planning`}
                        >
                          {event.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">{event.category}</p>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{event.dateRange}</td>
                      <td className="px-4 py-3">
                        <Badge variant={stage.variant}>{stage.label}</Badge>
                      </td>
                      <td className="px-4 py-3">{event.totalServices} services</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Progress className="h-1.5 w-16" value={readiness} />
                          <span className="text-xs text-muted-foreground">{readiness}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {event.blockedServices > 0 ? (
                          <span className="text-danger">{event.blockedServices}</span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link href={`/events/${event.id}/planning`}>
                          <Button size="sm" variant="outline">
                            Open
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
