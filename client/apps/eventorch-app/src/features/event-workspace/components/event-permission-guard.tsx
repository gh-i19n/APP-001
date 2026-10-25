"use client";

import { useEventAuthorization } from "@/features/event-workspace/hooks/use-planner-event";
import {
  canEventAction,
  type EventAuthorizationAction,
} from "@eventorch/api/access/event-authorization";
import type { ReactNode } from "react";

interface EventActionGuardProps {
  readonly eventId?: string;
  readonly action: EventAuthorizationAction;
  readonly children: ReactNode;
  readonly fallback?: ReactNode;
  readonly loadingFallback?: ReactNode;
}

/** Renders a mutation only when the current event policy grants its action. */
export function EventActionGuard({
  eventId,
  action,
  children,
  fallback = null,
  loadingFallback = null,
}: EventActionGuardProps) {
  const authorization = useEventAuthorization(eventId);
  if (authorization.isLoading) return <>{loadingFallback}</>;
  if (
    !canEventAction(
      authorization.data
        ? {
            role: authorization.data.myEventRole,
            permissions: authorization.data.myPermissions,
            actions: authorization.data.myEventActions,
            packageActions: authorization.data.myPackageActions,
            serviceActions: authorization.data.myServiceActions,
          }
        : null,
      action,
    )
  )
    return <>{fallback}</>;
  return <>{children}</>;
}

interface ReadOnlyNoticeProps {
  readonly children?: ReactNode;
}

/** Explains why a visible workspace is read-only for the current planner. */
export function ReadOnlyNotice({
  children = "You can view this event, but your role does not allow editing it.",
}: ReadOnlyNoticeProps) {
  return (
    <p className="rounded-md border border-border bg-surface px-3 py-2 text-xs text-foreground-muted">
      {children}
    </p>
  );
}
