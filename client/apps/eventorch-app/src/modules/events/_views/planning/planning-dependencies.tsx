'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { useDependenciesByEvent } from '../../hooks/use-planning-dependencies';
import { useServicesByEvent } from '../../hooks/use-planning-services';
import { useParams } from 'next/navigation';

const dependencyTypeLabel: Record<string, string> = {
  FS: 'Finish → Start',
  SS: 'Start → Start',
  FF: 'Finish → Finish',
  SF: 'Start → Finish',
};

export function PlanningDependenciesView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const { data: dependencies, isLoading, isError } = useDependenciesByEvent(eventId);
  const { data: services } = useServicesByEvent(eventId);

  const depList = dependencies ?? [];
  const serviceList = services ?? [];
  const getServiceName = (id: string) => serviceList.find((s) => s.id === id)?.name ?? id;
  const blockingCount = depList.filter((d) => d.isBlocking).length;

  return (
    <EventWorkspaceShell activeStage="PLANNING" eventId={eventId}>
      {() => (
            <div className="space-y-5 max-w-7xl mx-auto">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-semibold text-foreground">Dependencies</h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {depList.length} dependencies · {blockingCount} blocking
                  </p>
                </div>
                <Button disabled variant="outline">
                  <Icon name="Plus" size={16} />
                  Add dependency
                </Button>
              </div>

              {isLoading && (
                <p className="py-8 text-center text-sm text-muted-foreground">Loading dependencies…</p>
              )}

              {isError && (
                <p className="py-8 text-center text-sm text-danger">Failed to load dependencies.</p>
              )}

              {!isLoading && !isError && depList.length === 0 && (
                <p className="py-8 text-center text-sm text-muted-foreground">No dependencies defined yet.</p>
              )}

              {!isLoading && !isError && (
                <div className="grid gap-3">
                  {depList.map((dep) => (
                    <Card key={dep.id} className="rounded-lg border py-0 shadow-sm">
                      <CardContent className="flex items-center justify-between p-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-sm">
                            <span className="font-medium">{getServiceName(dep.upstreamServiceId)}</span>
                            <Icon name="ChevronRight" size={14} className="text-muted-foreground" />
                            <span className="font-medium">{getServiceName(dep.downstreamServiceId)}</span>
                          </div>
                          <div className="mt-1 flex items-center gap-2">
                            <Badge variant="outline" className="text-xs">
                              {dependencyTypeLabel[dep.dependencyType] ?? dep.dependencyType}
                            </Badge>
                            {dep.lagDays > 0 && (
                              <span className="text-xs text-muted-foreground">
                                +{dep.lagDays} day{dep.lagDays > 1 ? 's' : ''} lag
                              </span>
                            )}
                          </div>
                        </div>
                        {dep.isBlocking && (
                          <Badge variant="danger">Blocking</Badge>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
      )}
    </EventWorkspaceShell>
  );
}
