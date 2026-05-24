# Corporate Planning Route Correction

**Author**: Codex
**Date**: 2026-05-24T20:24:21+01:00
**Scope**: Correction after user flagged that `/events` had been left on the old implementation.

## Outcome

Corrected `/events` so it no longer renders the old `EventListView` table/list implementation.

## Changes

- `client/apps/eventorch-app/app/(dashboard)/events/page.tsx`
  - Now renders `HomePageView`, the new Plan Engine-first corporate planning experience.
- `client/apps/eventorch-app/src/modules/events/index.ts`
  - Removed the `EventListView` export.
- `client/apps/eventorch-app/src/modules/events/_views/event-list.tsx`
  - Deleted the old implementation.

## Verification

- `pnpm --filter eventorch typecheck` — passed
