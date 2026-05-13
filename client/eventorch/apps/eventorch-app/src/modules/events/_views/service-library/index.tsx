'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { FallbackValue } from '../../components/fallback-value';
import { InsightPanel } from '../../components/insight-panel';
import { StatusBadge } from '../../components/status-badge';
import { timingLabels } from '../orchestration-dashboard/data';

export function ServiceLibraryView() {
  return (
    <EventWorkspaceShell activePrimary="services" activeStage="PLANNING">
      {({ blueprint }) => (
        <InsightPanel
          description={`Reusable service definitions for ${blueprint.name}. Until the service API is available, this view uses the current event services as the library surface.`}
          icon="FolderOpen"
          title="Service library"
        >
          <div className="mb-4 flex flex-wrap justify-between gap-3">
            <Badge variant="info">{blueprint.services.length} services</Badge>
            <Button type="button" variant="outline">
              <Icon name="Plus" size={16} />
              Service template
            </Button>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {blueprint.services.map((service) => (
              <article
                className="rounded-lg border bg-card p-4"
                key={service.id}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-foreground">
                      <FallbackValue isFallback={Boolean(service.isFallback)}>
                        {service.name}
                      </FallbackValue>
                    </h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {timingLabels[service.timing]}
                    </p>
                  </div>
                  <StatusBadge status={service.status} />
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {service.deliverables.map((deliverable) => (
                    <Badge key={deliverable} variant="outline">
                      <FallbackValue isFallback={Boolean(service.isFallback)}>
                        {deliverable}
                      </FallbackValue>
                    </Badge>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </InsightPanel>
      )}
    </EventWorkspaceShell>
  );
}
