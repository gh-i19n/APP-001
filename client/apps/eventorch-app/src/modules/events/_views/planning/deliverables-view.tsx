'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { useServicesByEvent } from '../../hooks/use-planning-services';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { DeliverableStatus } from '../../types/orchestration';
import type { DeliverableApiItem } from '../../services/services.service';

const statusVariant: Record<DeliverableStatus, 'success' | 'info' | 'outline' | 'danger'> = {
  COMPLETED: 'success',
  IN_PROGRESS: 'info',
  NOT_STARTED: 'outline',
  BLOCKED: 'danger',
};

const statusLabel: Record<DeliverableStatus, string> = {
  COMPLETED: 'Done',
  IN_PROGRESS: 'In progress',
  NOT_STARTED: 'Pending',
  BLOCKED: 'Blocked',
};

interface DisplayDeliverable {
  readonly id: string;
  readonly description: string;
  readonly status: DeliverableStatus;
  readonly dueDate: string | null;
  readonly serviceId: string;
  readonly serviceName: string;
}

export function DeliverablesView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const { data: services, isLoading, isError } = useServicesByEvent(eventId);

  const deliverables: DisplayDeliverable[] = (services ?? []).flatMap((s) =>
    (s.deliverables ?? []).map((d: DeliverableApiItem) => ({
      id: d.id,
      description: d.description,
      status: d.status as DeliverableStatus,
      dueDate: d.dueDate,
      serviceId: s.id,
      serviceName: s.name,
    })),
  );

  const completed = deliverables.filter((d) => d.status === 'COMPLETED').length;
  const missing = deliverables.filter((d) => d.status === 'NOT_STARTED' || d.status === 'BLOCKED').length;

  return (
    <EventWorkspaceShell activeStage="PLANNING" eventId={eventId}>
      {() => (
            <div className="space-y-5 max-w-7xl mx-auto">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-semibold text-foreground">Deliverables</h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {deliverables.length} items · {completed} done · {missing} pending
                  </p>
                </div>
              </div>

              {isLoading && (
                <p className="py-8 text-center text-sm text-muted-foreground">Loading deliverables…</p>
              )}

              {isError && (
                <p className="py-8 text-center text-sm text-danger">Failed to load deliverables.</p>
              )}

              {!isLoading && !isError && deliverables.length === 0 && (
                <p className="py-8 text-center text-sm text-muted-foreground">No deliverables defined yet.</p>
              )}

              {!isLoading && !isError && (
                <div className="grid gap-3">
                  {deliverables.map((d) => (
                    <Card key={d.id} className="rounded-lg border py-0 shadow-sm">
                      <CardContent className="flex items-center justify-between p-4">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">{d.description}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            <Link href={`/events/${eventId}/planning/services/${d.serviceId}`} className="hover:underline">
                              {d.serviceName}
                            </Link>
                            {d.dueDate && ` · Due ${d.dueDate}`}
                          </p>
                        </div>
                        <Badge variant={statusVariant[d.status]}>
                          {statusLabel[d.status]}
                        </Badge>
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
