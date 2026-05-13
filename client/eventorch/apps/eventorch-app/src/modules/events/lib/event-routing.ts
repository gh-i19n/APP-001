import type { EventStatus } from '../types/orchestration';

export function getEventLifecyclePath(
  eventId: string,
  status: EventStatus | null | undefined
): string {
  if (status === 'COORDINATION') {
    return `/events/${eventId}/coordination`;
  }

  if (status === 'EXECUTION' || status === 'COMPLETED') {
    return `/events/${eventId}/execution`;
  }

  return `/events/${eventId}/planning`;
}
