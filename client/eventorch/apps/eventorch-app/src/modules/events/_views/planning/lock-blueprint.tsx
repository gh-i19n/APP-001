'use client';

import { Button } from '@eventorch/ui/components/button';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { EventContextSidebar } from '../../components/event-context-sidebar';
import { useChangeEventStatusMutation } from '../../hooks/use-planner-event';
import { mockBlueprintService } from '../../services/mock-blueprint.service';
import { calculateReadiness, countByStatus } from '../orchestration-dashboard/helpers';
import { useParams, useRouter } from 'next/navigation';

export function LockBlueprintView() {
  const params = useParams<{ eventId: string }>();
  const router = useRouter();
  const eventId = params.eventId;
  const changeStatus = useChangeEventStatusMutation();
  const reviewItems = mockBlueprintService.getReviewItems();
  const allPassed = reviewItems.every((i) => i.passed);

  return (
    <EventWorkspaceShell activePrimary="events" activeStage="PLANNING">
      {({ blueprint }) => {
        const readiness = calculateReadiness(blueprint);
        const blocked = Math.max(blueprint.blockedServices, countByStatus(blueprint.services, 'BLOCKED'));
        const assigned = countByStatus(blueprint.services, 'ASSIGNED');
        const unassigned = countByStatus(blueprint.services, 'NOT_ASSIGNED');

        return (
          <div className="flex min-w-0 flex-1">
            <EventContextSidebar
              blueprint={blueprint}
              eventId={eventId}
              isLocking={changeStatus.isPending}
              onLock={() =>
                allPassed &&
                changeStatus.mutate(
                  {
                    eventId: blueprint.id,
                    newStatus: 'COORDINATION',
                    reason: 'Planner locked the blueprint.',
                  },
                  { onSuccess: () => router.push(`/events/${eventId}/planning`) }
                )
              }
              reviewAllPassed={allPassed}
            />
            <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8">
              <div className="mx-auto max-w-3xl space-y-5">
                <div>
                  <h1 className="text-2xl font-semibold text-foreground">Lock Blueprint</h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Finalize the blueprint and advance to Coordination.
                  </p>
                </div>

                {/* Status summary */}
                <div className="grid gap-3 sm:grid-cols-3">
                  <Card className="rounded-lg border py-0 shadow-sm">
                    <CardContent className="p-4">
                      <p className="text-xs font-semibold uppercase text-muted-foreground">Services</p>
                      <p className="mt-1 text-2xl font-semibold">{blueprint.totalServices}</p>
                      <p className="text-xs text-muted-foreground">{assigned} assigned · {unassigned} unassigned</p>
                    </CardContent>
                  </Card>
                  <Card className="rounded-lg border py-0 shadow-sm">
                    <CardContent className="p-4">
                      <p className="text-xs font-semibold uppercase text-muted-foreground">Readiness</p>
                      <p className="mt-1 text-2xl font-semibold">{readiness}%</p>
                      <p className="text-xs text-muted-foreground">{blocked} blocked</p>
                    </CardContent>
                  </Card>
                  <Card className="rounded-lg border py-0 shadow-sm">
                    <CardContent className="p-4">
                      <p className="text-xs font-semibold uppercase text-muted-foreground">Review</p>
                      <p className="mt-1 text-2xl font-semibold">
                        {reviewItems.filter((i) => i.passed).length}/{reviewItems.length}
                      </p>
                      <p className="text-xs text-muted-foreground">checks passed</p>
                    </CardContent>
                  </Card>
                </div>

                {/* What locking means */}
                <Card className="rounded-lg border py-0 shadow-sm">
                  <CardContent className="p-4">
                    <h2 className="mb-3 text-sm font-semibold">What locking means</h2>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li className="flex items-start gap-2">
                        <Icon className="mt-0.5 shrink-0 text-warning" name="AlertTriangle" size={16} />
                        <span><strong className="text-foreground">Blueprint becomes read-only for structural changes.</strong> You cannot add or remove services after locking.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Icon className="mt-0.5 shrink-0" name="CheckCircle2" size={16} />
                        <span>Provider assignments, status transitions, and notes remain editable.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Icon className="mt-0.5 shrink-0" name="CheckCircle2" size={16} />
                        <span>The event advances to <strong className="text-foreground">Coordination</strong> stage. All coordination tools become available.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Icon className="mt-0.5 shrink-0 text-danger" name="AlertTriangle" size={16} />
                        <span><strong className="text-foreground">This action cannot be undone.</strong> Reverting to Planning requires admin intervention.</span>
                      </li>
                    </ul>
                  </CardContent>
                </Card>

                {/* Warning if not passed */}
                {!allPassed ? (
                  <div className="flex items-center gap-2 rounded-lg border border-warning-100 bg-warning-50 px-4 py-2 text-sm text-warning">
                    <Icon name="AlertTriangle" size={16} />
                    The blueprint review has {reviewItems.length - reviewItems.filter((i) => i.passed).length} failing checks. Complete the review before locking.
                  </div>
                ) : null}

                {/* Lock button */}
                <div className="flex justify-between">
                  <Button onClick={() => router.back()} variant="outline">
                    Cancel
                  </Button>
                  <Button
                    disabled={!allPassed || changeStatus.isPending}
                    onClick={() =>
                      changeStatus.mutate(
                        {
                          eventId: blueprint.id,
                          newStatus: 'COORDINATION',
                          reason: 'Planner locked the blueprint.',
                        },
                        { onSuccess: () => router.push(`/events/${eventId}/planning`) }
                      )
                    }
                    variant="primary"
                  >
                    <Icon name="CheckCircle2" size={16} />
                    {changeStatus.isPending ? 'Locking…' : 'Lock Blueprint'}
                  </Button>
                </div>
              </div>
            </main>
          </div>
        );
      }}
    </EventWorkspaceShell>
  );
}
