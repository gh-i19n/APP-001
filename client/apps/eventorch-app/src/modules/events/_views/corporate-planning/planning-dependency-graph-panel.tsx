'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@eventorch/ui/components/card';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import type { PlanningDependencyGraph } from '../../types/corporate-planning';

interface PlanningDependencyGraphPanelProps {
  readonly graph: PlanningDependencyGraph;
}

export function PlanningDependencyGraphPanel({ graph }: PlanningDependencyGraphPanelProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="text-base">Planning dependency graph</CardTitle>
          <Badge variant={graph.valid ? 'success' : 'destructive'}>
            {graph.valid ? 'Valid' : 'Invalid'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {graph.issues.map((issue) => (
          <p className="text-sm text-destructive" key={issue}>{issue}</p>
        ))}
        {graph.edges.map((edge) => (
          <div className="rounded-lg border border-border p-3" key={edge.id}>
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <span className="min-w-0 truncate">{edge.fromNode}</span>
              <Icon className="shrink-0 text-muted-foreground" name="ChevronRight" size={16} />
              <span className="min-w-0 truncate">{edge.toNode}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge variant="outline">{edge.dependencyType}</Badge>
              <Badge variant="outline">{edge.criticality}</Badge>
            </div>
            {edge.reason ? (
              <p className="mt-2 text-xs text-muted-foreground">{edge.reason}</p>
            ) : null}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
