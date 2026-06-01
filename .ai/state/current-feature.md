# Current Feature Context

**Feature Name**: Catalog-driven CPM timeline (Sub-project A)
**Status**: Complete

## Current Task

Replace the heuristic duration guesses in the planning timeline with real
catalog-sourced durations, computed via the Critical Path Method (CPM) so the Gantt
and the graph's critical-path lens share one correct model that also exposes float.

**Started**: 2026-06-01T07:00:00+01:00
**Completed**: 2026-06-01T07:32:00+01:00

## Outcome

- **Backend catalog**: `EventCatalogEntry` carries `durationDays` + `finishByOffsetDays`
  (11-arg back-compat constructor); the 8 corporate `SHARED_BASELINE` entries are
  annotated with domain-sensible values (e.g. venue 5d / T-90).
- **Snapshot threading (no migration)**: `PlanningDashboardSnapshotService` resolves the
  corporate catalog by slug at read time and surfaces the two values on `ServiceNode`;
  tolerates absence (non-corporate plans degrade to null).
- **CPM engine** (`scheduling-engine.ts`): rewritten as a deadline-driven forward/backward
  pass. Bars sit at the **As-Late-As-Possible** (deadline-anchored) position;
  `floatDays = lateStart − earlyStart`; `critical = |float| < 1d`; negative float surfaced
  for over-constrained chains; cycle guard via the depth-based forward-edge filter; bucket
  fallback when catalog data is absent. Emits `criticalServiceIds` / `criticalEdgeIds`.
- **Gantt** (`@eventorch/ui` dhtmlx wrapper): critical/over-constrained emphasis via
  `task_class` CSS modifiers (`eo-dhtmlx-task-critical` / `-overconstrained`, using
  `--accent` / `--risk`) and a float line in the `tooltip_text` template.
- **Graph critical-path lens**: `layoutCriticalPath` is now layout-only; the highlighted
  chain comes from the engine's critical sets. The bespoke criticality-weighted
  longest-path computation (`edgeWeight`/`CRITICALITY_WEIGHT`) is removed — one definition
  of "critical" across both views.

## Plan deviations (decided with the user)

The plan's spec, its T6 reference code, and its T5 tests disagreed on two points:
1. **Bar positioning** — chose late/ALAP (deadline-anchored) over the plan's early-pass
   code, matching the "deadline-driven backward pass" decision and test 1.
2. **Criticality fixture** — the "zero-float chain" test fixture was arithmetically
   broken (`c`'s deadline coincided with `range.start`). Fixed the fixture so the `a→b`
   chain genuinely fills the 30-day pre-window (zero float) with `c` carrying real slack.

Also adapted T7 to the actual dhtmlx-gantt architecture (the plan assumed a plain-div bar
with `title`/`className`).

## Commits

```
6681489 feat(catalog): annotate corporate baseline services with durations and finish-by offsets
8e252f0 feat(planning): surface catalog duration and finish-by offset on snapshot service nodes
fea6b99 feat(planning): add durationDays and finishByOffsetDays to PlanningServiceNode
fa6a69f test(planning): express CPM scheduling behaviour as failing tests
0a40948 feat(planning): compute timeline with deadline-driven CPM, float, and critical chain
e9cb7da feat(ui): render critical-path accent and float tooltip on Gantt bars
6ee99e2 refactor(planning): drive graph critical-path lens from the CPM engine
```
(T1 `c0d6f84` — record field addition — landed in the prior session.)

## Verification

- `pnpm --filter eventorch test`: 20 pass (9 model + 11 engine)
- `pnpm --filter eventorch typecheck`: PASS
- `pnpm --filter @eventorch/ui test`: 19 pass
- `pnpm --filter eventorch lint`: clean except the pre-existing `query-provider.tsx` warning
- `cd server && ./gradlew test`: BUILD SUCCESSFUL

NOT done: browser visual confirmation (spec defers this; recommended as a manual sanity
check — venue ~T-90, critical bars show the accent ring, graph Critical-path lens
highlights the same chain).

## Last Completed Feature: Gantt sidebar (left grid) design + functionality fix

**Completed**: 2026-05-31T20:10:00+01:00

Root cause: the dhtmlx-gantt left grid was never skinned, so it fell back to stock white
backgrounds and the theme's light `--ink` text rendered invisible. Fixed by wiring
`laneColumnLabel`/`laneWidth`, a custom sidebar cell, a `grid_row_class` template, and a
full grid skin in `utilities.css`.
