'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@eventorch/ui/components/card';
import type {
  PlanningAssumptionItem,
  PlanningMissingFieldItem,
} from '../../types/corporate-planning';

interface PlanningReviewPanelProps {
  readonly missingFields: readonly PlanningMissingFieldItem[];
  readonly assumptions: readonly PlanningAssumptionItem[];
}

export function PlanningReviewPanel({ missingFields, assumptions }: PlanningReviewPanelProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Missing planning fields</CardTitle>
        </CardHeader>
        <CardContent className="max-h-[22rem] space-y-3 overflow-y-auto pr-2">
          {missingFields.length > 0 ? missingFields.map((field) => (
            <div className="rounded-lg border border-border p-3" key={field.id}>
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium text-foreground">{field.fieldPath}</p>
                <Badge variant={field.status === 'OPEN' ? 'warning' : 'outline'}>
                  {field.status}
                </Badge>
              </div>
              {field.question ? (
                <p className="mt-2 text-xs text-muted-foreground">{field.question}</p>
              ) : null}
              {field.linkedServiceIds.length > 0 ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  {field.linkedServiceIds.length} linked services
                </p>
              ) : null}
            </div>
          )) : (
            <p className="text-sm text-muted-foreground">No missing Planning Phase fields.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Planner assumptions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {assumptions.length > 0 ? assumptions.map((assumption) => (
            <div className="rounded-lg border border-border p-3" key={assumption.id}>
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium text-foreground">{assumption.assumption}</p>
                {assumption.needsReview ? <Badge variant="warning">Review</Badge> : null}
              </div>
              {assumption.basis ? (
                <p className="mt-2 text-xs text-muted-foreground">{assumption.basis}</p>
              ) : null}
            </div>
          )) : (
            <p className="text-sm text-muted-foreground">No planner assumptions recorded.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
