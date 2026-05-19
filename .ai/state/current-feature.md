# Current Feature Context

**Feature Name**: Service confirmation readiness gate
**Status**: Complete
**Started**: 2026-05-19T13:44:34+01:00

## Goal

Require provider-accepted services to have schedule, deliverables, and no blockers before planner
confirmation.

## Scope

- Add backend confirmation requirement calculation.
- Surface confirmation blockers in the Planning Snapshot service display.
- Reject `ASSIGNED -> CONFIRMED` when schedule/deliverables/blockers are missing.
- Update frontend types if the snapshot contract changes.
- Verify backend and frontend checks.

## Acceptance Criteria

- [x] Accepted services with missing schedule show schedule requirement.
- [x] Accepted services with no deliverables show deliverable requirement.
- [x] Confirming an unready service is rejected server-side.
- [x] Accepted services with all requirements and no blockers show ready-to-confirm action.
- [x] Verification passes.

## Outcome

Provider-accepted services now expose confirmation requirements in the Planning Snapshot. A service
can only be confirmed when schedule start/end are set, at least one deliverable exists, and it has no
blocking dependency issues. The graph panel shows missing requirements, only shows the Confirm
service action when `canConfirm` is true, and the backend rejects premature confirmation.
