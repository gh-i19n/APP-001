# Current Work: Editable Planning Workspace — Slice A completion

**Author**: Codex
**Date**: 2026-06-01T13:56:00+01:00
**Scope**: Frontend continuation from Claude handoff; final verification

## Prompt Intent

User asked to continue where Claude stopped after Task 8 of the Editable Planning
Workspace plan.

## Status

Complete. Code changes committed on `dev` as:

```
740a0f9 fix(planning): map open issue answers to patch contract
```

## What Changed

- Fixed the Open Items planning-issue payload mismatch. The reusable
  `OpenItemsPanel` still emits `{ response }`; `plan-dashboard.tsx` now maps that
  to `{ required: true, details }` before calling `resolvePlanningIssue`, matching
  `PlanningIssuePatchGenerator`.
- Added `plan-dashboard-helpers.ts` and a focused test for the mapping and
  `PLANNING_APPROVED` read-only status.
- Added the gated Approve action in the final-review panel. It disables until the
  checklist can approve, shows backend readiness errors, and switches to "Plan
  approved." after approval.
- Approval mutation now accepts optional `eventId` and invalidates the event-keyed
  dashboard snapshot so the route-level dashboard data refreshes.
- Open Items renders a locked state for approved plans.

## Verification

- `pnpm --filter eventorch test`: PASS — 30 tests
- `pnpm --filter eventorch typecheck`: PASS
- `pnpm --filter @eventorch/ui test`: PASS — 19 tests
- Targeted ESLint for touched app files: PASS
- `pnpm --filter eventorch lint`: non-zero only because of the known
  `src/lib/react-query/query-provider.tsx` unused `ReactQueryDevtools` warning.
- `cd server && ./gradlew test`: BUILD SUCCESSFUL

## Files Changed / Created

Created:
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/plan-dashboard-helpers.ts`
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/plan-dashboard.test.tsx`

Changed:
- `client/apps/eventorch-app/src/modules/events/_views/dashboards/plan-dashboard.tsx`
- `client/apps/eventorch-app/src/modules/events/hooks/use-corporate-plan.ts`
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `.ai/state/loop-status.md`

## Open / Carry-Over

- Authenticated browser sanity was not run.
- Full app lint warning in `query-provider.tsx` remains pre-existing.
