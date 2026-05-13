'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { cn } from '@eventorch/ui/lib/utils';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { EventContextSidebar } from '../../components/event-context-sidebar';
import { StatusBadge } from '../../components/status-badge';
import { FallbackValue } from '../../components/fallback-value';
import { useChangeEventStatusMutation } from '../../hooks/use-planner-event';
import { mockBlueprintService } from '../../services/mock-blueprint.service';
import { timingLabels } from '../orchestration-dashboard/data';
import { timingTone, formatCurrency } from '../orchestration-dashboard/helpers';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { PlanningService, ServiceTiming } from '../../types/orchestration';

const timingColumns: readonly ServiceTiming[] = ['PRE_EVENT', 'HYBRID', 'EVENT_DAY', 'POST_EVENT'];

export function BlueprintServicesView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const changeStatus = useChangeEventStatusMutation();
  const mockServices = mockBlueprintService.getServices();

  return (
    <EventWorkspaceShell activePrimary="events" activeStage="PLANNING">
      {({ blueprint }) => {
        const services = blueprint.fallbackFields.includes('services') ? mockServices : blueprint.services as unknown as PlanningService[];

        return (
          <div className="flex min-w-0 flex-1">
            <EventContextSidebar
              blueprint={blueprint}
              eventId={eventId}
              isLocking={changeStatus.isPending}
              onLock={() =>
                changeStatus.mutate({
                  eventId: blueprint.id,
                  newStatus: 'COORDINATION',
                  reason: 'Planner locked the blueprint from services.',
                })
              }
              reviewAllPassed={false}
            />
            <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8">
              <div className="mx-auto max-w-[96rem] space-y-5">
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {eventId} / Planning
                    </p>
                    <h1 className="mt-1 text-2xl font-semibold text-foreground">
                      Services · Blueprint Builder
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {services.length} of ~{blueprint.targetServices} services defined across {timingColumns.length} timing classes.
                    </p>
                  </div>
                  <Link href={`/events/${eventId}/planning/services/new`}>
                    <Button variant="primary">
                      <Icon name="Plus" size={16} />
                      Add service
                    </Button>
                  </Link>
                </div>

                {blueprint.fallbackFields.includes('services') ? (
                  <div className="flex items-center gap-2 rounded-lg border border-warning-100 bg-warning-50 px-4 py-2 text-sm text-warning">
                    <Icon name="AlertTriangle" size={16} />
                    Using mock service data until backend service APIs are available.
                  </div>
                ) : null}

                {/* Timing columns */}
                <section aria-label="Service timing groups" className="grid gap-4 xl:grid-cols-4">
                  {timingColumns.map((timing) => {
                    const tone = timingTone[timing];
                    const columnServices = services.filter((s) => s.timing === timing);
                    const confirmed = columnServices.filter((s) => s.status === 'CONFIRMED').length;
                    const assigned = columnServices.filter((s) => s.status === 'ASSIGNED').length;
                    const unassigned = columnServices.filter((s) => s.status === 'NOT_ASSIGNED').length;
                    const blocked = columnServices.filter((s) => s.status === 'BLOCKED').length;

                    return (
                      <section className={cn('rounded-lg border p-4', tone.shell)} key={timing}>
                        <header className="border-b border-current/15 pb-4">
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <p className={cn('font-mono text-xs font-semibold', tone.accent)}>
                                {timing.replace('_', ' ')}
                              </p>
                              <h2 className="mt-1 text-lg font-semibold text-foreground">
                                {timingLabels[timing]}
                              </h2>
                            </div>
                            <div className="text-right">
                              <p className="font-serif text-4xl leading-none">{columnServices.length}</p>
                              <p className="text-xs uppercase tracking-wide text-muted-foreground">services</p>
                            </div>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {confirmed ? <Badge variant="success">{confirmed} confirmed</Badge> : null}
                            {assigned ? <Badge variant="info">{assigned} assigned</Badge> : null}
                            {unassigned ? <Badge variant="outline">{unassigned} unassigned</Badge> : null}
                            {blocked ? <Badge variant="danger">{blocked} blocked</Badge> : null}
                          </div>
                        </header>
                        <div className="mt-4 grid gap-3">
                          {columnServices.map((service) => (
                            <Link href={`/events/${eventId}/planning/services/${service.id}`} key={service.id}>
                              <Card className={cn(
                                'rounded-lg border py-0 shadow-sm transition-colors hover:bg-muted/50',
                                service.status === 'BLOCKED' && 'border-danger-100 bg-danger-50',
                                service.status === 'NOT_ASSIGNED' && 'border-dashed',
                              )}>
                                <CardContent className="p-4">
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                      <h3 className="text-sm font-semibold leading-snug text-foreground">
                                        <FallbackValue isFallback={service.isFallback}>{service.name}</FallbackValue>
                                      </h3>
                                      <p className="mt-1 font-mono text-[0.68rem] uppercase text-muted-foreground">
                                        <FallbackValue isFallback={service.isFallback}>{service.id} / {service.code}</FallbackValue>
                                      </p>
                                    </div>
                                    <StatusBadge status={service.status} />
                                  </div>
                                  <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                                    {service.provider ? (
                                      <span className="flex items-center gap-1.5">
                                        <Icon name="People" size={14} />
                                        <FallbackValue isFallback={service.isFallback}>{service.provider}</FallbackValue>
                                      </span>
                                    ) : (
                                      <FallbackValue className="italic" isFallback={service.isFallback}>No provider</FallbackValue>
                                    )}
                                    <FallbackValue className="font-mono" isFallback={service.isFallback}>
                                      {service.budget === null ? 'Budget TBD' : formatCurrency(service.budget)}
                                    </FallbackValue>
                                  </div>
                                </CardContent>
                              </Card>
                            </Link>
                          ))}
                          <Button className="border-dashed" variant="outline" asChild>
                            <Link href={`/events/${eventId}/planning/services/new`}>
                              <Icon name="Plus" size={16} />
                              Add {timingLabels[timing].toLowerCase()} service
                            </Link>
                          </Button>
                        </div>
                      </section>
                    );
                  })}
                </section>
              </div>
            </main>
          </div>
        );
      }}
    </EventWorkspaceShell>
  );
}
