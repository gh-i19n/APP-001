import type { EventStatus } from '../types/orchestration';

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

  if (status === 'COORDINATION') {
    return `/events/${segment}/coordination`;
  }

  if (status === 'EXECUTION' || status === 'COMPLETED') {
    return `/events/${segment}/execution`;
  }

  return `/events/${segment}/planning`;
}
