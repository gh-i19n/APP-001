'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@eventorch/ui/components/card';
import type { PlanningServiceGraph } from '../../types/corporate-planning';

interface PlanningServiceGraphPanelProps {
  readonly graph: PlanningServiceGraph;
}

export function PlanningServiceGraphPanel({ graph }: PlanningServiceGraphPanelProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Planning service graph</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {graph.nodes.map((service) => (
          <div className="rounded-lg border border-border p-3" key={service.id}>
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-foreground">{service.label}</p>
              <Badge variant={service.status === 'REQUIRED' ? 'info' : 'outline'}>
                {service.status.replaceAll('_', ' ')}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{service.category}</p>
            {service.description ? (
              <p className="mt-2 text-xs text-muted-foreground">{service.description}</p>
            ) : null}
            {service.riskIfMissing ? (
              <p className="mt-2 text-xs text-destructive">{service.riskIfMissing}</p>
            ) : null}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
