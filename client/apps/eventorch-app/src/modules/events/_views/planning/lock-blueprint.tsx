'use client';

import { Button } from '@eventorch/ui/components/button';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { useChangeEventStatusMutation } from '../../hooks/use-planner-event';
import { useServicesByEvent } from '../../hooks/use-planning-services';
import { useReviewItems } from '../../hooks/use-planning-data';
import { useParams, useRouter } from 'next/navigation';

export function LockBlueprintView() {
  const params = useParams<{ eventId: string }>();
  const router = useRouter();
  const eventId = params.eventId;
  const changeStatus = useChangeEventStatusMutation();
  const { data: reviewItems } = useReviewItems(eventId);
  const { data: services } = useServicesByEvent(eventId);

  const items = reviewItems ?? [];
  const allPassed = items.length > 0 && items.every((i) => i.passed);
  const serviceList = services ?? [];

  return (
    <EventWorkspaceShell activeStage="PLANNING" eventId={eventId}>
      {({ blueprint }) => {
        const blocked = Math.max(blueprint.blockedServices, serviceList.filter((s) => s.status === 'BLOCKED').length);
        const unassigned = serviceList.filter((s) => s.status === 'NOT_ASSIGNED').length;

        return (
              <div className="mx-auto max-w-3xl space-y-5">
                <div>
                  <h1 className="text-2xl font-semibold text-foreground">Lock Blueprint</h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Finalize the blueprint and advance to Coordination.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <Card className="rounded-lg border py-0 shadow-sm">
                    <CardContent className="p-4">
                      <p className="text-xs text-muted-foreground">Review status</p>
                      <p className={`text-2xl font-semibold ${allPassed ? 'text-success' : 'text-danger'}`}>
                        {allPassed ? 'Ready' : 'Not ready'}
                      </p>
                    </CardContent>
                  </Card>
                  <Card className="rounded-lg border py-0 shadow-sm">
                    <CardContent className="p-4">
                      <p className="text-xs text-muted-foreground">Blocked</p>
                      <p className={`text-2xl font-semibold ${blocked > 0 ? 'text-danger' : ''}`}>
                        {blocked}
                      </p>
                    </CardContent>
                  </Card>
                  <Card className="rounded-lg border py-0 shadow-sm">
                    <CardContent className="p-4">
                      <p className="text-xs text-muted-foreground">Unassigned</p>
                      <p className={`text-2xl font-semibold ${unassigned > 0 ? 'text-warning' : ''}`}>
                        {unassigned}
                      </p>
                    </CardContent>
                  </Card>
                </div>

                <div className="rounded-lg border p-6">
                  <h2 className="text-lg font-semibold">Pre-lock checklist</h2>
                  <ul className="mt-4 space-y-3">
                    <li className="flex items-center gap-2 text-sm">
                      <Icon name={allPassed ? 'CheckCircle2' : 'AlertCircle'} size={16} className={allPassed ? 'text-success' : 'text-danger'} />
                      All review items passed
                    </li>
                    <li className="flex items-center gap-2 text-sm">
                      <Icon name={blocked === 0 ? 'CheckCircle2' : 'AlertCircle'} size={16} className={blocked === 0 ? 'text-success' : 'text-danger'} />
                      No blocked services
                    </li>
                    <li className="flex items-center gap-2 text-sm">
                      <Icon name={unassigned === 0 ? 'CheckCircle2' : 'AlertCircle'} size={16} className={unassigned === 0 ? 'text-success' : 'text-warning'} />
                      All services have providers
                    </li>
                  </ul>
                </div>

                <div className="flex justify-end">
                  <Button
                    variant="primary"
                    disabled={!allPassed || changeStatus.isPending}
                    onClick={() =>
                      changeStatus.mutate(
                        { eventId, newStatus: 'COORDINATION' },
                        { onSuccess: () => router.push(`/events/${eventId}/coordination`) },
                      )
                    }
                  >
                    <Icon name="CheckCircle2" size={16} />
                    {changeStatus.isPending ? 'Locking…' : 'Lock blueprint'}
                  </Button>
                </div>
              </div>
        );
      }}
    </EventWorkspaceShell>
  );
}
