'use client';

import { useParams } from 'next/navigation';
import { Badge } from '@eventorch/ui/components/badge';
import { Button } from '@eventorch/ui/components/button';
import { Card, CardContent } from '@eventorch/ui/components/card';
import { Separator } from '@eventorch/ui/components/separator';
import { Skeleton } from '@eventorch/ui/components/skeleton';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { EventWorkspaceShell } from '../../components/event-workspace-shell';
import {
  useApprovePlanMutation,
  usePlanningDashboardSnapshotByEvent,
} from '../../hooks/use-corporate-plan';
import { PlanningDefinitionPanel } from './planning-definition-panel';
import { PlanningDependencyGraphPanel } from './planning-dependency-graph-panel';
import { PlanningReviewPanel } from './planning-review-panel';
import { PlanningRiskGraphPanel } from './planning-risk-graph-panel';
import { PlanningScoreCard } from './planning-score-card';
import { PlanningServiceGraphPanel } from './planning-service-graph-panel';
import { PlanningWorkstreamsPanel } from './planning-workstreams-panel';

export function CorporatePlanningDashboard() {
  const { eventId } = useParams<{ eventId: string }>();
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const approvePlan = useApprovePlanMutation();
  const snapshot = snapshotQuery.data;

  const handleApprove = async () => {
    if (!snapshot?.overview.planId) return;
    await approvePlan.mutateAsync(snapshot.overview.planId);
    await snapshotQuery.refetch();
  };

  return (
    <EventWorkspaceShell activeStage="PLANNING" eventId={eventId}>
      {() => {
        if (snapshotQuery.isLoading) return <CorporatePlanningSkeleton />;
        if (snapshotQuery.isError || !snapshot) return <CorporatePlanningError />;

        const isApproved = snapshot.overview.status === 'PLANNING_APPROVED';
        const canApprove = snapshot.definitionOfDone.canApprove && !isApproved;

        return (
          <div className="mx-auto max-w-6xl space-y-6 px-6 py-8">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info">Planning</Badge>
                <Badge variant={isApproved ? 'success' : 'outline'}>
                  {snapshot.overview.status.replaceAll('_', ' ')}
                </Badge>
                {snapshot.overview.primarySubtype ? (
                  <Badge variant="outline">{snapshot.overview.primarySubtype.replaceAll('_', ' ')}</Badge>
                ) : null}
              </div>
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0 space-y-2">
                  <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                    {snapshot.overview.eventName ?? 'Corporate event plan'}
                  </h1>
                  {snapshot.overview.eventSummary ? (
                    <p className="max-w-3xl text-sm text-muted-foreground">
                      {snapshot.overview.eventSummary}
                    </p>
                  ) : null}
                </div>
                <Button
                  disabled={!canApprove || approvePlan.isPending}
                  onClick={handleApprove}
                  size="sm"
                >
                  <Icon name="CheckCircle" size={16} />
                  {approvePlan.isPending ? 'Approving' : isApproved ? 'Approved' : 'Approve plan'}
                </Button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <PlanningScoreCard label="Planning" score={snapshot.readiness.planning} />
              <PlanningScoreCard label="Coordination" score={snapshot.readiness.coordination} />
              <PlanningScoreCard label="Execution" score={snapshot.readiness.execution} />
            </div>

            {snapshot.overview.objectives.length > 0 || snapshot.overview.audienceProfile ? (
              <Card>
                <CardContent className="space-y-3 py-5">
                  {snapshot.overview.audienceProfile ? (
                    <div>
                      <p className="text-xs font-medium uppercase text-muted-foreground">Audience</p>
                      <p className="mt-1 text-sm text-foreground">{snapshot.overview.audienceProfile}</p>
                    </div>
                  ) : null}
                  {snapshot.overview.objectives.length > 0 ? (
                    <div>
                      <p className="text-xs font-medium uppercase text-muted-foreground">Objectives</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {snapshot.overview.objectives.map((objective) => (
                          <Badge key={objective} variant="outline">{objective}</Badge>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ) : null}

            <PlanningDefinitionPanel definition={snapshot.definitionOfDone} />
            <PlanningReviewPanel
              assumptions={snapshot.assumptions}
              missingFields={snapshot.missingFields}
            />
            <PlanningWorkstreamsPanel workstreams={snapshot.workstreams} />
            <PlanningServiceGraphPanel graph={snapshot.serviceGraph} />

            <div className="grid gap-4 xl:grid-cols-2">
              <PlanningDependencyGraphPanel graph={snapshot.dependencyGraph} />
              <PlanningRiskGraphPanel graph={snapshot.riskGraph} />
            </div>

            <Separator />
          </div>
        );
      }}
    </EventWorkspaceShell>
  );
}

function CorporatePlanningSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-8">
      <Skeleton className="h-8 w-72" />
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}

function CorporatePlanningError() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <Card className="border-destructive">
        <CardContent className="flex items-center gap-3 py-5">
          <Icon className="text-destructive" name="AlertTriangle" size={18} />
          <p className="text-sm text-destructive">
            No generated corporate planning snapshot is linked to this event.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
