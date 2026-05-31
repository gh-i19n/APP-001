# Gantt Component Extraction — Design

**Date:** 2026-05-31
**Status:** Approved (design), pending spec review
**Scope:** Extract the hand-rolled programme Gantt into a generic, presentational, reusable component in `@eventorch/ui/lib/gantt`, and rewire the programme dashboard to consume it.

## Context & Motivation

The coordination route (`/events/[eventId]/coordination`) renders `EventorchProgrammeDashboard`
(`apps/eventorch-app/src/modules/events/_views/dashboards/programme-dashboard.tsx`). It contains an
inline Gantt (`ProgrammeFrame`): workstream lanes × a fixed 12-day window, with task bars positioned
by magic column literals (`EventorchProgrammeTask.start: 0|1|3…`, `span: 2|3|4…`), a hardcoded
`dayLabels` header, hardcoded weekend shading by index, and a hardcoded now-marker at `left: 37.5%`.
It runs on dummy `EventorchData` from the `DesignShell` prototype.

This Gantt is the **time-axis window** into the event plan — the third sibling of the dependency
graph (relationships) and the service list (inventory). It is born in the planning phase (lay out and
stress-test the schedule) and lives on into coordination (track execution against it). Extracting it
into a clean, presentational, reusable component is the first concrete slice and the cleanest proof of
the "one model, many windows" architecture.

This design covers ONLY the extraction + rewire. It does NOT build the scheduling engine, real
snapshot wiring, drag-to-reschedule, or the PlanPatch pipeline — those are later slices.

## Decisions (locked during brainstorming)

1. **Fully generic & presentational.** Props take abstract `lanes[]` + `items[]` positioned by real
   dates, tones via a token enum, callbacks out. The component knows nothing about workstreams,
   services, or plans. The app maps its data → props at the call site. Shared components stay
   presentational.
2. **Render + click now; drag API designed-in.** Ship hover + `onItemClick`/`onLaneClick` +
   selection emphasis now. The `onItemMove` prop signature is part of the API but drag is NOT
   implemented this pass.
3. **Extract + rewire the dashboard now.** Build `<Gantt/>` AND update `programme-dashboard.tsx` to
   consume it, mapping the current dummy `EventorchData` → generic props. The inline Gantt markup is
   deleted. Data stays dummy for now; real snapshot wiring comes later. No duplication left behind.

## Placement & File Structure

Matches the existing `lib/<name>/` convention (`dashboard/`, `video-player/`, `event-switcher/`),
imported as `@eventorch/ui/lib/gantt`.

```
packages/ui/src/lib/gantt/
  index.ts            // barrel: export { Gantt }; export type { GanttProps, GanttLane, GanttItem, ... }
  gantt.tsx           // the component (presentational, "use client")
  gantt-types.ts      // GanttProps + data shapes
  gantt-scale.ts      // pure date→position math (no React)
  gantt-scale.test.ts // vitest unit tests for the math
```

Rationale: the only part with real logic is the date→position math, so it is isolated in
`gantt-scale.ts` and unit-tested without rendering. The component file stays a thin presentational layer.

## Data Contract

```ts
type GanttTone = 'ok' | 'warn' | 'risk' | 'info' | 'accent' | 'neutral';

interface GanttRange     { start: Date; end: Date }
interface GanttLane      { id: string; label: string; accent?: string; meta?: ReactNode; progress?: number }
interface GanttItem      { id: string; laneId: string; start: Date; end: Date; label: string; tone?: GanttTone; row?: number }
interface GanttMilestone { id: string; date: Date; label: string; tone?: GanttTone }

interface GanttProps {
  range: GanttRange;
  lanes: readonly GanttLane[];
  items: readonly GanttItem[];
  milestones?: readonly GanttMilestone[];
  nowMarker?: Date;
  granularity?: 'day' | 'week' | 'month';   // header ticks; default 'day'
  selectedItemId?: string | null;            // selection emphasis (dims the rest), mirrors the graph
  onItemClick?(item: GanttItem): void;
  onLaneClick?(lane: GanttLane): void;
  onItemMove?(itemId: string, next: GanttRange): void;   // typed seam; NOT wired this pass
  laneWidth?: number;                         // default 230
  rowHeight?: number;                         // default derived to preserve current ~78px lane height
  emptyState?: ReactNode;
  className?: string;
}
```

- Position is derived from real dates, not column literals:
  `leftFraction = (item.start − range.start) / (range.end − range.start)`, width likewise — via
  `date-fns` (already a peer dependency of `@eventorch/ui`).
- `row` preserves the current two-row stacking behavior; the caller supplies it (auto-stacking is a
  later concern, out of scope).
- Tones map to the existing `*-tint` token classes (`bg-ok-tint`, `bg-warn-tint`, etc.); `neutral`
  maps to the default `bg-paper border border-rule-2` bar style the prototype uses for untoned tasks.

## Rendering Model

Preserves the current visual language, fully tokenized:

- Sticky lane-label column (default 230px) + horizontally scrollable time area.
- Header tick row generated from `range` + `granularity` (replaces hardcoded `dayLabels`).
- Weekend shading computed from dates via `date-fns isWeekend` (replaces hardcoded index 5/6 check);
  only meaningful at `granularity: 'day'`.
- Now-marker positioned by `nowMarker` date (replaces hardcoded `37.5%`); omitted when not provided.
- Bars absolutely positioned by date-derived percentages, with `row`-based vertical offset.
- Milestones rendered as markers on the axis when provided.
- No data fetching, no react-query, no domain types. Pure props in, callbacks out.

## Interactivity (this pass)

- Hover states on bars.
- `onItemClick(item)` / `onLaneClick(lane)`.
- `selectedItemId`: when set, the selected bar is emphasized and others dimmed — mirrors the
  dependency graph's selection model for cross-view consistency.
- `onItemMove` exists in the type surface so the API is stable, but no drag handler is implemented.
  This is the seam where a future drag emits `onItemMove` → the app builds a `PlanPatch`.

## Dashboard Rewire

`programme-dashboard.tsx`:

- Delete the inline `ProgrammeFrame` Gantt markup.
- Map dummy `EventorchData` → generic props inline at the call site:
  - Synthesize a 12-day `range` (a fixed reference window so the existing look is preserved exactly).
  - Convert each `EventorchProgrammeTask` `start`/`span` (column units, 0–12) into `start`/`end`
    dates within that window.
  - `workstreams` → `lanes` (id, name → label, tone → accent, services/progress → meta/progress).
  - `programmeTasks` → `items` (lane, label, tone, row, derived start/end dates).
- The existing `Milestones` block stays as-is (out of scope to fold into the Gantt this pass).
- Net visual result is identical to today; only the implementation moves into the shared component.

## Testing & Verification

- `gantt-scale.test.ts` (vitest) covers the pure date→position math: in-range positioning, range
  boundaries, zero-width / inverted range guard, and out-of-range clamping.
- `pnpm --filter @eventorch/ui typecheck`, `lint`, and `test` pass.
- Manually run the dashboard at the coordination route and confirm it renders identical to the
  pre-refactor Gantt.

## Out of Scope (YAGNI — explicitly deferred)

- Drag-to-reschedule implementation (only the `onItemMove` API seam exists).
- Real `PlanningDashboardSnapshot` wiring (dashboard stays on dummy data this pass).
- The scheduling engine (dates / cascade / float).
- The `PlanPatch` apply pipeline.
- Zoom controls beyond the `granularity` prop; virtualization; auto row-stacking.

## Risks & Notes

- The export glob `"./lib/*"` resolves nested folder index files in this monorepo (proven by existing
  `@eventorch/ui/lib/dashboard` imports). The `gantt/index.ts` barrel follows that same pattern.
- Keeping the data contract date-based (not unit-based) is deliberate: it is the contract the real
  scheduling engine will produce, so no API churn when we swap dummy data for the snapshot later.