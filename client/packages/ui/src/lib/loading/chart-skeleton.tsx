'use client';

import { Skeleton } from '@workspace/ui/components/skeleton';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@workspace/ui/components/card';
import { cn } from '../utils';

const VARIANT_HEIGHTS: Record<NonNullable<ChartSkeletonProps['variant']>, number> = {
  line: 300,
  bar: 300,
  pie: 250,
};

interface ChartSkeletonProps {
  /** Chart type affects skeleton dimensions */
  variant?: 'line' | 'bar' | 'pie';
  /** Card title to display (rendered as text, not skeleton) */
  title?: string;
  /** Height override in pixels (defaults: line/bar=300, pie=250) */
  height?: number;
  /** Show a legend row of small skeletons below the chart (for pie variant) */
  showLegend?: boolean;
  /** Number of legend skeleton columns (default 4) */
  legendColumns?: number;
  className?: string;
}

export function ChartSkeleton({
  variant = 'line',
  title,
  height,
  showLegend = false,
  legendColumns = 4,
  className,
}: ChartSkeletonProps) {
  const resolvedHeight = height ?? VARIANT_HEIGHTS[variant];

  return (
    <Card className={cn('w-full p-6', className)}>
      <CardHeader>
        {title ? (
          <CardTitle className="text-lg font-semibold">{title}</CardTitle>
        ) : (
          <Skeleton className="h-5 w-44" />
        )}
      </CardHeader>
      <CardContent
        className={variant === 'pie' ? 'flex flex-col items-center gap-4 p-0' : 'px-0 pt-0'}
      >
        <Skeleton
          className="w-full rounded-lg"
          style={{ height: `${resolvedHeight}px` }}
        />

        {showLegend && (
          <div
            className="grid w-full gap-2 px-4 pb-4"
            style={{ gridTemplateColumns: `repeat(${legendColumns}, 1fr)` }}
          >
            {Array.from({ length: legendColumns }).map((_, index) => (
              <Skeleton key={index} className="h-8 w-full" />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
