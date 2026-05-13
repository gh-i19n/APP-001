'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { EventContextSidebar } from '../../components/event-context-sidebar';
import { FallbackValue } from '../../components/fallback-value';
import { StatusBadge } from '../../components/status-badge';
import { useChangeEventStatusMutation } from '../../hooks/use-planner-event';
import { mockBlueprintService } from '../../services/mock-blueprint.service';
import { timingLabels } from '../orchestration-dashboard/data';
import { formatCurrency } from '../orchestration-dashboard/helpers';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { notFound } from 'next/navigation';
import type { ServiceStatus } from '../../types/orchestration';

const statusTransitionMap: Partial<Record<ServiceStatus, readonly ServiceStatus[]>> = {
  NOT_ASSIGNED: ['ASSIGNED'],
  ASSIGNED: ['CONFIRMED', 'NOT_ASSIGNED'],
  CONFIRMED: ['IN_PROGRESS', 'ASSIGNED'],
  IN_PROGRESS: ['COMPLETED', 'BLOCKED'],
  BLOCKED: ['ASSIGNED'],
  COMPLETED: [],
};

export function ServiceDetailView() {
  const params = useParams<{ eventId: string; serviceId: string }>();
  const eventId = params.eventId;
  const serviceId = params.serviceId;
  const changeStatus = useChangeEventStatusMutation();
  const service = mockBlueprintService.getService(serviceId);

  if (!service) {
    notFound();
  }

  return (
    <EventWorkspaceShell activePrimary="events" activeStage="PLANNING">
      {({ blueprint }) => {
        const availableTransitions = statusTransitionMap[service.status] ?? [];
        const dependencies = mockBlueprintService.getDependenciesForService(serviceId);

        return (
          <div className="flex min-w-0 flex-1">
            <EventContextSidebar
              blueprint={blueprint}
              eventId={eventId}
              isLocking={changeStatus.isPending}
              onLock={() => {}}
              reviewAllPassed={false}
            />
            <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8">
              <div className="mx-auto max-w-4xl space-y-5">
                {/* Breadcrumb */}
                <nav className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Link className="hover:text-foreground" href={`/events/${eventId}/planning`}>
                    Planning
                  </Link>
                  <Icon name="ChevronRight" size={14} />
                  <Link className="hover:text-foreground" href={`/events/${eventId}/planning/services`}>
                    Services
                  </Link>
                  <Icon name="ChevronRight" size={14} />
                  <span className="text-foreground">{service.name}</span>
                </nav>

                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-semibold text-foreground">{service.name}</h1>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{service.code}</Badge>
                      <Badge variant="info">{timingLabels[service.timing]}</Badge>
                      <StatusBadge status={service.status} />
                    </div>
                  </div>
                </div>

                {service.isFallback ? (
                  <div className="flex items-center gap-2 rounded-lg border border-warning-100 bg-warning-50 px-4 py-2 text-sm text-warning">
                    <Icon name="AlertTriangle" size={16} />
                    Mock data · Backend service APIs not yet available.
                  </div>
                ) : null}

                {/* Details grid */}
                <div className="grid gap-4 sm:grid-cols-3">
                  <Card className="rounded-lg border py-0 shadow-sm">
                    <CardContent className="p-4">
                      <p className="text-xs font-semibold uppercase text-muted-foreground">Provider</p>
                      <p className="mt-1 text-sm text-foreground">
                        <FallbackValue isFallback={service.isFallback}>
                          {service.provider ?? 'Unassigned'}
                        </FallbackValue>
                      </p>
                    </CardContent>
                  </Card>
                  <Card className="rounded-lg border py-0 shadow-sm">
                    <CardContent className="p-4">
                      <p className="text-xs font-semibold uppercase text-muted-foreground">Budget</p>
                      <p className="mt-1 text-sm text-foreground">
                        <FallbackValue isFallback={service.isFallback}>
                          {service.budget === null ? 'Not set' : formatCurrency(service.budget)}
                        </FallbackValue>
                      </p>
                    </CardContent>
                  </Card>
                  <Card className="rounded-lg border py-0 shadow-sm">
                    <CardContent className="p-4">
                      <p className="text-xs font-semibold uppercase text-muted-foreground">Schedule</p>
                      <p className="mt-1 text-sm text-foreground">
                        <FallbackValue isFallback={service.isFallback}>
                          {service.scheduleStart
                            ? new Date(service.scheduleStart).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                            : 'TBD'}
                          {service.scheduleEnd ? ` → ${new Date(service.scheduleEnd).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''}
                        </FallbackValue>
                      </p>
                    </CardContent>
                  </Card>
                </div>

                {/* Status transitions */}
                {availableTransitions.length > 0 ? (
                  <Card className="rounded-lg border py-0 shadow-sm">
                    <CardContent className="p-4">
                      <p className="mb-3 text-xs font-semibold uppercase text-muted-foreground">
                        Status transitions (backend pending)
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {availableTransitions.map((target) => (
                          <Button disabled key={target} size="sm" variant="outline">
                            Move to {target.replace('_', ' ')}
                          </Button>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ) : null}

                {/* Deliverables */}
                <Card className="rounded-lg border py-0 shadow-sm">
                  <CardContent className="p-4">
                    <h2 className="mb-3 text-sm font-semibold text-foreground">Deliverables</h2>
                    {service.deliverables.length > 0 ? (
                      <div className="grid gap-2">
                        {service.deliverables.map((d) => (
                          <div className="flex items-center gap-2 rounded border border-border px-3 py-2 text-sm" key={d.id}>
                            <span className={d.status === 'COMPLETED' ? 'text-success' : d.status === 'BLOCKED' ? 'text-danger' : 'text-muted-foreground'}>
                              {d.status === 'COMPLETED' ? '✓' : d.status === 'IN_PROGRESS' ? '◉' : '○'}
                            </span>
                            <span className="flex-1">{d.description}</span>
                            {d.dueDate ? (
                              <span className="text-xs text-muted-foreground">
                                Due {new Date(d.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                              </span>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">No deliverables defined.</p>
                    )}
                  </CardContent>
                </Card>

                {/* Dependencies */}
                <Card className="rounded-lg border py-0 shadow-sm">
                  <CardContent className="p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-foreground">Dependencies ({dependencies.length})</h2>
                      <Link href={`/events/${eventId}/planning/dependencies`}>
                        <Button size="sm" variant="outline">View all</Button>
                      </Link>
                    </div>
                    {dependencies.length > 0 ? (
                      <div className="grid gap-2">
                        {dependencies.map((dep) => {
                          const isUpstream = dep.upstreamServiceId === serviceId;
                          const otherId = isUpstream ? dep.downstreamServiceId : dep.upstreamServiceId;
                          const otherService = mockBlueprintService.getService(otherId);
                          return (
                            <div className="flex items-center gap-2 rounded border border-border px-3 py-2 text-sm" key={dep.id}>
                              <Badge variant={dep.isBlocking ? 'danger' : 'outline'}>{dep.dependencyType}</Badge>
                              {isUpstream ? (
                                <>
                                  <span>This →</span>
                                  <span className="font-medium">{otherService?.name ?? otherId}</span>
                                </>
                              ) : (
                                <>
                                  <span className="font-medium">{otherService?.name ?? otherId}</span>
                                  <span>→ This</span>
                                </>
                              )}
                              {dep.isBlocking ? (
                                <Badge className="ml-auto" variant="danger">Blocking</Badge>
                              ) : null}
                              {dep.lagDays > 0 ? (
                                <span className="ml-auto text-xs text-muted-foreground">+{dep.lagDays}d lag</span>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">No dependencies wired.</p>
                    )}
                  </CardContent>
                </Card>

                {/* Notes */}
                {service.notes ? (
                  <Card className="rounded-lg border py-0 shadow-sm">
                    <CardContent className="p-4">
                      <h2 className="mb-2 text-sm font-semibold text-foreground">Notes</h2>
                      <p className="text-sm text-muted-foreground">{service.notes}</p>
                    </CardContent>
                  </Card>
                ) : null}
              </div>
            </main>
          </div>
        );
      }}
    </EventWorkspaceShell>
  );
}
