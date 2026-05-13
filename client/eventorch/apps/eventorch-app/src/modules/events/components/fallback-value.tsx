import { cn } from '@eventorch/ui/lib/utils';
import type { ReactNode } from 'react';

interface FallbackValueProperties {
  readonly children: ReactNode;
  readonly isFallback: boolean;
  readonly className?: string;
}

export function FallbackValue({
  children,
  className,
  isFallback,
}: FallbackValueProperties) {
  if (!isFallback) {
    return <span className={className}>{children}</span>;
  }

  return (
    <span
      className={cn(
        'rounded-md bg-default px-1.5 py-0.5 font-medium text-default-foreground',
        className
      )}
    >
      {children}
    </span>
  );
}
