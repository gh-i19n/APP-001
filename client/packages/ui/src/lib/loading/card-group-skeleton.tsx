'use client';

import { Skeleton } from '@workspace/ui/components/skeleton';
import { cn } from '../utils';

interface DashboardCardGroupSkeletonProps {
  /** Number of skeleton cards (default 4) */
  count?: number;
  className?: string;
}

export function DashboardCardGroupSkeleton({
  count = 4,
  className,
}: DashboardCardGroupSkeletonProps) {
  return (
    <div className={cn('grid grid-cols-2 gap-4 lg:grid-cols-4', className)}>
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex flex-col justify-between gap-4 rounded-xl bg-card p-6 shadow"
        >
          {/* Title */}
          <Skeleton className="mb-2 h-4 w-24" />

          {/* Value + icon row */}
          <div className="flex items-center justify-between">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
          </div>

          {/* Footer: percentage + action */}
          <div className="mt-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-4" />
              <Skeleton className="h-4 w-12" />
            </div>
            <Skeleton className="h-4 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}
