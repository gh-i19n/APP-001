import type { EventStatus } from "../types/orchestration";

/**
 * Returns the lifecycle path for an event using its slug (or UUID as fallback).
 * All new event URLs are slug-based; legacy UUID routes still work because the
 * backend resolves both transparently.
 */
export function getEventLifecyclePath(
  eventId: string,
  status: EventStatus | null | undefined,
  slug?: string | null,
): string {
  const segment = slug ?? eventId;

  // PROMOTION, EVENT_DAY, POST_EVENT phases not yet built — land at planning
  return `/events/${segment}/planning`;
}
