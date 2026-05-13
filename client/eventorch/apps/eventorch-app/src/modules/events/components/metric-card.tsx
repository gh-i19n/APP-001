import { Card, CardContent } from '@eventorch/ui/components/card';
import { Progress } from '@eventorch/ui/components/progress';
import { cn } from '@eventorch/ui/lib/utils';
import type { ReactNode } from 'react';

interface MetricCardProperties {
  readonly label: string;
  readonly value: string;
  readonly detail: string;
  readonly tone?: 'default' | 'danger' | 'success' | 'info' | 'warning';
  readonly progress?: number;
  readonly icon?: ReactNode;
}

const toneClasses: Record<NonNullable<MetricCardProperties['tone']>, string> = {
  default: 'border-border bg-card text-foreground',
  danger: 'border-danger-100 bg-danger-50 text-danger',
  info: 'border-info-100 bg-info-50 text-info',
  success: 'border-success-100 bg-success-50 text-success',
  warning: 'border-warning-100 bg-warning-50 text-warning',
};

export function MetricCard({
  label,
  value,
  detail,
  tone = 'default',
  progress,
  icon,
}: MetricCardProperties) {
  return (
    <Card className={cn('rounded-lg border py-0 shadow-sm', toneClasses[tone])}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-wide">
            {label}
          </p>
          {icon}
        </div>
        <div className="mt-2 flex items-end gap-2">
          <span className="font-serif text-4xl leading-none">{value}</span>
          {progress === undefined ? null : (
            <span className="pb-1 text-xs text-muted-foreground">planned</span>
          )}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{detail}</p>
        {progress === undefined ? null : (
          <Progress className="mt-3 h-1.5" value={progress} />
        )}
      </CardContent>
    </Card>
  );
}
