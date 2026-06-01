# Current Feature Context

**Feature Name**: Planning Forms Schema/Input Refactor
**Status**: Complete

## Current Task

Refactor newly created planning forms to use `packages/ui/src/lib/inputs`
app input components and dynamic schema-driven rendering instead of raw shadcn
inputs or static field markup.

**Started**: 2026-06-01T13:59:31+01:00
**Completed**: 2026-06-01T14:10:00+01:00

## Outcome

- `ServiceEditForm` now uses React Hook Form + Zod and renders fields from
  `buildServiceEditFormSchema(...)` through `FormField`.
- `OpenItemsPanel` now renders each item answer form from
  `buildOpenItemFormSchema(...)` through `FormField`.
- Removed direct `Input`, `Label`, native `<select>`, and local select styling
  from the planning forms created in Slice A.
- Added explicit UI package exports for `@eventorch/ui/lib/inputs` and
  `@eventorch/ui/lib/icons/*` so the app can consume the proper public UI
  input library under Vitest/package resolution.
- Updated shared select triggers so select buttons use `bg-card` in light theme,
  including `FormField` select rendering and `MultiSelect`.

## Verification

- `pnpm --filter eventorch test -- src/modules/events/_views/planning/service-edit-form.test.tsx src/modules/events/_views/planning/open-items-panel.test.tsx`: PASS — app suite 32 tests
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

- Full app lint still has the known pre-existing `query-provider.tsx`
  `ReactQueryDevtools` unused import warning.
