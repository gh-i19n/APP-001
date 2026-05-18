'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { useBudget } from '../../hooks/use-planning-data';
import { formatCurrency } from '../orchestration-dashboard/helpers';
import { useParams } from 'next/navigation';

export function BudgetView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const { data: budget, isLoading, isError } = useBudget(eventId);

  const lines = budget?.lines ?? [];
  const totalPlanned = budget?.totalPlanned ?? 0;
  const totalActual = budget?.totalActual ?? 0;
  const totalVariance = budget?.totalVariance ?? 0;
  const unbudgetedCount = lines.filter((l) => l.planned === 0).length;

  return (
    <EventWorkspaceShell activeStage="PLANNING" eventId={eventId}>
      {({ blueprint }) => (
            <div className="space-y-5 max-w-7xl mx-auto">
              <div>
                <h1 className="text-2xl font-semibold text-foreground">Budget</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatCurrency(blueprint.plannedSpend)} planned · {formatCurrency(blueprint.budget)} total budget
                </p>
              </div>

              {isLoading && (
                <p className="py-8 text-center text-sm text-muted-foreground">Loading budget…</p>
              )}

              {isError && (
                <p className="py-8 text-center text-sm text-danger">Failed to load budget.</p>
              )}

              {!isLoading && !isError && (
                <>
                  {unbudgetedCount > 0 ? (
                    <div className="flex items-center gap-2 rounded-lg border border-warning-100 bg-warning-50 px-4 py-2 text-sm text-warning">
                      <Icon name="AlertTriangle" size={16} />
                      {unbudgetedCount} {unbudgetedCount === 1 ? 'service has' : 'services have'} no budget allocated.
                    </div>
                  ) : null}

                  <div className="grid gap-3 sm:grid-cols-3">
                    <Card className="rounded-lg border py-0 shadow-sm">
                      <CardContent className="p-4">
                        <p className="text-xs text-muted-foreground">Planned</p>
                        <p className="text-2xl font-semibold">{formatCurrency(totalPlanned)}</p>
                      </CardContent>
                    </Card>
                    <Card className="rounded-lg border py-0 shadow-sm">
                      <CardContent className="p-4">
                        <p className="text-xs text-muted-foreground">Actual</p>
                        <p className="text-2xl font-semibold">{formatCurrency(totalActual)}</p>
                      </CardContent>
                    </Card>
                    <Card className="rounded-lg border py-0 shadow-sm">
                      <CardContent className="p-4">
                        <p className="text-xs text-muted-foreground">Variance</p>
                        <p className={`text-2xl font-semibold ${totalVariance < 0 ? 'text-danger' : totalVariance > 0 ? 'text-success' : ''}`}>
                          {totalVariance < 0 ? '-' : ''}{formatCurrency(Math.abs(totalVariance))}
                        </p>
                      </CardContent>
                    </Card>
                  </div>

                  {lines.length > 0 && (
                    <Card className="rounded-lg border py-0 shadow-sm">
                      <CardContent className="p-0">
                        <div className="divide-y">
                          {lines.map((line) => (
                            <div key={line.serviceId} className="flex items-center justify-between px-4 py-3">
                              <div>
                                <p className="text-sm font-medium">{line.serviceName}</p>
                              </div>
                              <div className="flex items-center gap-4 text-sm">
                                <span className="text-muted-foreground">{formatCurrency(line.planned)}</span>
                                <span>{formatCurrency(line.actual)}</span>
                                <Badge variant={line.variance < 0 ? 'danger' : line.variance > 0 ? 'success' : 'outline'}>
                                  {line.variance < 0 ? '-' : ''}{formatCurrency(Math.abs(line.variance))}
                                </Badge>
                              </div>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </>
              )}
            </div>
      )}
    </EventWorkspaceShell>
  );
}
