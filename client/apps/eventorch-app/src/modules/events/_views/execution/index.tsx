'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { InsightPanel } from '../../components/insight-panel';
import { ServiceCard } from '../../components/service-card';
import { useParams } from 'next/navigation';

export function ExecutionView() {
  const params = useParams<{ eventId?: string }>();

  return (
    <EventWorkspaceShell activeStage="EXECUTION" eventId={params.eventId}>
      {({ blueprint }) => {
        const liveServices = blueprint.services.filter(
          (service) =>
            service.status === 'IN_PROGRESS' ||
            service.status === 'BLOCKED' ||
            service.timing === 'EVENT_DAY' ||
            service.timing === 'HYBRID'
        );
        const completedServices = blueprint.services.filter(
          (service) => service.status === 'COMPLETED'
        );

        return (
          <InsightPanel
            description={`Live runtime view for ${blueprint.name}. Event-day and hybrid services stay visible first so the planner can scan current operations quickly.`}
            icon="Element3"
            title="Execution"
          >
            <div className="mb-4 flex flex-wrap gap-2">
              <Badge variant="primary">{liveServices.length} live-track</Badge>
              <Badge variant="success">
                {completedServices.length} completed
              </Badge>
              <Badge
                variant={blueprint.blockedServices > 0 ? 'danger' : 'info'}
              >
                {blueprint.blockedServices} blocked
              </Badge>
            </div>
            <div className="grid gap-3 xl:grid-cols-3">
              {liveServices.map((service) => (
                <ServiceCard key={service.id} service={service} />
              ))}
            </div>
          </InsightPanel>
        );
      }}
    </EventWorkspaceShell>
  );
}
