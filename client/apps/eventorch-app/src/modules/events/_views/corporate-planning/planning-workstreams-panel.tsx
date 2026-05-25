'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@eventorch/ui/components/card';
import type { PlanningWorkstreamNode } from '../../types/corporate-planning';

interface PlanningWorkstreamsPanelProps {
  readonly workstreams: readonly PlanningWorkstreamNode[];
}

export function PlanningWorkstreamsPanel({ workstreams }: PlanningWorkstreamsPanelProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Workstreams</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2">
        {workstreams.map((workstream) => (
          <div className="rounded-lg border border-border p-3" key={workstream.id}>
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-foreground">{workstream.name}</p>
              <div className="flex shrink-0 flex-wrap justify-end gap-2">
                <Badge variant="outline">{workstream.priority}</Badge>
                <Badge variant="outline">{workstream.serviceIds.length} services</Badge>
              </div>
            </div>
            {workstream.description ? (
              <p className="mt-2 text-xs text-muted-foreground">{workstream.description}</p>
            ) : null}
            {workstream.ownerRole ? (
              <p className="mt-2 text-xs text-muted-foreground">{workstream.ownerRole}</p>
            ) : null}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
