'use client';

import { Skeleton } from '@workspace/ui/components/skeleton';
import { cn } from '../utils';

interface DrawerSkeletonProps {
  /** Layout variant */
  variant?: 'list' | 'detail' | 'form';
  /** Number of skeleton rows (list: rows, detail: field pairs, form: inputs) */
  rowCount?: number;
  className?: string;
}

function ListSkeleton({ rows }: { rows: number }) {
  return (
    <div className="space-y-3">
      <Skeleton className="h-4 w-1/3" />
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className="h-16 w-full rounded-lg" />
      ))}
    </div>
  );
}

function DetailSkeleton({ fields }: { fields: number }) {
  return (
    <div className="flex flex-col gap-6">
      {/* Avatar + name row */}
      <div className="flex items-center gap-4">
        <Skeleton className="size-16 rounded-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>

      {/* Field pairs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {Array.from({ length: fields }).map((_, index) => (
          <div key={index} className="flex flex-col gap-1">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-4 w-28" />
          </div>
        ))}
      </div>
    </div>
  );
}

function FormSkeleton({ inputs }: { inputs: number }) {
  return (
    <div className="space-y-5">
      {Array.from({ length: inputs }).map((_, index) => (
        <div key={index} className="space-y-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-10 w-full rounded-md" />
        </div>
      ))}
      <div className="flex gap-3 pt-2">
        <Skeleton className="h-10 w-24 rounded-md" />
        <Skeleton className="h-10 w-24 rounded-md" />
      </div>
    </div>
  );
}

export function DrawerSkeleton({
  variant = 'detail',
  rowCount = 5,
  className,
}: DrawerSkeletonProps) {
  return (
    <div className={cn('space-y-6 overflow-y-auto p-6', className)}>
      {variant === 'list' && <ListSkeleton rows={rowCount} />}
      {variant === 'detail' && <DetailSkeleton fields={rowCount} />}
      {variant === 'form' && <FormSkeleton inputs={rowCount} />}
    </div>
  );
}
