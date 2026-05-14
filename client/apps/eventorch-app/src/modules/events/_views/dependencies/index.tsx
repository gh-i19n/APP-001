'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { InsightPanel } from '../../components/insight-panel';

export function DependenciesView() {
  return (
    <EventWorkspaceShell activeStage="PLANNING">
      {({ blueprint }) => {
        const realServices = blueprint.services.filter(
          (service) => !service.isFallback
        );
        const dependencyRows = realServices.flatMap((service) =>
          service.dependencyIds.map((dependencyId) => {
            const upstream = realServices.find(
              (candidate) => candidate.id === dependencyId
            );

            return {
              downstream: service.name,
              id: `${dependencyId}-${service.id}`,
              upstream: upstream?.name ?? dependencyId,
            };
          })
        );

        return (
          <InsightPanel
            description={`Dependency map for ${blueprint.name}. The graph follows the planning wireframe: services are connected before the blueprint advances into coordination.`}
            icon="Diagram"
            title="Dependencies"
          >
            <div className="mb-4 flex flex-wrap justify-between gap-3">
              <Badge variant="info">{dependencyRows.length} dependencies</Badge>
              <Button type="button" variant="outline">
                <Icon name="Plus" size={16} />
                Dependency
              </Button>
            </div>
            <div className="grid gap-3">
              {dependencyRows.map((row) => (
                <div
                  className="grid gap-3 rounded-lg border bg-card p-4 md:grid-cols-[1fr_auto_1fr]"
                  key={row.id}
                >
                  <span className="text-sm">{row.upstream}</span>
                  <div className="flex items-center justify-center text-muted-foreground">
                    <Icon name="ChevronRight" size={16} />
                  </div>
                  <span className="text-sm">{row.downstream}</span>
                </div>
              ))}
            </div>
          </InsightPanel>
        );
      }}
    </EventWorkspaceShell>
  );
}
