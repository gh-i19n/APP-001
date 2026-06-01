# Current Feature Context

**Feature Name**: Editable Planning Workspace — Slice A
**Status**: Complete

## Current Task

Continue from Claude's Task 8 handoff, fix the Open Items issue-answer payload
contract, add the gated Approve control, and verify Slice A end to end.

**Started**: 2026-06-01T13:44:48+01:00
**Completed**: 2026-06-01T13:56:00+01:00

## Outcome

- Kept `OpenItemsPanel` reusable/generic while remapping issue answers in the
  dashboard wiring from `{ response }` to the backend patch-generator contract:
  `{ required: true, details }`.
- Added `plan-dashboard-helpers.ts` with focused tests for the answer mapping and
  approved-plan read-only status.
- Added a connected Approve control in the final-review section. It uses the raw
  planning snapshot, disables until `definitionOfDone.canApprove` is true, surfaces
  backend 422 errors through `getApiErrorMessage`, and shows "Plan approved." once
  `overview.status === PLANNING_APPROVED`.
- Updated `useApprovePlanMutation(eventId?)` to invalidate the event-keyed planning
  snapshot after approval, so the dashboard refreshes through the same route-based
  data path used by the connected Open Items section.
- Approved plans now show a locked Open Items state instead of editable resolve /
  dismiss controls.

## Commits

```
740a0f9 fix(planning): map open issue answers to patch contract
d2f5f41 feat(planning): add Open Items panel to clear missing fields and planning issues
881b967 feat(planning): enable service editing from the graph node inspector
0917b53 feat(planning): enable service editing in the Services-tab sheet
6ec16b7 chore: normalize pnpm-lock.yaml to pinned pnpm 10.4.1 format and add testing-library devdeps
abe3dfc feat(planning): add shared ServiceEditForm component
5cf73be feat(planning): add open-items query + resolve/dismiss mutation hooks
af27bf1 feat(planning): gate plan approval on the readiness checklist (422 when not ready)
b323ed5 refactor(planning): extract PlanReadinessEvaluator as shared definition-of-done logic
9f31a8a refactor(planning): extract DependencyGraphValidator from snapshot service
```

## Verification

- `pnpm --filter eventorch test`: PASS — 30 tests
- `pnpm --filter eventorch typecheck`: PASS
- `pnpm --filter @eventorch/ui test`: PASS — 19 tests
- `pnpm exec eslint` on touched app files: PASS
- `pnpm --filter eventorch lint`: expected non-zero due to pre-existing
  `src/lib/react-query/query-provider.tsx` unused `ReactQueryDevtools` warning only.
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

- Browser visual/manual authenticated sanity was not run in this session.
- Full app lint remains blocked by the pre-existing `query-provider.tsx`
  `ReactQueryDevtools` unused import warning.
