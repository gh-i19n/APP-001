# ADR: notification inbox and delivery boundaries (2026-10-17)

## Decision

The notification bell is a short preview (eight newest items) and links to a
paginated inbox. Global and event-scoped feeds use the same recipient-scoped
page contract: `page`, `size`, and `unreadOnly`; page size is limited to 50.
The response includes an exact unread count and event names so the planner can
understand cross-event updates without loading the entire history.

## Interaction rules

- A notification with a known, meaningful destination opens that destination.
  An unread notification is marked read before navigation; a failed read leaves
  the user on the inbox and reports the failure.
- A notification without a safe destination is informational. It is not styled
  as a link and has an explicit **Mark read** action while unread.
- Read and mark-all-read actions refresh both the user-wide feed and the
  affected event feed caches.
- Email preferences control email delivery only. In-app alerts remain in the
  notification bell and inbox.

## Security and delivery boundary

The user-wide API remains scoped to the authenticated recipient and
organization. Event-scoped reads and mutations retain the event-view permission
check. Destination routes do not bypass the authorization of the destination
page.

SSE remains a post-commit cache invalidation hint with the existing polling
fallback. This decision does not add distributed emitter infrastructure or
change the current stream-token transport; multi-node delivery and token-in-URL
hardening remain deployment/security follow-up work.

## Consequences

- The inbox remains useful when a notification type has no dedicated detail
  route; it never presents a no-op action as navigation.
- Pagination bounds database and browser work while unread counts remain exact.
- Older clients expecting a bare notification array must update to the feed
  response shape.
