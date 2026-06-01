# Current Feature Context

**Feature Name**: Planner Status UX Labels
**Status**: Complete

## Current Task

Reduce planning service status choices to planner-facing options and add
user-readable labels/helper copy while preserving backend enum values.

**Started**: 2026-06-01T15:17:48+01:00
**Completed**: 2026-06-01T15:21:00+01:00

## Outcome

- Limited the plan-phase service decision select to:
  `REQUIRED`, `OPTIONAL`, `NOT_APPLICABLE`, `SCOPED`, and `NEEDS_REVIEW`.
- Renamed the client field label from "Status" to "Planning decision".
- Replaced technical enum labels with planner-facing labels:
  Required, Optional, Not needed, Details added, Needs review.
- Added selected-decision helper text under the field so planners understand
  the intent of each choice.
- Preserved backend enum values in submitted payloads.
- Normalized non-planner statuses such as `IDENTIFIED` to `NEEDS_REVIEW` when
  opening the form, so system/internal states do not leak into the planner UI.

## Verification

- `pnpm --filter eventorch test -- src/modules/events/_views/planning/service-edit-form.test.tsx`: PASS — app suite 33 tests
- `pnpm --filter eventorch typecheck`: PASS
- Targeted ESLint for touched service edit form files: PASS

## Files Changed / Created

Changed:
- `client/apps/eventorch-app/src/modules/events/_views/planning/service-edit-form.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/service-edit-form.test.tsx`
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `.ai/state/loop-status.md`

## Open / Carry-Over

- Full app lint still has the known pre-existing `query-provider.tsx`
  `ReactQueryDevtools` unused import warning.
