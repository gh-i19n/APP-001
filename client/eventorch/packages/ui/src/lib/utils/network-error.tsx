'use client';

import { cn } from '@eventorch/ui/lib/utils';
import { Icon } from './icons/icon';
import { Button } from '@eventorch/ui/components/button';
import type { MouseEventHandler } from 'react';

interface NetworkErrorProps extends React.ComponentProps<'div'> {
  message?: string;
  onRetry?: MouseEventHandler<HTMLButtonElement>;
}

function NetworkError({
  message = 'A network error occurred. Please check your connection and try again.',
  onRetry,
  className,
  ...properties
}: NetworkErrorProps) {
  return (
    <div
      data-slot="network-error"
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center gap-4 rounded-lg border border-danger-75 bg-danger-50 p-8 text-center',
        className
      )}
      {...properties}
    >
      <div className="flex size-10 items-center justify-center rounded-full bg-danger-100">
        <Icon name="LucideAlertTriangle" size={20} className="text-danger" />
      </div>
      <p className="text-sm text-muted-foreground max-w-sm">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export { NetworkError, type NetworkErrorProps };
