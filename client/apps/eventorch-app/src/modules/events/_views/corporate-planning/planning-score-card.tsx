'use client';

import { Card, CardContent } from '@eventorch/ui/components/card';
import { Progress } from '@eventorch/ui/components/progress';
import type { PhaseScoreDef } from '../../types/corporate-planning';

interface PlanningScoreCardProps {
  readonly label: string;
  readonly score: PhaseScoreDef;
}

export function PlanningScoreCard({ label, score }: PlanningScoreCardProps) {
  return (
    <Card>
      <CardContent className="space-y-3 py-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="text-xl font-semibold text-foreground">{score.score}%</p>
        </div>
        <Progress value={score.score} />
        <p className="text-xs text-muted-foreground">{score.status.replaceAll('_', ' ')}</p>
      </CardContent>
    </Card>
  );
}
