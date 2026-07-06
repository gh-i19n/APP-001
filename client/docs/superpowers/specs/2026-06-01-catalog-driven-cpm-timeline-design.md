# Catalog-Driven CPM Timeline — Design

**Date:** 2026-06-01
**Status:** Approved for planning
**Sub-project:** A of 2 (the other being the editable graph workspace)

## Goal

Turn the planning timeline from a heuristic illustration into a schedule a planner
can actually trust. Replace the hardcoded duration/lead-time guesses in
`scheduling-engine.ts` with real per-service timing data sourced from the event
catalog, and compute the schedule with the Critical Path Method (CPM) so that the
Gantt and the graph's critical-path lens are driven by one correct model that also
exposes float (slack).

## Non-goals

- Editing the schedule (that is sub-project B, the editable workspace).
- Persisting computed dates as authoritative plan data (dates remain a live-computed
  frontend view; a future "baseline/commit" feature can persist them).
- Per-dependency lag modelling (`lag = 0`, finish-to-start only, for now).
- Annotating every event subtype's catalog. Only the built `CORPORATE_CONFERENCE`
  slice is annotated; everything else uses the existing bucket fallback.

## Decisions (from brainstorming)

| Decision                 | Choice                                                                                               |
| ------------------------ | ---------------------------------------------------------------------------------------------------- |
| Scheduling model         | Backward CPM anchored on the event date                                                              |
| CPM formulation          | Deadline-driven backward pass (per-service finish-by offsets)                                        |
| Where the engine runs    | Frontend — evolve the existing `scheduling-engine.ts`                                                |
| Date authority           | Live-computed view, not persisted                                                                    |
| Catalog data scope       | Annotate `CORPORATE_CONFERENCE` only; bucket fallback elsewhere                                      |
| Dependency lag           | None (`lag = 0`) for now                                                                             |
| Graph critical-path lens | Rewired to consume the engine output (reconciliation included)                                       |
| Float on the Gantt       | Critical-tone + tooltip first; trailing slack bars only if the Gantt component already supports them |

## Architecture & data flow

```
CorporateEventCatalog (backend)          ← add durationDays + finishByOffsetDays per entry
        │  plan generation lifts catalog → ServiceRequirement rows (unchanged)
        ▼
PlanningDashboardSnapshotService          ← resolve duration/offset by slug at snapshot-build time
        │                                    (null when service has no catalog match)
        ▼
PlanningServiceNode (snapshot DTO)        ← + durationDays:number|null, finishByOffsetDays:number|null
        │
        ▼
scheduling-engine.ts  ──CPM──▶  Schedule { items[+floatDays,+critical], range, criticalServiceIds, criticalEdgeIds }
        │                                            │
        ▼                                            ▼
   Gantt view (critical tone + float)      Graph critical-path lens (consumes same output)
```

**No DB migration (primary path).** The snapshot service resolves `durationDays` and
`finishByOffsetDays` from the catalog _by slug_ at read time, consistent with the
snapshot already being a pure projection. Catalog-matched services receive real
numbers; custom/AI-added services resolve to `null`, which is exactly the bucket
fallback path.

**Migration fallback (only if needed).** The plan step must verify that a
`ServiceRequirement` reliably carries its originating catalog slug (or that
`serviceCode` maps deterministically to a catalog `slug`). If that linkage does not
exist, persist `durationDays` and `finishByOffsetDays` as two nullable columns on
`ServiceRequirement`, populated during plan generation. This is the only scenario
that introduces a migration.

## Components

### 1. Backend — catalog timing fields

- `EventCatalogEntry.java` (record): add `Integer durationDays`, `Integer finishByOffsetDays`.
  `finishByOffsetDays` = number of days **before** the event day by which the service
  must be complete. Both nullable so un-annotated entries compile unchanged.
- `CorporateEventCatalog.java`: populate the two values for the corporate-conference
  entries with domain-sensible numbers (e.g. venue ≈ 5d work / finish-by T-90;
  catering ≈ 3d / finish-by T-2). Entries left null fall through to the bucket fallback.
- `PlanningDashboardSnapshotResponse` service DTO + its mapper in
  `PlanningDashboardSnapshotService`: add the two nullable ints, resolved from the
  catalog by slug. Null when no catalog match.

### 2. Snapshot contract (frontend types)

- `corporate-planning.ts`, `PlanningServiceNode`: add
  `readonly durationDays: number | null` and
  `readonly finishByOffsetDays: number | null`. No other shape change.

### 3. The CPM engine (`scheduling-engine.ts`)

Rewrite the body as a pure function. Keep the existing heuristic constants
(`BUCKET_DURATION_DAYS`, `PRE_WINDOW_DAYS`, etc.) but demote them to fallbacks.

1. **Resolve per-service inputs.**
   `duration = durationDays ?? BUCKET_DURATION_DAYS[timing]`.
   `deadline = finishByOffsetDays != null ? eventDay − offset : regionEnd(timing)`
   (today's `regionFor` becomes the fallback anchor).
2. **Acyclicity.** Reuse the depth-based forward-edge filter (only edges where
   `targetDepth > sourceDepth`) to break any cycles in the dependency data — the same
   guard `layoutCriticalPath` already uses in `planning-graph.tsx`.
3. **Forward pass.** `earlyStart = max(predecessors' earlyFinish)`;
   `earlyFinish = earlyStart + duration`. Roots anchor as early as dependencies
   allow, bounded by `range.start`.
4. **Backward pass.**
   `lateFinish = min(deadline, min over successors of (lateStart − lag))`, `lag = 0`;
   `lateStart = lateFinish − duration`.
5. **Float & critical.** `floatDays = lateStart − earlyStart`;
   `critical = |floatDays| < 1 day`. Emit the zero-float chain as
   `criticalServiceIds` and `criticalEdgeIds`.
6. **Output.** `Schedule.items` gain `floatDays:number` and `critical:boolean`;
   `Schedule` gains `criticalServiceIds:Set<string>` and `criticalEdgeIds:Set<string>`.

**Negative float is surfaced, not clamped.** If a service's deadline is earlier than
its dependency chain allows, float goes negative — an infeasible (over-constrained)
schedule. This is the single most valuable signal a planner can get, so it is
rendered distinctly rather than hidden.

### 4. Consumption

- **Gantt** (`graph-view.tsx` + `@eventorch/ui/lib/gantt`): critical items rendered
  with the existing `risk`/accent `GanttTone`; float shown in the row tooltip first.
  Trailing slack bars (early-finish → late-finish) added only if the Gantt component
  already supports a secondary bar; otherwise deferred. Negative-float items flagged
  distinctly (e.g. a conflict marker).
- **Graph critical-path lens** (`planning-graph.tsx`, `layoutCriticalPath`): stop
  computing its own criticality-weighted longest path; consume
  `schedule.criticalServiceIds` / `criticalEdgeIds` instead. One definition of
  "critical" across both views. This removes the two-competing-critical-paths
  inconsistency.

## Error handling & edge cases

- No event start date → `buildSchedule` returns `null` (current behaviour; existing
  empty-state UI in `graph-view.tsx` handles it).
- Service with neither catalog data nor a known timing bucket → bucket fallback;
  never crashes.
- Dependency cycles → back-edges dropped by the depth filter; no infinite loop.
- Over-constrained chain → negative float emitted and surfaced.

## Testing

Extend `scheduling-engine.test.ts` (pure function, high-value unit tests):

- **Linear chain:** hand-computed early/late/float; zero-float services are critical.
- **Diamond dependency:** longer path is critical; shorter path has positive float.
- **Heterogeneous deadlines:** two services with different finish-by offsets pull to
  their own dates.
- **Fallback:** `durationDays` / `finishByOffsetDays` null → bucket values used.
- **Over-constraint:** tight deadline → negative float emitted.
- **Cycle guard:** back-edge ignored, terminates.

Existing model tests in `service-graph-model.test.ts` remain valid; verify the
depth/edge-resolution helpers are reused, not duplicated.

## Build sequence (high level — detailed plan to follow)

1. Add nullable timing fields to `EventCatalogEntry` + populate corporate-conference
   entries.
2. Thread the fields through the snapshot DTO/mapper (verify slug linkage; migration
   only if absent).
3. Add the two fields to the frontend `PlanningServiceNode` type.
4. Rewrite `scheduling-engine.ts` as deadline-driven CPM with float + critical output;
   write unit tests alongside.
5. Wire the Gantt to critical tone + float tooltip.
6. Rewire the graph critical-path lens to consume engine output; delete the old
   weighted-longest-path computation.
7. Verify: `pnpm --filter eventorch test`, typecheck, lint; backend tests for catalog
   - snapshot changes.
