# Current Work: Planning Graph Sidebar Width

**Author**: Codex
**Date**: 2026-06-01T15:24:00+01:00
**Scope**: Frontend layout adjustment

## Prompt Intent

User asked to increase the planning graph sidebar width.

## Status

Complete.

## What Changed

- Increased the planning graph service inspector sidebar width from `w-80` to
  `w-[420px]`.

## Verification

- `pnpm --filter eventorch typecheck`: PASS

## Files Changed / Created

Changed:
- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-graph.tsx`
- `.ai/state/current-feature.md`
- `.ai/state/last-output.md`
- `.ai/state/loop-status.md`

## Open / Carry-Over

- Full app lint remains blocked by the known pre-existing `query-provider.tsx`
  unused `ReactQueryDevtools` warning.
