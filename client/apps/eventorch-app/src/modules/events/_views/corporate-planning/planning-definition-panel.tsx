'use client';

import { Badge } from '@eventorch/ui/components/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@eventorch/ui/components/card';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import type { PlanningDefinitionOfDone } from '../../types/corporate-planning';

interface PlanningDefinitionPanelProps {
  readonly definition: PlanningDefinitionOfDone;
}

export function PlanningDefinitionPanel({ definition }: PlanningDefinitionPanelProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="text-base">Planning definition of done</CardTitle>
          <Badge variant={definition.canApprove ? 'success' : 'warning'}>
            {definition.canApprove ? 'Ready to approve' : 'Needs review'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {definition.items.map((item) => (
          <div className="flex items-start gap-3" key={item.code}>
            <Icon
              className={item.complete ? 'text-primary' : 'text-muted-foreground'}
              name={item.complete ? 'CheckCircle' : 'Circle'}
              size={18}
            />
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">{item.label}</p>
              <p className="text-xs text-muted-foreground">{item.detail}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
