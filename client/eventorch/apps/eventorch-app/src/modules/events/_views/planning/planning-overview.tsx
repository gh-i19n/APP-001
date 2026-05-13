'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Progress } from '@eventorch/ui/components/progress';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import type { EventBlueprint } from '../../types/orchestration';

function NextActions({ blueprint }: { readonly blueprint: EventBlueprint }) {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const base = `/events/${eventId}/planning`;
  const unassignedCount = blueprint.services.filter((s) => s.status === 'NOT_ASSIGNED').length;
  const blockedCount = blueprint.blockedServices;

  const actions: readonly { label: string; href: string; urgency: 'now' | 'soon' | 'good' }[] = [
    { label: 'Add services to the blueprint', href: `${base}/services`, urgency: blueprint.totalServices < 4 ? 'now' : 'soon' },
    { label: 'Assign providers to unassigned services', href: `${base}/services`, urgency: unassignedCount > 2 ? 'now' : 'soon' },
    { label: 'Wire service dependencies', href: `${base}/dependencies`, urgency: 'soon' },
    { label: 'Set service budgets', href: `${base}/budget`, urgency: 'good' },
    { label: 'Review risks', href: `${base}/risks`, urgency: blockedCount > 0 ? 'now' : 'good' },
    { label: 'Complete blueprint review', href: `${base}/review`, urgency: 'soon' },
  ];

  const urgencyBadge: Record<string, { variant: 'danger' | 'warning' | 'info'; label: string }> = {
    now: { variant: 'danger', label: 'Now' },
    soon: { variant: 'warning', label: 'Soon' },
    good: { variant: 'info', label: 'Optional' },
  };

  return (
    <section className="rounded-lg border bg-card p-4 shadow-sm">
      <h3 className="mb-3 text-sm font-semibold">Recommended next actions</h3>
      <div className="grid gap-2 sm:grid-cols-2">
        {actions.map((action) => {
          const urgency = urgencyBadge[action.urgency];
          return (
            <Link
              className="flex items-start gap-2.5 rounded-md border border-border bg-card p-3 transition-colors hover:bg-muted/50"
              href={action.href}
              key={action.href}
            >
              <Badge className="shrink-0" variant={urgency.variant}>
                {urgency.label}
              </Badge>
              <span className="text-sm text-foreground">{action.label}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function SetupChecklist({ blueprint }: { readonly blueprint: EventBlueprint }) {
  const items = [
    { label: 'Event name set', done: Boolean(blueprint.name) },
    { label: 'Dates configured', done: !blueprint.fallbackFields.includes('dateRange') },
    { label: 'Venue defined', done: !blueprint.fallbackFields.includes('venue') },
    { label: 'Services added', done: blueprint.services.length > 0 },
    { label: 'Timing classes assigned', done: blueprint.services.every((s) => s.timing !== undefined) },
    { label: 'Providers assigned', done: blueprint.services.every((s) => s.status !== 'NOT_ASSIGNED' || s.provider) },
    { label: 'Dependencies wired', done: blueprint.services.some((s) => s.dependencyIds.length > 0) },
    { label: 'Budget allocated', done: blueprint.plannedSpend > 0 },
  ];

  const doneCount = items.filter((i) => i.done).length;

  return (
    <section className="rounded-lg border bg-card p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold">Setup checklist</h3>
        <Badge variant={doneCount >= items.length * 0.75 ? 'success' : 'warning'}>
          {doneCount}/{items.length}
        </Badge>
      </div>
      <Progress className="mb-4 h-1.5" value={(doneCount / items.length) * 100} />
      <div className="grid gap-1.5 sm:grid-cols-2">
        {items.map((item) => (
          <div className="flex items-center gap-2 text-sm" key={item.label}>
            <span className={item.done ? 'text-success' : 'text-muted-foreground'}>
              {item.done ? '✓' : '○'}
            </span>
            <span className={item.done ? 'text-foreground' : 'text-muted-foreground'}>
              {item.label}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function PlanningOverviewView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;

  return (
    <EventWorkspaceShell activeStage="PLANNING" eventId={eventId}>
      {({ blueprint }) => {
        return (
          <div className="mx-auto max-w-[96rem] space-y-5">
            <div>
              <h1 className="text-2xl font-semibold text-foreground">
                {blueprint.name} · Planning overview
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                <span className="mr-3">{blueprint.dateRange}</span>
                <span className="mr-3">{blueprint.venue}</span>
                <span>{blueprint.expectedAttendance} attendees</span>
              </p>
            </div>

            <div className="grid gap-5 xl:grid-cols-2">
              <SetupChecklist blueprint={blueprint} />
              <NextActions blueprint={blueprint} />
            </div>
          </div>
        );
      }}
    </EventWorkspaceShell>
  );
}
