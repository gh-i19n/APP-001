'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { InsightPanel } from '../../components/insight-panel';
import { ServiceCard } from '../../components/service-card';
import { useParams } from 'next/navigation';

export { CoordinationServicesView } from './services-view';
export { CoordinationVendorsView } from './vendors-view';
export { CoordinationReadinessView } from './readiness-view';

export function CoordinationView() {
  const params = useParams<{ eventId?: string }>();

  return (
    <EventWorkspaceShell activeStage="COORDINATION" eventId={params.eventId}>
      {({ blueprint }) => {
        const blockedServices = blueprint.services.filter(
          (service) => service.status === 'BLOCKED'
        );
        const assignedServices = blueprint.services.filter(
          (service) =>
            service.status === 'ASSIGNED' || service.status === 'CONFIRMED'
        );

        return (
          <InsightPanel
            description={`Coordination heartbeat for ${blueprint.name}. This view tracks provider alignment, blockers, and readiness after the blueprint is locked.`}
            icon="Profile2User"
            title="Coordination"
          >
            <div className="grid gap-4 xl:grid-cols-2">
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-foreground">
                    Needs planner attention
                  </h2>
                  <Badge
                    variant={blockedServices.length > 0 ? 'danger' : 'success'}
                  >
                    {blockedServices.length} blocked
                  </Badge>
                </div>
                <div className="grid gap-3">
                  {(blockedServices.length
                    ? blockedServices
                    : assignedServices
                  ).map((service) => (
                    <ServiceCard key={service.id} service={service} />
                  ))}
                </div>
              </section>
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-foreground">
                    Provider alignment
                  </h2>
                  <Badge variant="info">{assignedServices.length} active</Badge>
                </div>
                <div className="grid gap-3">
                  {assignedServices.map((service) => (
                    <ServiceCard key={service.id} service={service} />
                  ))}
                </div>
              </section>
            </div>
          </InsightPanel>
        );
      }}
    </EventWorkspaceShell>
  );
}
