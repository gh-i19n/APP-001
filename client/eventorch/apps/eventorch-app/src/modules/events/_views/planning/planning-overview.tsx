'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Progress } from '@eventorch/ui/components/progress';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { EventContextSidebar } from '../../components/event-context-sidebar';
import { MetricCard } from '../../components/metric-card';
import { ReadinessStrip } from '../../components/readiness-strip';
import { calculateReadiness, formatCurrency } from '../orchestration-dashboard/helpers';
import { useChangeEventStatusMutation } from '../../hooks/use-planner-event';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import type { EventBlueprint } from '../../types/orchestration';

function PlanningKpis({ blueprint }: { readonly blueprint: EventBlueprint }) {
  const readiness = calculateReadiness(blueprint);
  const blocked = blueprint.blockedServices > 0
    ? blueprint.blockedServices
    : blueprint.services.filter((s) => s.status === 'BLOCKED').length;
  const assigned = blueprint.services.filter((s) => s.status === 'ASSIGNED').length;
  const confirmed = blueprint.services.filter((s) => s.status === 'CONFIRMED').length;

  return (
    <section aria-label="Planning KPIs" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <MetricCard
        detail={`${blueprint.totalServices} of ~${blueprint.targetServices} target`}
        icon={<Icon name="Element3" size={16} />}
        label="Total services"
        progress={blueprint.targetServices > 0 ? Math.min((blueprint.totalServices / blueprint.targetServices) * 100, 100) : 0}
        value={String(blueprint.totalServices)}
      />
      <MetricCard
        detail={`${confirmed} confirmed, ${assigned} assigned`}
        icon={<Icon name="CheckCircle2" size={16} />}
        label="Assigned"
        tone="info"
        value={String(assigned + confirmed)}
      />
      <MetricCard
        detail={`${blocked} services blocked`}
        icon={<Icon name="AlertTriangle" size={16} />}
        label="Blocked"
        tone={blocked > 0 ? 'danger' : 'success'}
        value={String(blocked)}
      />
      <MetricCard
        detail={`Budget: ${formatCurrency(blueprint.plannedSpend)} / ${formatCurrency(blueprint.budget)}`}
        icon={<Icon name="FileSpreadsheet" size={16} />}
        label="Readiness"
        tone={readiness >= 70 ? 'success' : readiness >= 40 ? 'warning' : 'danger'}
        value={`${readiness}%`}
      />
    </section>
  );
}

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
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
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
  const router = useRouter();
  const eventId = params.eventId;
  const changeStatus = useChangeEventStatusMutation();

  return (
    <EventWorkspaceShell activePrimary="events" activeStage="PLANNING">
      {({ blueprint }) => {
        return (
          <div className="flex min-w-0 flex-1">
            <EventContextSidebar
              blueprint={blueprint}
              eventId={eventId}
              isLocking={changeStatus.isPending}
              onLock={() =>
                changeStatus.mutate(
                  {
                    eventId: blueprint.id,
                    newStatus: 'COORDINATION',
                    reason: 'Planner locked the blueprint from planning overview.',
                  },
                  { onSuccess: () => router.push(`/events/${eventId}/planning`) }
                )
              }
              reviewAllPassed={false}
            />
            <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8">
              <div className="mx-auto max-w-[96rem] space-y-5">
                {/* Header */}
                <div>
                  <p className="font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {eventId}
                  </p>
                  <h1 className="mt-1 text-2xl font-semibold text-foreground">
                    {blueprint.name} · Planning overview
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    <span className="mr-3">{blueprint.dateRange}</span>
                    <span className="mr-3">{blueprint.venue}</span>
                    <span>{blueprint.expectedAttendance} attendees</span>
                  </p>
                </div>

                {/* Stage banner */}
                <div className="grid grid-cols-3 gap-0 rounded-lg border bg-card shadow-sm">
                  {(['PLANNING', 'COORDINATION', 'EXECUTION'] as const).map((stage, i) => {
                    const isCurrent = blueprint.status === stage;
                    return (
                      <div
                        className={`flex items-center gap-2 px-4 py-3 ${i < 2 ? 'border-r' : ''} ${isCurrent ? 'bg-default/10' : ''}`}
                        key={stage}
                      >
                        <span
                          className={`grid size-7 shrink-0 place-items-center rounded-full border text-sm font-semibold ${
                            isCurrent
                              ? 'border-default bg-default text-default-foreground'
                              : 'border-border bg-background text-muted-foreground'
                          }`}
                        >
                          {i + 1}
                        </span>
                        <div>
                          <p className="text-sm font-semibold">{stage.charAt(0) + stage.slice(1).toLowerCase()}</p>
                          <p className="text-xs text-muted-foreground">
                            {i === 0 ? 'Build the blueprint' : i === 1 ? 'Align providers' : 'Live runtime'}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* KPIs */}
                <PlanningKpis blueprint={blueprint} />

                {/* Readiness */}
                <ReadinessStrip blueprint={blueprint} />

                {/* Two-column layout */}
                <div className="grid gap-5 xl:grid-cols-3">
                  <div className="xl:col-span-2 space-y-5">
                    <SetupChecklist blueprint={blueprint} />
                    <NextActions blueprint={blueprint} />
                  </div>
                  <div className="space-y-5">
                    {/* Service definition progress */}
                    <section className="rounded-lg border bg-card p-4 shadow-sm">
                      <h3 className="mb-3 text-sm font-semibold">Service definition progress</h3>
                      <div className="text-center">
                        <p className="font-serif text-5xl text-foreground">{blueprint.totalServices}</p>
                        <p className="text-xs text-muted-foreground">
                          of ~{blueprint.targetServices} services defined
                        </p>
                      </div>
                      <Progress
                        className="mt-3 h-2"
                        value={blueprint.targetServices > 0 ? Math.min((blueprint.totalServices / blueprint.targetServices) * 100, 100) : 0}
                      />
                    </section>

                    {/* Quick links */}
                    <section className="rounded-lg border bg-card p-4 shadow-sm">
                      <h3 className="mb-3 text-sm font-semibold">Quick links</h3>
                      <div className="grid gap-1.5">
                        {[
                          { label: 'Blueprint services', href: `${window.location.pathname}/services`, icon: 'Element3' },
                          { label: 'Dependency graph', href: `${window.location.pathname}/graph`, icon: 'Diagram' },
                          { label: 'Budget tracker', href: `${window.location.pathname}/budget`, icon: 'FileSpreadsheet' },
                          { label: 'Blueprint review', href: `${window.location.pathname}/review`, icon: 'Search' },
                        ].map((link) => (
                          <Link
                            className="flex items-center gap-2.5 rounded px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            href={link.href}
                            key={link.href}
                          >
                            <Icon name={link.icon as 'Diagram'} size={16} />
                            {link.label}
                          </Link>
                        ))}
                      </div>
                    </section>
                  </div>
                </div>
              </div>
            </main>
          </div>
        );
      }}
    </EventWorkspaceShell>
  );
}
