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
import type { PlanningRisk, RiskSeverity } from '../../types/orchestration';

const severityVariant: Record<RiskSeverity, 'danger' | 'warning' | 'info'> = {
  critical: 'danger',
  high: 'danger',
  medium: 'warning',
  low: 'info',
};

const categoryLabels: Record<string, string> = {
  unassigned: 'Unassigned services',
  dependency_gap: 'Dependency gaps',
  budget_gap: 'Budget gaps',
  blocked_service: 'Blocked services',
  missing_provider: 'Missing providers',
};

export function RisksView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const changeStatus = useChangeEventStatusMutation();
  const risks = mockBlueprintService.getRisks();
  const services = mockBlueprintService.getServices();
  const criticalHighCount = risks.filter((r) => r.severity === 'critical' || r.severity === 'high').length;

  // Group by category
  const groupedRisks = risks.reduce(
    (acc, risk) => {
      if (!acc[risk.category]) acc[risk.category] = [];
      acc[risk.category].push(risk);
      return acc;
    },
    {} as Record<string, PlanningRisk[]>
  );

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
                <h1 className="text-2xl font-semibold text-foreground">Planning risks</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {risks.length} identified · {criticalHighCount} need immediate attention
                </p>
              </div>

              {Object.entries(groupedRisks).map(([category, categoryRisks]) => (
                <Card className="rounded-lg border py-0 shadow-sm" key={category}>
                  <CardContent className="p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-foreground">
                        {categoryLabels[category] ?? category}
                      </h2>
                      <Badge variant={categoryRisks.some((r) => r.severity === 'high' || r.severity === 'critical') ? 'danger' : 'warning'}>
                        {categoryRisks.length}
                      </Badge>
                    </div>
                    <div className="grid gap-3">
                      {categoryRisks.map((risk) => (
                        <div
                          className={`rounded-lg border p-4 ${
                            risk.severity === 'critical' || risk.severity === 'high'
                              ? 'border-danger-100 bg-danger-50'
                              : 'border-border bg-card'
                          }`}
                          key={risk.id}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <Badge variant={severityVariant[risk.severity]}>
                                  {risk.severity}
                                </Badge>
                                <p className="text-sm font-medium text-foreground">
                                  {risk.description}
                                </p>
                              </div>
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <span className="text-xs text-muted-foreground">Affects:</span>
                                {risk.relatedServiceIds.map((sid) => {
                                  const svc = services.find((s) => s.id === sid);
                                  return svc ? (
                                    <Link
                                      className="text-xs text-info hover:underline"
                                      href={`/events/${eventId}/planning/services/${sid}`}
                                      key={sid}
                                    >
                                      {svc.name}
                                    </Link>
                                  ) : null;
                                })}
                              </div>
                            </div>
                          </div>
                          <div className="mt-3 flex items-start gap-2 rounded bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                            <Icon className="shrink-0 text-warning" name="AlertTriangle" size={16} />
                            <span>Suggestion: {risk.suggestedAction}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}

              <div className="flex items-center gap-2 rounded-lg border border-warning-100 bg-warning-50 px-4 py-2 text-sm text-warning">
                <Icon name="AlertTriangle" size={16} />
                Mock data · Backend risk API not yet available.
              </div>
            </div>
          </main>
        </div>
      )}
    </EventWorkspaceShell>
  );
}
