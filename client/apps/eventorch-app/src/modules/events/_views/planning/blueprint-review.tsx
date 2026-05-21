'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { Progress } from '@eventorch/ui/components/progress';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { useReviewItems } from '../../hooks/use-planning-data';
import Link from 'next/link';
import { useParams } from 'next/navigation';

export function BlueprintReviewView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const { data: reviewItems, isLoading, isError } = useReviewItems(eventId);

  const items = reviewItems ?? [];
  const passedCount = items.filter((i) => i.passed).length;
  const allPassed = items.length > 0 && items.every((i) => i.passed);

  return (
    <EventWorkspaceShell activeStage="PLANNING" eventId={eventId}>
      {() => (
            <div className="space-y-5 max-w-7xl mx-auto">
              <div>
                <h1 className="text-2xl font-semibold text-foreground">Blueprint review</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Pre-lock audit. All items must pass before the blueprint can be locked.
                </p>
              </div>

              {isLoading && (
                <p className="py-8 text-center text-sm text-muted-foreground">Loading review…</p>
              )}

              {isError && (
                <p className="py-8 text-center text-sm text-danger">Failed to load review items.</p>
              )}

              {!isLoading && !isError && (
                <>
                  <Card className="rounded-lg border py-0 shadow-sm">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-semibold">
                            {allPassed ? 'All checks passed' : `${items.length - passedCount} items need attention`}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {passedCount} of {items.length} checks passed
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-2xl font-semibold">
                            {items.length > 0 ? Math.round((passedCount / items.length) * 100) : 0}%
                          </p>
                        </div>
                      </div>
                      <Progress value={items.length > 0 ? (passedCount / items.length) * 100 : 0} className="mt-3" />
                    </CardContent>
                  </Card>

                  <div className="grid gap-3">
                    {items.map((item) => (
                      <Card key={item.id} className="rounded-lg border py-0 shadow-sm">
                        <CardContent className="flex items-center justify-between p-4">
                          <div>
                            <p className="text-sm font-medium">{item.label}</p>
                            <p className="text-xs text-muted-foreground">{item.detail}</p>
                          </div>
                          <Badge variant={item.passed ? 'success' : 'outline'}>
                            {item.passed ? 'Pass' : 'Fail'}
                          </Badge>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  <div className="flex justify-end">
                    {allPassed ? (
                      <Button asChild variant="primary">
                        <Link href={`/events/${eventId}/planning/lock`}>
                          <Icon name="CheckCircle2" size={16} />
                          Continue to lock
                        </Link>
                      </Button>
                    ) : (
                      <Button disabled variant="primary">
                        <Icon name="CheckCircle2" size={16} />
                        Continue to lock
                      </Button>
                    )}
                  </div>
                </>
              )}
            </div>
      )}
    </EventWorkspaceShell>
  );
}
