# Current Work: Planner Status UX Labels

**Author**: Codex
**Date**: 2026-06-01T15:21:00+01:00
**Scope**: Frontend UX refinement for planning service edit form

## Prompt Intent

User approved a smaller plan-phase status set and asked for a better UX so
planners understand the meaning/intent without seeing technical terminology.

## Status

Complete. Changes are ready in the working tree and committed after verification.

## What Changed

- Limited the planning decision select to Required, Optional, Not needed,
  Details added, and Needs review.
- Kept backend enum values unchanged in the form payload.
- Added helper text under the selected planning decision.
- Mapped internal/non-planner statuses to Needs review when the form opens.
- Updated tests for schema labels, helper text, and normalization behavior.

## Verification

- `pnpm --filter eventorch test -- src/modules/events/_views/planning/service-edit-form.test.tsx`: PASS — 33 tests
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

- Full app lint remains blocked by the known pre-existing `query-provider.tsx`
  unused `ReactQueryDevtools` warning.
