# Current Feature Context

**Feature Name**: Planning snapshot correctness audit
**Status**: Implementation Complete
**Started**: 2026-05-19T15:15:19+01:00
**Completed**: 2026-05-19T19:15:31+01:00

## Goal

Diagnose why Planning Graph, Service view, and Dependency view disagree after Venue confirmation/readiness.
The dependency snapshot must stop showing lifted blocks, and graph node/edge details must reflect the same
backend-owned truth as the rest of the planning pages.

## Scope

- Added active dependency state to the backend Planning Snapshot service and graph projections.
- Updated Dependency page counts and badges to distinguish structural blocking relationships from active blockers.
- Updated Graph node, edge, and insight projections so satisfied Venue dependencies no longer read as waiting/blocking.
- Updated Service detail dependency section to use snapshot dependency truth.
- Added regression coverage for Venue confirmation lifting downstream dependency blockers.

## Acceptance Criteria

- [x] Graph node state, selected-node details, service view, and dependency page agree on active blockers.
- [x] Confirmed/ready Venue no longer leaves active dependency blockers in the snapshot.
- [x] Dependency summary counts active blockers rather than structural blocking relationships.
- [x] Planner graph actions refresh snapshot, service, and dependency query families.
- [x] Backend snapshot test and frontend type/lint verification pass.

## Outcome

Implementation completed at 2026-05-19T19:15:31+01:00. Planning Snapshot now exposes
`activeBlocking` and `sourceSatisfied` for service and graph dependency edges. Frontend dependency
screens, graph panels, graph edges, and service detail dependency rows use those fields to avoid
showing lifted Venue dependencies as active blockers.
