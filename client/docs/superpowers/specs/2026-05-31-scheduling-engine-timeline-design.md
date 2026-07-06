# Scheduling Engine + Timeline View — Design

**Date:** 2026-05-31
**Status:** Approved (design), pending spec review
**Scope:** Build a pure provisional scheduling engine that turns a `PlanningDashboardSnapshot` into real calendar-positioned Gantt data, and a phase-agnostic `TimelineView` that renders it via the existing `@eventorch/ui/lib/gantt` component, mounted at a new `/planning/timeline` route.

**Builds on:** `2026-05-31-gantt-component-extraction-design.md` (the presentational `<Gantt/>` and its date-based contract).

## Context & Motivation

The dependency graph (`/planning/graph`) and service list (`/planning/services`) are planning windows into the snapshot, but there is no **time-axis** window backed by real data — the only Gantt today renders dummy data in the coordination programme dashboard. This slice adds the time window for the planning phase: a timeline that places real services on a real calendar anchored to the event date.

The catalog has **no per-service durations** today (confirmed: `EventCatalogEntry` is purely structural; `timingDetails` is always persisted null). So this slice uses a **provisional** scheduling model — believable, deterministic, and honest about being heuristic — designed so that when real durations later arrive (backend "option B": category-level `leadDays`), the engine swaps its duration source with **zero change** to `TimelineView` or `<Gantt/>` (the date-based contract absorbs it).

This is a planning-first slice to prove the timeline UX. It does NOT build interaction, cascade/what-if, float, real durations, or the coordination mount.

## Decisions (locked during brainstorming)

1. **Shared `TimelineView`** parameterized by `mode: 'planning' | 'coordination'`, built phase-agnostic but mounted **only** at `/planning/timeline` this slice (coordination reuse is a later slice).
2. **Provisional date derivation = timing region + dependency stagger.** The `timing` enum anchors the region on the calendar relative to the event date; dependency depth staggers services later within the region so dependent work cascades; fixed provisional duration per bucket.
3. **Render-only.** No selection, no inspector, no editing. `<Gantt/>`'s `onItemClick`/`selectedItemId` are left unused this slice.
4. **Do NOT refactor `planning-graph.tsx`** this slice — it has uncommitted in-flight changes. The shared model logic is implemented fresh in a new module (temporary duplication of the graph's resolution/depth logic); converging the graph onto it is an explicit follow-up.

## Architecture

```
PlanningDashboardSnapshot
        │
        ▼
service-graph-model.ts   (pure) id resolution + dependency depths + workstream grouping
        │
        ▼
scheduling-engine.ts     (pure) snapshot + now → { range, lanes, items, nowMarker } | null
        │
        ▼
TimelineView.tsx         reads snapshot (react-query), runs engine, renders states + <Gantt/>
        │
        ▼
<Gantt/>                 (already built, presentational)
```

Both `.ts` modules are pure (no React, no fetching) and unit-tested. `TimelineView` is the only React/data unit.

## File Structure

- Create `apps/eventorch-app/src/modules/events/_views/planning/service-graph-model.ts` — pure helpers.
- Create `apps/eventorch-app/src/modules/events/_views/planning/service-graph-model.test.ts`
- Create `apps/eventorch-app/src/modules/events/_views/planning/scheduling-engine.ts` — pure engine.
- Create `apps/eventorch-app/src/modules/events/_views/planning/scheduling-engine.test.ts`
- Create `apps/eventorch-app/src/modules/events/_views/planning/timeline-view.tsx` — `TimelineView`.
- Export `TimelineView` from the events module barrel (mirroring how `GraphView`/dashboards are exported — confirm the exact barrel during implementation).
- Create `apps/eventorch-app/app/(dashboard)/events/[eventId]/planning/timeline/page.tsx` — route mounting `<TimelineView mode="planning" />`.
- Modify the planning overview/nav (wherever `/planning/graph` is linked) to add a `/planning/timeline` entry.

Tests use vitest (the app package already runs vitest). All date math via `date-fns` (already available).

## Unit 1 — `service-graph-model.ts` (pure)

Mirrors the proven logic currently inside `planning-graph.tsx` (NOT extracted from it this slice). Exports:

- `buildServiceLookup(services): Map<string,string>` — maps every id form a backend link might use (DB uuid, `serviceCode`, `label`) to the canonical node id.
- `resolveServiceEdges(snapshot): { id, source, target, criticality }[]` — resolves `dependencyGraph.edges` (`fromId`/`fromNode`, `toId`/`toNode`) through the lookup to canonical service ids; drops edges that don't resolve to two distinct services.
- `computeDepths(services, edges): Map<string, number>` — longest-incoming-path depth per service, with a guard against cycles (bounded iteration, same as the graph).
- `groupByWorkstream(snapshot): { id, name, ownerRole, progress, serviceIds }[]` — groups services by workstream (matching `workstreamId` against workstream `id` OR `code`), plus an `Unassigned` group for orphans. Mirrors `workstreamGroups` in `planning-graph.tsx`.

Rationale: the timeline's lane assignment and dependency stagger MUST agree with the graph's edges/lanes; reusing the same resolution avoids divergence. Implemented fresh here only because the graph file is mid-change.

## Unit 2 — `scheduling-engine.ts` (pure)

Signature:

```ts
interface Schedule {
  readonly range: GanttRange;
  readonly lanes: GanttLane[];
  readonly items: GanttItem[];
  readonly nowMarker: Date;
}
function buildSchedule(
  snapshot: PlanningDashboardSnapshot,
  now: Date,
): Schedule | null;
```

`now` is a parameter (not `new Date()` inside) for deterministic tests; the call site passes today's date.

Provisional constants (module-level, named, commented as provisional-until-catalog-durations):

- `PRE_WINDOW_DAYS = 30`, `POST_WINDOW_DAYS = 14`
- `STAGGER_DAYS = 3` (per depth level)
- per-bucket provisional duration: `PRE_EVENT = 7`, `HYBRID = 5`, `EVENT_DAY = 1`, `POST_EVENT = 3` (days)

Algorithm:

1. **Anchor.** Parse `overview.startDate` → `eventStart`; `overview.endDate` → `eventEnd` (fall back to `eventStart` if end is null). If `startDate` is null/unparseable → **return `null`** (caller renders "event dates not set").
2. **Range.** `start = eventStart − PRE_WINDOW_DAYS`, `end = eventEnd + POST_WINDOW_DAYS`.
3. **Lanes.** `groupByWorkstream` → `GanttLane { id, label: name, accent: toneToBgClass(workstream priority/role→tone), meta: "N services", progress }`. The `Unassigned` group becomes a lane only if it has services.
4. **Depths.** `computeDepths` over `resolveServiceEdges(snapshot)`.
5. **Items.** For each service:
   - `region` from `timing`:
     - `PRE_EVENT` → `[range.start, eventStart]`
     - `HYBRID` → `[eventStart − HYBRID dur, eventEnd]`
     - `EVENT_DAY` → `[eventStart, eventEnd]`
     - `POST_EVENT` → `[eventEnd, range.end]`
     - unknown/missing timing → treat as `PRE_EVENT`
   - `start = regionStart + (depth × STAGGER_DAYS)` days, clamped to `< regionEnd`.
   - `end = min(start + bucketDuration days, regionEnd)`.
   - `laneId` = resolved workstream id (or the `Unassigned` lane id).
   - `tone`: `blocked/NOT_READY` → `risk`; has linked risk → `warn`; status in scoped+ set (`SCOPED|VALIDATED|READY_FOR_COORDINATION|CONFIRMED`) → `ok`; else `neutral`.
   - `row`: alternate (0/1) within each `(laneId, depth)` group to reduce overlap.
   - `label`: `service.label`. `id`: `service.id`.
6. **nowMarker** = `now`.

**Known provisional limitations (surface, do not hide):**

- Dense lanes (>2 services at the same depth in one lane) can still overlap given only 2 rows. Acceptable for provisional; logged as a code comment + noted in the spec's follow-ups.
- All durations/offsets are heuristic until catalog durations exist.

## Unit 3 — `TimelineView.tsx`

- Props: `{ mode: 'planning' | 'coordination' }`. This slice only mounts `mode="planning"`; `mode` currently affects only the header eyebrow text (e.g. "04 · Schedule" vs a coordination label). Reserved for later reuse.
- Reads `eventId` via `useParams`, snapshot via `usePlanningDashboardSnapshotByEvent(eventId)` (same hook the graph uses).
- States (mirror `GraphView`/`PlanningGraph`):
  - loading → skeleton/spinner panel
  - error / no snapshot → error panel with link back to `/planning`
  - snapshot present but `buildSchedule` returns `null` (no event dates) → empty panel: "Set the event dates to see the schedule," link back to planning overview.
  - snapshot with no services → empty panel: "No services to schedule yet."
- Header parallels `GraphView`: back-to-planning button, event name title, a count badge (`N services · event Mon DD–DD`). No toggles.
- `const schedule = useMemo(() => snapshot ? buildSchedule(snapshot, new Date()) : null, [snapshot])`. Render `<Gantt range={schedule.range} lanes={schedule.lanes} items={schedule.items} nowMarker={schedule.nowMarker} granularity="day" />`.
- Discoverability: add a `/planning/timeline` nav entry next to the existing graph link in the planning overview.

## Testing & Verification

- `service-graph-model.test.ts`: id resolution across uuid/serviceCode/label; edge resolution drops unresolved/self edges; `computeDepths` linear chain + diamond + cycle guard; `groupByWorkstream` matches by id and by code, and buckets orphans into `Unassigned`.
- `scheduling-engine.test.ts`: returns `null` when `startDate` null; range = pre/post windows around event; PRE/EVENT_DAY/POST/HYBRID region placement; depth stagger orders dependent services later; tone mapping for blocked/risk/scoped/neutral; `nowMarker === now`; bars clamp to region (no end past regionEnd); row alternation within a (lane, depth) group.
- `TimelineView`: app `typecheck` + `lint` clean; manual visual check at `/planning/timeline` shows lanes, cascading bars, today now-marker, weekend shading, and the empty states for no-dates / no-services.

## Out of Scope (YAGNI — explicitly deferred)

- Interaction: selection, click, shared inspector, editing.
- Cascade / what-if, float / critical-path overlays.
- Real catalog durations (backend "option B" category-level `leadDays`).
- Coordination mount of `TimelineView`.
- Converging `planning-graph.tsx` onto `service-graph-model.ts` (follow-up once the graph's in-flight changes land).
- Auto row-packing beyond 2 rows; timeline zoom/granularity controls.

## Risks & Notes

- **Logic duplication with `planning-graph.tsx`:** intentional and temporary (graph file is mid-change). Tracked as a follow-up so the two don't silently diverge.
- **Date parsing:** `overview.startDate`/`endDate` are nullable strings; parse defensively and treat unparseable as "no dates" (→ `null` → empty state).
- **Overlap in dense lanes:** accepted provisional limitation; surfaced, not hidden.
- **Contract stability:** the engine emits the same `GanttProps`-shaped data the dummy mapping does, so swapping provisional → real durations later is a single-module change.
