'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { EventContextSidebar } from '../../components/event-context-sidebar';
import { useChangeEventStatusMutation } from '../../hooks/use-planner-event';
import { mockBlueprintService } from '../../services/mock-blueprint.service';
import { timingLabels } from '../orchestration-dashboard/data';
import { timingTone } from '../orchestration-dashboard/helpers';
import { useParams } from 'next/navigation';
import type { PlanningGraphMode, ServiceTiming } from '../../types/orchestration';

interface GraphViewProperties {
  readonly mode: PlanningGraphMode;
}

const swimlanes: readonly ServiceTiming[] = ['PRE_EVENT', 'EVENT_DAY', 'POST_EVENT'];

export function GraphView({ mode }: GraphViewProperties) {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const changeStatus = useChangeEventStatusMutation();
  const services = mockBlueprintService.getServices();
  const dependencies = mockBlueprintService.getDependencies();

  const titleMap: Record<PlanningGraphMode, string> = {
    freeform: 'Free canvas',
    provider: 'Provider lanes',
    timing: 'Timing swimlanes',
  };

  return (
    <EventWorkspaceShell activePrimary="events" activeStage="PLANNING">
      {({ blueprint }) => (
        <div className="flex min-w-0 flex-1">
          <EventContextSidebar
            blueprint={blueprint}
            eventId={eventId}
            isLocking={changeStatus.isPending}
            onLock={() => {}}
            reviewAllPassed={false}
          />
          <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[96rem] space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-semibold text-foreground">
                    Service graph · {titleMap[mode]}
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {services.length} services · {dependencies.length} dependencies
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button asChild size="sm" variant="outline">
                    <a href={`/events/${eventId}/planning/graph`}>Timing</a>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <a href={`/events/${eventId}/planning/graph/freeform`}>Free</a>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <a href={`/events/${eventId}/planning/graph/providers`}>Providers</a>
                  </Button>
                </div>
              </div>

              {/* Toolbar placeholders */}
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info">Select</Badge>
                <Badge variant="outline">Service</Badge>
                <Badge variant="outline">Edge</Badge>
                <Badge variant="outline">
                  Group: {mode === 'timing' ? 'timing' : mode === 'provider' ? 'provider' : 'none'}
                </Badge>
              </div>

              {/* Graph canvas placeholder */}
              <Card className="rounded-lg border py-0 shadow-sm">
                <CardContent className="p-4">
                  {mode === 'timing' ? (
                    <div className="space-y-3">
                      {swimlanes.map((lane) => {
                        const tone = timingTone[lane];
                        const laneServices = services.filter((s) => s.timing === lane);
                        return (
                          <div
                            className={`rounded-lg border p-4 ${tone.shell}`}
                            key={lane}
                          >
                            <div className="mb-3 flex items-center justify-between">
                              <h3 className={`text-sm font-semibold ${tone.accent}`}>
                                {timingLabels[lane]}
                              </h3>
                              <Badge variant="outline">{laneServices.length} services</Badge>
                            </div>
                            <div className="flex flex-wrap gap-3">
                              {laneServices.map((svc) => (
                                <div
                                  className={`rounded-lg border bg-card px-4 py-2.5 text-sm shadow-sm ${
                                    svc.status === 'BLOCKED'
                                      ? 'border-danger-200 bg-danger-50'
                                      : svc.status === 'CONFIRMED'
                                        ? 'border-success-200 bg-success-50'
                                        : 'border-border'
                                  }`}
                                  key={svc.id}
                                >
                                  <p className="font-semibold">{svc.name}</p>
                                  <p className="text-xs text-muted-foreground">{svc.code} · {svc.status}</p>
                                  <span className="mt-1 inline-block rounded bg-default/10 px-1.5 py-0.5 text-[0.65rem] font-mono">
                                    {svc.timing.replace('_', ' ')}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : mode === 'provider' ? (
                    <div className="space-y-3">
                      {Array.from(new Set(services.filter((s) => s.provider).map((s) => s.provider))).map(
                        (provider) => {
                          const providerServices = services.filter((s) => s.provider === provider);
                          return (
                            <div className="rounded-lg border bg-card p-4" key={provider ?? 'unassigned'}>
                              <div className="mb-3 flex items-center justify-between">
                                <h3 className="text-sm font-semibold">{provider ?? 'Unassigned'}</h3>
                                <Badge variant="outline">{providerServices.length} services</Badge>
                              </div>
                              <div className="flex flex-wrap gap-3">
                                {providerServices.map((svc) => (
                                  <div className="rounded-lg border border-border bg-card px-4 py-2.5 text-sm shadow-sm" key={svc.id}>
                                    <p className="font-semibold">{svc.name}</p>
                                    <p className="text-xs text-muted-foreground">{svc.code} · {svc.timing}</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        }
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-3">
                      {services.map((svc) => (
                        <div
                          className="rounded-lg border border-border bg-card px-4 py-2.5 text-sm shadow-sm"
                          key={svc.id}
                        >
                          <p className="font-semibold">{svc.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {svc.code} · {svc.timing} · {svc.status}
                          </p>
                          <span className="mt-1 inline-block rounded bg-default/10 px-1.5 py-0.5 text-[0.65rem] font-mono">
                            {svc.timing.replace('_', ' ')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Mini-map placeholder */}
              <div className="flex items-center gap-2 rounded-lg border border-warning-100 bg-warning-50 px-4 py-2 text-sm text-warning">
                <Icon name="AlertTriangle" size={16} />
                Canvas graph with interactive SVG nodes/edges coming in the next milestone. Currently showing grouped service cards.
              </div>
            </div>
          </main>
        </div>
      )}
    </EventWorkspaceShell>
  );
}
