# ADR-026: Lock approved package plans before event handover

## Status

Proposed (implemented for review)

## Context

Delivery package approval and event handover are separate decisions. A Lead
Planner can approve an individual package while the wider Coordination plan is
still being completed. Previously the package workspace and backend treated a
package as locked only after the entire Coordination stage had moved to Control.
That left an approved package editable during the remaining event planning work.

## Decision

- Treat `READY` as an approved package baseline and lock its planning data
  immediately, independent of the overall Coordination stage status.
- Show the approved-plan notice whenever an individual package is `READY`.
- Enforce the same lock in package setup, team, schedule, budget, service,
  deliverable, decision, and package-task planning mutations on the server.
- Keep event handover as a separate gate. Readiness of the whole Coordination
  stage determines when the event may move to Control; it does not determine
  when an individual package becomes read-only.
- Let the assigned Package Lead reopen their approved package from the notice
  on its workspace. Reopening returns it to `DRAFT`, where the Package Lead can
  edit it and submit it for Lead Planner approval again. Event governance keeps
  its separate reopen action.

## Consequences

- A package approved for the plan cannot drift while other packages or event
  readiness checks are still being completed.
- Planning mutations against an approved package fail consistently through the
  API, even if a caller bypasses the frontend controls.
- Reopening requires either the assigned Package Lead or event governance; a
  reopened package must pass through submission and approval again.
- Delivery work continues through its execution paths while planning fields stay
  fixed. Event handover remains gated by overall Coordination readiness.
