'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { EventContextSidebar } from '../../components/event-context-sidebar';
import { useChangeEventStatusMutation } from '../../hooks/use-planner-event';
import { mockBlueprintService } from '../../services/mock-blueprint.service';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { DeliverableStatus } from '../../types/orchestration';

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

export function DeliverablesView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const changeStatus = useChangeEventStatusMutation();
  const deliverables = mockBlueprintService.getDeliverables();
  const services = mockBlueprintService.getServices();
  const completed = deliverables.filter((d) => d.status === 'COMPLETED').length;
  const missing = deliverables.filter((d) => d.status === 'NOT_STARTED' || d.status === 'BLOCKED').length;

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
                  <h1 className="text-2xl font-semibold text-foreground">Deliverables</h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {deliverables.length} items · {completed} completed · {missing} pending
                  </p>
                </div>
                <Badge variant={missing > 0 ? 'warning' : 'success'}>
                  {completed}/{deliverables.length} done
                </Badge>
              </div>

              {missing > 0 ? (
                <div className="flex items-center gap-2 rounded-lg border border-warning-100 bg-warning-50 px-4 py-2 text-sm text-warning">
                  <Icon name="AlertTriangle" size={16} />
                  {missing} {missing === 1 ? 'item' : 'items'} still pending. Complete all deliverables before locking the blueprint.
                </div>
              ) : null}

              <Card className="rounded-lg border py-0 shadow-sm">
                <CardContent className="p-0">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="px-4 py-3 text-left font-semibold">Deliverable</th>
                        <th className="px-4 py-3 text-left font-semibold">Status</th>
                        <th className="px-4 py-3 text-left font-semibold">Due</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deliverables.map((d) => {
                        const owningServices = services.filter((s) =>
                          s.deliverables.some((sd) => sd.id === d.id)
                        );
                        return (
                          <tr className="border-b last:border-0 hover:bg-muted/30" key={d.id}>
                            <td className="px-4 py-3">
                              <div className="font-medium">{d.description}</div>
                              <div className="mt-0.5 text-xs text-muted-foreground">
                                {owningServices.length > 0
                                  ? owningServices.map((s) => (
                                      <Link
                                        className="hover:underline"
                                        href={`/events/${eventId}/planning/services/${s.id}`}
                                        key={s.id}
                                      >
                                        {s.name}
                                      </Link>
                                    )).reduce((prev, curr) => <>{prev}, {curr}</>)
                                  : 'No owning service'}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant={statusVariant[d.status]}>
                                {statusLabel[d.status]}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {d.dueDate
                                ? new Date(d.dueDate).toLocaleDateString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                  })
                                : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </CardContent>
              </Card>

              <div className="flex items-center gap-2 rounded-lg border border-warning-100 bg-warning-50 px-4 py-2 text-sm text-warning">
                <Icon name="AlertTriangle" size={16} />
                Mock data · Backend deliverables API not yet available.
              </div>
            </div>
          </main>
        </div>
      )}
    </EventWorkspaceShell>
  );
}
