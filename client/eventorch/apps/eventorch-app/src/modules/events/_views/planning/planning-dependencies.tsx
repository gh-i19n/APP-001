'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { EventContextSidebar } from '../../components/event-context-sidebar';
import { FallbackValue } from '../../components/fallback-value';
import { useChangeEventStatusMutation } from '../../hooks/use-planner-event';
import { mockBlueprintService } from '../../services/mock-blueprint.service';
import Link from 'next/link';
import { useParams } from 'next/navigation';

export function PlanningDependenciesView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const changeStatus = useChangeEventStatusMutation();
  const dependencies = mockBlueprintService.getDependencies();
  const services = mockBlueprintService.getServices();

  const getServiceName = (id: string) => services.find((s) => s.id === id)?.name ?? id;
  const blockingCount = dependencies.filter((d) => d.isBlocking).length;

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
            <div className="mx-auto max-w-[96rem] space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-semibold text-foreground">Dependencies</h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {dependencies.length} dependencies · {blockingCount} blocking · DAG with cycle detection
                  </p>
                </div>
                <Button disabled variant="outline">
                  <Icon name="Plus" size={16} />
                  Add dependency
                </Button>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-warning-100 bg-warning-50 px-4 py-2 text-sm text-warning">
                <Icon name="AlertTriangle" size={16} />
                Mock data · Backend dependency API not yet available.
              </div>

              <Card className="rounded-lg border py-0 shadow-sm">
                <CardContent className="p-0">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="px-4 py-3 text-left font-semibold">Type</th>
                        <th className="px-4 py-3 text-left font-semibold">Upstream</th>
                        <th className="px-4 py-3 text-center font-semibold" />
                        <th className="px-4 py-3 text-left font-semibold">Downstream</th>
                        <th className="px-4 py-3 text-center font-semibold">Blocking</th>
                        <th className="px-4 py-3 text-center font-semibold">Lag</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dependencies.map((dep) => (
                        <tr className="border-b last:border-0 hover:bg-muted/30" key={dep.id}>
                          <td className="px-4 py-3">
                            <Badge variant="outline">{dep.dependencyType}</Badge>
                          </td>
                          <td className="px-4 py-3">
                            <Link
                              className="font-medium text-foreground hover:underline"
                              href={`/events/${eventId}/planning/services/${dep.upstreamServiceId}`}
                            >
                              <FallbackValue isFallback={true}>
                                {getServiceName(dep.upstreamServiceId)}
                              </FallbackValue>
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-center text-muted-foreground">→</td>
                          <td className="px-4 py-3">
                            <Link
                              className="font-medium text-foreground hover:underline"
                              href={`/events/${eventId}/planning/services/${dep.downstreamServiceId}`}
                            >
                              <FallbackValue isFallback={true}>
                                {getServiceName(dep.downstreamServiceId)}
                              </FallbackValue>
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-center">
                            {dep.isBlocking ? (
                              <Badge variant="danger">Blocking</Badge>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">
                            {dep.lagDays > 0 ? `+${dep.lagDays}d` : '0'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          </main>
        </div>
      )}
    </EventWorkspaceShell>
  );
}
