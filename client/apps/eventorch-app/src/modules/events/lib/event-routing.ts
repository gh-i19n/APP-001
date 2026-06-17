import type { EventStatus } from "../types/orchestration";

/**
 * Returns the lifecycle path for an event using its slug (or UUID as fallback).
 * All new event URLs are slug-based; legacy UUID routes still work.
 */
export function getEventLifecyclePath(
  eventId: string,
  status: EventStatus | null | undefined,
  slug?: string | null,
): string {
  const segment = slug ?? eventId;

  return `/events/${segment}/overview`;
}

export function canonicalizeEventPath(
  pathname: string,
  currentIdentifier: string,
  canonicalSlug: string,
): string {
  const currentSegment = `/events/${currentIdentifier}`;
  if (
    pathname !== currentSegment &&
    !pathname.startsWith(`${currentSegment}/`)
  ) {
    return pathname;
  }
  return `/events/${canonicalSlug}${pathname.slice(currentSegment.length)}`;
}
