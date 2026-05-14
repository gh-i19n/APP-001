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
  if (isFallback) {
    return null;
  }

  return <span className={className}>{children}</span>;
}
