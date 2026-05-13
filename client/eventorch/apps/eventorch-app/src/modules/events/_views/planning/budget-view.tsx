'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import { EventContextSidebar } from '../../components/event-context-sidebar';
import { useChangeEventStatusMutation } from '../../hooks/use-planner-event';
import { mockBlueprintService } from '../../services/mock-blueprint.service';
import { formatCurrency } from '../orchestration-dashboard/helpers';
import { useParams } from 'next/navigation';

export function BudgetView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const changeStatus = useChangeEventStatusMutation();
  const lines = mockBlueprintService.getBudgetLines();
  const totalPlanned = lines.reduce((sum, l) => sum + l.planned, 0);
  const totalActual = lines.reduce((sum, l) => sum + l.actual, 0);
  const totalVariance = lines.reduce((sum, l) => sum + l.variance, 0);
  const unbudgetedCount = lines.filter((l) => l.planned === 0).length;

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
              <div>
                <h1 className="text-2xl font-semibold text-foreground">Budget</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatCurrency(blueprint.plannedSpend)} planned · {formatCurrency(blueprint.budget)} total budget
                </p>
              </div>

              {unbudgetedCount > 0 ? (
                <div className="flex items-center gap-2 rounded-lg border border-warning-100 bg-warning-50 px-4 py-2 text-sm text-warning">
                  <Icon name="AlertTriangle" size={16} />
                  {unbudgetedCount} {unbudgetedCount === 1 ? 'service has' : 'services have'} no budget allocated.
                </div>
              ) : null}

              {/* Summary */}
              <div className="grid gap-3 sm:grid-cols-3">
                <Card className="rounded-lg border py-0 shadow-sm">
                  <CardContent className="p-4">
                    <p className="text-xs font-semibold uppercase text-muted-foreground">Planned spend</p>
                    <p className="mt-1 text-2xl font-semibold text-foreground">{formatCurrency(totalPlanned)}</p>
                  </CardContent>
                </Card>
                <Card className="rounded-lg border py-0 shadow-sm">
                  <CardContent className="p-4">
                    <p className="text-xs font-semibold uppercase text-muted-foreground">Actual to-date</p>
                    <p className="mt-1 text-2xl font-semibold text-foreground">{formatCurrency(totalActual)}</p>
                  </CardContent>
                </Card>
                <Card className="rounded-lg border py-0 shadow-sm">
                  <CardContent className="p-4">
                    <p className="text-xs font-semibold uppercase text-muted-foreground">Remaining</p>
                    <p className="mt-1 text-2xl font-semibold text-foreground">
                      {formatCurrency(blueprint.budget - totalPlanned)}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Lines */}
              <Card className="rounded-lg border py-0 shadow-sm">
                <CardContent className="p-0">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="px-4 py-3 text-left font-semibold">Service</th>
                        <th className="px-4 py-3 text-right font-semibold">Planned</th>
                        <th className="px-4 py-3 text-right font-semibold">Actual</th>
                        <th className="px-4 py-3 text-right font-semibold">Variance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map((line) => (
                        <tr className="border-b last:border-0 hover:bg-muted/30" key={line.serviceId}>
                          <td className="px-4 py-3 font-medium">{line.serviceName}</td>
                          <td className="px-4 py-3 text-right">
                            {line.planned === 0 ? (
                              <Badge variant="warning">TBD</Badge>
                            ) : (
                              formatCurrency(line.planned)
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {formatCurrency(line.actual)}
                          </td>
                          <td className={`px-4 py-3 text-right ${line.variance < 0 ? 'text-danger' : line.variance > 0 ? 'text-success' : 'text-muted-foreground'}`}>
                            {line.variance === 0 ? '—' : formatCurrency(line.variance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t bg-muted/30 font-semibold">
                        <td className="px-4 py-3">Total</td>
                        <td className="px-4 py-3 text-right">{formatCurrency(totalPlanned)}</td>
                        <td className="px-4 py-3 text-right">{formatCurrency(totalActual)}</td>
                        <td className={`px-4 py-3 text-right ${totalVariance < 0 ? 'text-danger' : ''}`}>
                          {formatCurrency(totalVariance)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </CardContent>
              </Card>

              <div className="flex items-center gap-2 rounded-lg border border-warning-100 bg-warning-50 px-4 py-2 text-sm text-warning">
                <Icon name="AlertTriangle" size={16} />
                Mock data · Backend budget API not yet available.
              </div>
            </div>
          </main>
        </div>
      )}
    </EventWorkspaceShell>
  );
}
