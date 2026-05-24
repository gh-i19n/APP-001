# Current Feature Context

**Feature Name**: Corporate Planning Dashboard Snapshot
**Status**: Complete
**Started**: 2026-05-24T20:08:33+01:00
**Completed**: 2026-05-24T20:17:47+01:00
**Reference**: User approved phase-aware graph strategy and requested implementation with no retained legacy/dead/deprecated code.

## Scope

Implemented a clean Planning Phase dashboard mapping for the new corporate plan engine. The dashboard now consumes a planning-only snapshot/projection, preserves separation of concerns across Planning, Coordination, and Execution, and removes the replaced legacy top-level planning dashboard wiring.

## Completed

- Backend exposes a `PlanningDashboardSnapshot` contract for corporate planning plans.
- Snapshot includes planning-only overview, definition of done, workstreams, service graph, dependency graph, risk graph, missing fields, assumptions, and approval state.
- Frontend consumes the snapshot through `HttpAdapter`, query keys, hooks, and feature views.
- The `/events/{eventId}/planning` dashboard displays generated corporate Plan Engine output.
- Planner approval uses the corporate plan approval mutation.
- Coordination and Execution graph concerns are represented only as readiness scores in this Planning snapshot, not mixed into Planning graph data.
- Replaced legacy top-level `planning-dashboard.tsx` was deleted.

## Verification

- `./gradlew compileJava` — passed
- `./gradlew test` — passed
- `pnpm --filter eventorch typecheck` — passed
