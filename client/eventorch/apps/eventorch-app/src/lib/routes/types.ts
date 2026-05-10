import { type ReactNode } from 'react';

export interface ComponentGuardProperties {
  children: ReactNode;
  requiredPermissions?: string[];
  fallback?: ReactNode;
  redirectTo?: string;
}
