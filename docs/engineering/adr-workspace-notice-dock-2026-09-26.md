# ADR: workspace notice dock (2026-09-26)

## Decision

Announcement-style notices dock in the sidebar footer (`NoticeDock`,
`modules/events/components/notice-dock.tsx`, backed by the
`useNoticeDockStore` zustand store) instead of pushing workspace content
down. Each notice dismisses individually via its cancel button; an empty
dock renders nothing.

## Routing rule

- **Dock:** fire-and-forget announcements with no required action.
- **Stay inline:** errors with retry, locked-concept banners, gates,
  dialog guidance, and any notice whose action must be taken in place —
  as `InlineNotice`, exactly where they are.

Dismissing a dock notice only hides the announcement. Every underlying
gate keeps enforcing itself (badges, blocked buttons, routes).

## Pilot

The brief-drift banner ("N brief questions need attention") announces to
the dock in the planner (`dockedBriefNotice`, derived from `!publicReview`
in `BriefUnderstandingDocument`) and stays inline in the client portal,
which has no dock. Re-notifying the same key replaces instead of stacking;
at most five notices are kept.

## Consequences

- New call sites use `useNoticeDockStore.notify()` with a stable key;
  never for structural states.
- The dock is hidden in icon-collapsed sidebar mode (v1 limitation).
- Visual verification through the authenticated brief journey is still
  outstanding (login wall blocks automation).
