import type { EventStatus } from "@eventorch/api/contracts/orchestration";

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

/**
 * Sub-paths that end in an ID belonging to the *current* event (a service, a
 * document). Those IDs are meaningless under a different event, so when the
 * planner switches events we keep the section but drop the entity segment —
 * e.g. `/documents/abc-123` becomes `/documents` on the newly selected event.
 *
 * Each entry is the section prefix (relative to `/events/<id>/`) whose *next*
 * path segment is an event-owned entity id.
 */
const ENTITY_SCOPED_SECTIONS = [
  "planning/services",
  "services",
  "documents",
] as const;

/**
 * Trims an event-relative sub-path back to the deepest part that still makes
 * sense for a different event. Returns the sub-path unchanged when it carries
 * no event-owned entity id.
 */
function stripEventScopedEntitySegments(subPath: string): string {
  for (const section of ENTITY_SCOPED_SECTIONS) {
    // Only trim when a segment actually follows the section, so `/services`
    // itself survives while `/services/<id>` and `/services/<id>/edit` don't.
    if (subPath === section || !subPath.startsWith(`${section}/`)) continue;

    const remainder = subPath.slice(section.length + 1);
    // `services/new` is a real page, not an entity id — keep it.
    return remainder === "new" ? subPath : section;
  }

  return subPath;
}

/**
 * Maps the page the planner is currently on onto a different event, so
 * switching events from the sidebar switcher keeps them in the same section
 * instead of bouncing back to the overview page.
 *
 * Every event route shares the `/events/<identifier>/<sub-path>` shape, so the
 * mapping is a segment swap plus a trim of any entity ids the new event does
 * not own. Falls back to the lifecycle landing page when the current path
 * isn't an event sub-page (or is the bare event root).
 */
export function mapPathToEvent(
  pathname: string,
  currentIdentifier: string,
  targetIdentifier: string,
): string {
  const currentSegment = `/events/${currentIdentifier}`;

  if (!pathname.startsWith(`${currentSegment}/`)) {
    return `/events/${targetIdentifier}/overview`;
  }

  const subPath = stripEventScopedEntitySegments(
    pathname.slice(currentSegment.length + 1),
  );

  return `/events/${targetIdentifier}/${subPath}`;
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
