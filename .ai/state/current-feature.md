# Current Feature Context

**Feature Name**: Planning Graph Frontend wiring
**Status**: Complete
**Started**: 2026-05-18T09:15:00+01:00

## Goal

Wire the frontend planning workspace to the backend-owned Planning Snapshot and render the service
dependency graph with React Flow while keeping graph and plan views synchronized through one
canonical backend state.

## Scope

- Add/verify React Flow dependency for the Eventorch app.
- Add frontend types, service wrapper, query key, and hook for the Planning Snapshot endpoint.
- Render snapshot graph nodes/edges through React Flow.
- Route graph mutations through planning command endpoints and update the shared snapshot cache.
- Keep plan table/checklist/graph views reading from the same snapshot where practical in this slice.

## Acceptance Criteria

- [ ] Planning snapshot is consumed through `HttpAdapter` service wrappers and TanStack Query.
- [ ] React Flow graph renders backend snapshot nodes and edges without owning canonical graph state.
- [ ] Adding/removing dependencies from graph uses backend planning command endpoints.
- [ ] Returned snapshot updates both graph and plan-facing UI projections.
- [ ] Loading, empty, error, and warning states are handled.
- [ ] Frontend typecheck and targeted lint pass.

## Outcome

Frontend slice complete. The planning graph page now consumes the canonical backend Planning
Snapshot, renders service nodes and dependency edges with React Flow, and sends graph connect/delete
actions through snapshot-returning planning command endpoints. The graph remains a projection of
backend planning state, with readiness and warnings rendered from the same snapshot.
