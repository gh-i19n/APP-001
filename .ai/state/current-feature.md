# Current Feature Context

**Feature Name**: Gantt sidebar (left grid) design + functionality fix
**Status**: Complete

## Current Task

Fix the Gantt sidebar (the left grid in `@eventorch/ui/lib/gantt`) properly — design
and functionality. Symptoms: white default background while the chart was dark,
near-invisible faint label text, blank header cell, and ignored `laneColumnLabel`/
`laneWidth` props.

**Started**: 2026-05-31T20:00:00+01:00
**Completed**: 2026-05-31T20:10:00+01:00

## Outcome

Root cause: the dhtmlx-gantt left grid was never skinned, so it fell back to stock
white backgrounds and the theme's light `--ink` text rendered invisible. Fixed by:
- Wiring the previously-ignored `laneColumnLabel` (header) and `laneWidth` (grid width)
  props in `gantt.tsx`.
- Rendering each sidebar row as a custom cell: tone-colored dot + service name + muted
  workstream sub-label, with `tree: false` (flat data).
- Adding a `grid_row_class` template so the sidebar mirrors selected/dimmed states.
- Full grid skin in `utilities.css`: themed backgrounds, `--ink` text, right divider,
  zebra alignment with the chart, header styling, hover and selection highlight.
- `graph-view.tsx` now passes `laneColumnLabel="Service"`.

## Verification

- `pnpm --filter @eventorch/ui typecheck`: pass
- `pnpm --filter eventorch typecheck`: pass
- `pnpm --filter @eventorch/ui lint`: clean; app lint clean except pre-existing
  `query-provider.tsx` warning
- `pnpm --filter @eventorch/ui test`: 19/19 pass

NOT done: browser visual confirmation. Changes are uncommitted, staged for review.

## Last Completed Feature: Scheduling Engine + Timeline View

**Completed**: 2026-05-31T18:00:00+01:00

## Summary

Turned `PlanningDashboardSnapshot` into a calendar-positioned timeline via:
1. Pure provisional scheduling engine (`scheduling-engine.ts`) — 9 unit tests
2. Phase-agnostic `TimelineView` rendering `@eventorch/ui` Gantt
3. Route at `/events/[eventId]/planning/timeline`
4. Nav link from dependencies dashboard

## Commits

```
9df8dd9 feat(events): link to the planning timeline from dependencies view
6cbec66 feat(events): add planning timeline view and route
fe1e1b0 feat(events): add provisional scheduling engine
96e9f24 feat(events): add pure service-graph model helpers for scheduling
```

## Verification

- `pnpm --filter eventorch test`: 18 tests PASS (9 model + 9 engine)
- `pnpm --filter eventorch typecheck`: PASS
- `pnpm --filter eventorch lint`: Only pre-existing `query-provider.tsx` warning; no new warnings
