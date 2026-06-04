# Current Feature Context

**Feature Name**: Open Item Communication Architecture
**Status**: In Progress

## Current Task

Evaluate and implement Eventorch Open Items as lifecycle-driven communication
objects connecting AI-generated planning uncertainty to planner review, client
decisions, plan mutation, readiness recalculation, and notifications.

**Started**: 2026-06-03T08:30:00+01:00
**Updated**: 2026-06-03T08:30:00+01:00

## Acceptance Criteria

- Plan generation creates actionable open items from missing information,
  assumptions, risks, suggested services, and unresolved decisions.
- Planner can see all open items for assigned events and escalate appropriate
  items to the client.
- Client can only see client-visible items for attached events.
- Client can answer, approve, reject, dismiss as not required, or request a new
  service.
- Planner can review client decisions and apply, edit, reject, resolve, dismiss,
  convert, or escalate items.
- Resolved/dismissed/absolved items no longer appear as unresolved planning
  warnings.
- Readiness/completeness recalculates from unresolved open items.
- Notification events/preferences are added where feasible without overwhelming
  clients.
- Core lifecycle and permission rules have regression coverage.

## Notes

- Treat this as an architectural extension to the current plan engine, not a
  rebuild.
- The existing “What needs you” surface is expected to be upgraded or replaced
  with actionable Open Items.
- External blackbox context files referenced by `AGENTS.md` were not present at
  `/home/kingsley/blackbox/.ai/fullstack/context/`; proceed from project-local
  memory/state and code conventions.

## Outcome

In progress.

## Verification

Pending.

## Files Changed / Created

Changed:
- `.ai/state/current-feature.md`

Created:
- None
