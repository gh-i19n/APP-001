# Current Feature Context

**Feature Name**: Delete/Cancel Event — Frontend
**Status**: Building (Frontend Implementer)
**Started**: 2026-05-15T16:00:00+01:00

## Goal

Users should be able to delete or cancel an event from the event list view. The action label and behavior depends on the event's status:

| Event Status | Action Label | Behavior |
|---|---|---|
| PLANNING | "Close event" | DELETE /api/v1/events/{id} |
| COORDINATION | "Cancel event" | PATCH status → CANCELLED |
| EXECUTION | "Cancel event" | PATCH status → CANCELLED |
| COMPLETED | "Close event" | DELETE /api/v1/events/{id} |
| CANCELLED | "Delete event" | DELETE /api/v1/events/{id} |

## Backend API

- `DELETE /api/v1/events/{eventId}` — deletes event (blocked when `isGraphLocked()`)
- `PATCH /api/v1/events/{eventId}/status` — changes status (e.g. to CANCELLED)

## Frontend Plan

1. **Reusable `DeleteEventDialog` component** — single confirmation dialog handling all three action types (close, cancel, delete) via props
2. **Wire into `EventListView`** — add action buttons/CTA in the event list rows
3. **Reuse existing mutations**: `useDeleteEventMutation()` and `useChangeEventStatusMutation()`

## Acceptance Criteria
- [ ] Can close events in PLANNING/COMPLETED status
- [ ] Can cancel events in COORDINATION/EXECUTION status
- [ ] Can delete events in CANCELLED status
- [ ] Confirmation dialog with descriptive copy for each action type
- [ ] Successful mutation invalidates event list query
- [ ] Loading/error states handled
