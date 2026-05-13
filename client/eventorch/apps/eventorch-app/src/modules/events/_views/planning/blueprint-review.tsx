'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { Progress } from '@eventorch/ui/components/progress';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { EventContextSidebar } from '../../components/event-context-sidebar';
import { useChangeEventStatusMutation } from '../../hooks/use-planner-event';
import { mockBlueprintService } from '../../services/mock-blueprint.service';
import { useParams, useRouter } from 'next/navigation';

export function BlueprintReviewView() {
  const params = useParams<{ eventId: string }>();
  const router = useRouter();
  const eventId = params.eventId;
  const changeStatus = useChangeEventStatusMutation();
  const reviewItems = mockBlueprintService.getReviewItems();
  const passedCount = reviewItems.filter((i) => i.passed).length;
  const allPassed = reviewItems.every((i) => i.passed);

  return (
    <EventWorkspaceShell activePrimary="events" activeStage="PLANNING">
      {({ blueprint }) => (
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
                  reason: 'Planner locked the blueprint from review.',
                },
                { onSuccess: () => router.push(`/events/${eventId}/planning`) }
              )
            }
            reviewAllPassed={allPassed}
          />
          <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl space-y-5">
              <div>
                <h1 className="text-2xl font-semibold text-foreground">Blueprint review</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Pre-lock audit. All items must pass before the blueprint can be locked.
                </p>
              </div>

              {/* Pass/fail summary */}
              <Card className="rounded-lg border py-0 shadow-sm">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold">
                        {allPassed ? 'All checks passed' : `${reviewItems.length - passedCount} items need attention`}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {passedCount} of {reviewItems.length} checks passed
                      </p>
                    </div>
                    <Badge variant={allPassed ? 'success' : 'warning'}>
                      {allPassed ? 'Ready to lock' : 'Incomplete'}
                    </Badge>
                  </div>
                  <Progress className="mt-3 h-2" value={(passedCount / reviewItems.length) * 100} />
                </CardContent>
              </Card>

              {/* Check items */}
              <Card className="rounded-lg border py-0 shadow-sm">
                <CardContent className="p-0">
                  <div className="divide-y">
                    {reviewItems.map((item) => (
                      <div className="flex items-start gap-3 px-4 py-3" key={item.id}>
                        <span
                          className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border text-xs ${
                            item.passed
                              ? 'border-success bg-success-50 text-success'
                              : 'border-danger bg-danger-50 text-danger'
                          }`}
                        >
                          {item.passed ? '✓' : '✗'}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground">{item.label}</p>
                          <p className="text-xs text-muted-foreground">{item.detail}</p>
                        </div>
                        <Badge variant={item.passed ? 'success' : 'danger'}>
                          {item.passed ? 'Pass' : 'Fail'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Lock CTA */}
              <div className="flex justify-end">
                <Button
                  disabled={!allPassed || changeStatus.isPending}
                  onClick={() =>
                    changeStatus.mutate({
                      eventId: blueprint.id,
                      newStatus: 'COORDINATION',
                      reason: 'Planner locked the blueprint from review.',
                    }, { onSuccess: () => router.push(`/events/${eventId}/planning`) })
                  }
                  variant="primary"
                >
                  <Icon name="CheckCircle2" size={16} />
                  {allPassed ? (changeStatus.isPending ? 'Locking…' : 'Lock Blueprint') : 'Resolve failed checks first'}
                </Button>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-warning-100 bg-warning-50 px-4 py-2 text-sm text-warning">
                <Icon name="AlertTriangle" size={16} />
                Mock data · Review criteria are based on mock blueprint state. Backend review API not yet available.
              </div>
            </div>
          </main>
        </div>
      )}
    </EventWorkspaceShell>
  );
}
