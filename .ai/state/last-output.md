# Current Work: Planning Forms Schema/Input Refactor

**Author**: Codex
**Date**: 2026-06-01T14:10:00+01:00
**Scope**: Frontend form refactor for Slice A planning forms

## Prompt Intent

User asked to refactor the newly created forms away from raw shadcn/static fields
and use `packages/ui/src/lib/inputs` with dynamic form schemas.

## Status

Complete. Changes are ready in the working tree and committed after verification.

## What Changed

- Converted `ServiceEditForm` to React Hook Form + Zod with schema-driven field
  rendering via `FormField`.
- Converted `OpenItemsPanel` answer rows to per-item schema-driven RHF forms via
  `FormField`.
- Added schema helper tests for both forms.
- Exported `@eventorch/ui/lib/inputs` and nested icon paths from `@eventorch/ui`
  so the app can use the proper input library as a public package API.
- Updated select button backgrounds to `bg-card` in light theme across the shared
  `SelectTrigger`, `FormField` select rendering, and `MultiSelect`.

## Verification

- `pnpm --filter eventorch test -- src/modules/events/_views/planning/service-edit-form.test.tsx src/modules/events/_views/planning/open-items-panel.test.tsx`: PASS — 32 tests
- `pnpm --filter eventorch typecheck`: PASS
- `pnpm --filter @eventorch/ui typecheck`: PASS
- Targeted ESLint for touched app form files: PASS
- `pnpm --filter @eventorch/ui lint`: PASS

## Files Changed / Created

Changed:
- `client/apps/eventorch-app/src/modules/events/_views/planning/service-edit-form.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/service-edit-form.test.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/open-items-panel.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/open-items-panel.test.tsx`
- `client/packages/ui/package.json`
- `client/packages/ui/src/components/select.tsx`
- `client/packages/ui/src/lib/inputs/form-field.tsx`
- `client/packages/ui/src/lib/inputs/multi-select.tsx`
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `.ai/state/loop-status.md`

## Open / Carry-Over

- Full app lint remains blocked by the known pre-existing `query-provider.tsx`
  unused `ReactQueryDevtools` warning.
