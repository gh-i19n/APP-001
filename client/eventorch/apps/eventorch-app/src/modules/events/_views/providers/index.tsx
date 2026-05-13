'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { FallbackValue } from '../../components/fallback-value';
import { InsightPanel } from '../../components/insight-panel';

interface ProviderRow {
  readonly activeServices: number;
  readonly blockedServices: number;
  readonly provider: string;
}

export function ProvidersView() {
  return (
    <EventWorkspaceShell activePrimary="providers" activeStage="COORDINATION">
      {({ blueprint }) => {
        const providerRows = Array.from(
          blueprint.services
            .reduce((providers, service) => {
              const provider = service.provider ?? 'No provider assigned';
              const existing = providers.get(provider) ?? {
                activeServices: 0,
                blockedServices: 0,
                provider,
              };

              providers.set(provider, {
                ...existing,
                activeServices: existing.activeServices + 1,
                blockedServices:
                  existing.blockedServices +
                  (service.status === 'BLOCKED' ? 1 : 0),
              });

              return providers;
            }, new Map<string, ProviderRow>())
            .values()
        );

        return (
          <InsightPanel
            description={`Provider coverage for ${blueprint.name}. Companies are grouped from the services currently visible in this event workspace.`}
            icon="People"
            title="Providers"
          >
            <div className="mb-4 flex justify-end">
              <Button type="button" variant="outline">
                <Icon name="Plus" size={16} />
                Provider
              </Button>
            </div>
            <div className="grid gap-3">
              {providerRows.map((row) => (
                <div
                  className="grid gap-3 rounded-lg border bg-card p-4 md:grid-cols-[1fr_auto_auto]"
                  key={row.provider}
                >
                  <div className="min-w-0">
                    <FallbackValue
                      className="text-sm"
                      isFallback={blueprint.fallbackFields.includes('services')}
                    >
                      {row.provider}
                    </FallbackValue>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {row.activeServices} active services
                    </p>
                  </div>
                  <Badge
                    variant={row.blockedServices > 0 ? 'danger' : 'success'}
                  >
                    {row.blockedServices} blocked
                  </Badge>
                  <Button type="button" variant="ghost">
                    <Icon name="ChevronRight" size={16} />
                  </Button>
                </div>
              ))}
            </div>
          </InsightPanel>
        );
      }}
    </EventWorkspaceShell>
  );
}
