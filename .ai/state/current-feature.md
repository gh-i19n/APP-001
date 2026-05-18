# Current Feature Context

**Feature Name**: Planner-facing graph display layer
**Status**: Complete
**Started**: 2026-05-18T16:51:34+01:00

## Goal

Add a planner-facing display layer to the Planning Snapshot so graph nodes show calm operational
language instead of raw assignment/confirmation/execution state labels.

## Scope

- Add display label/tone/summary/action data to service snapshots and graph nodes.
- Keep precise assignment/confirmation/execution fields available for logic and detail panels.
- Simplify React Flow service nodes to show service name, one display status, and one short action.
- Keep detailed blocker information in the sidebar/details area.
- Verify backend tests, frontend typecheck, and targeted lint.

## Acceptance Criteria

- [x] Backend exposes planner-facing display fields.
- [x] Graph nodes no longer render raw system-state badges.
- [x] Sidebar remains actionable without overloading the node cards.
- [x] Backend tests, frontend typecheck, targeted lint, and diff checks pass.

## Outcome

Planning Snapshot now includes a `display` object for services and graph nodes with planner-facing
label, tone, summary, and action. Graph nodes render only the service name, one display status, one
short action/summary, and non-zero dependency counts. Raw assignment, confirmation, and execution
fields remain in the snapshot for logic and future detail panels but are no longer pushed into the
node UI. The graph view is canvas-first; the former static sidebar content now opens from a floating
planning review popover with a verdict, metrics, review queue, warnings, and service list.
