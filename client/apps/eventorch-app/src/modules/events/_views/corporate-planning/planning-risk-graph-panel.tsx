'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@eventorch/ui/components/card';
import type { PlanningRiskGraph } from '../../types/corporate-planning';

interface PlanningRiskGraphPanelProps {
  readonly graph: PlanningRiskGraph;
}

export function PlanningRiskGraphPanel({ graph }: PlanningRiskGraphPanelProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Planning risk graph</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {graph.nodes.map((risk) => (
          <div className="rounded-lg border border-border p-3" key={risk.id}>
            <p className="text-sm font-medium text-foreground">{risk.risk}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge variant="outline">Likelihood {risk.likelihood}</Badge>
              <Badge variant="outline">Impact {risk.impact}</Badge>
              {risk.linkedServiceIds.length > 0 ? (
                <Badge variant="outline">
                  {risk.linkedServiceIds.length} linked services
                </Badge>
              ) : null}
            </div>
            {risk.mitigation ? (
              <p className="mt-2 text-xs text-muted-foreground">{risk.mitigation}</p>
            ) : null}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
