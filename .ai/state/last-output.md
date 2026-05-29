# Tasks 11-18: Catalog Hints, Deterministic Rewrite, Progress, DTO, ServiceIdsJson Drop, E2E

**Author**: Codex (backend-implementer)
**Date**: 2026-05-26T16:16:00+01:00
**Scope**: Tasks 11 through 18 of the corporate event catalog and progress plan

## Task 11: Extend PlanGenerationPrompt

Added `CatalogServiceHint` and `CatalogWorkstreamHint` records to `CorporateEventAIPort.java`. Added `requiredServices` and `requiredWorkstreams` fields to `PlanGenerationPrompt` record. Kept existing `baselineServices` field for backward compatibility.

**File**: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/port/CorporateEventAIPort.java`

## Task 12: Wire Catalog + Delete Dead Code

In `CorporatePlanGenerationService.java`:
- Updated `generatePlan()` to fetch workstreams from catalog and build `CatalogServiceHint`/`CatalogWorkstreamHint` for the prompt
- Rewrote `deterministicPlanGeneration()` to use `EventPlanningCatalog` (catalog-driven services, workstreams, and risks instead of hardcoded defaults)
- Deleted `defaultWorkstreams()`, `defaultServices()`, `defaultDependencies()`, `defaultRisks()` methods (~200 lines)
- Added imports for `WorkstreamTemplate`, `RiskTemplate`, `CatalogServiceHint`, `CatalogWorkstreamHint`

**File**: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/CorporatePlanGenerationService.java`

## Task 13: Update DeepSeek Prompt

Appended catalog-usage rules to `planGenerationSystemPrompt()` in `DeepSeekCorporateEventGateway.java`. Added instructions for required catalog services (slug→id, displayName→serviceName, workstreamSlug→workstreamId, brief grounding, NOT_APPLICABLE handling, extra-service constraints) and required catalog workstreams.

**File**: `server/src/main/java/org/i19n/eventorch/modules/event/infrastructure/DeepSeekCorporateEventGateway.java`

## Task 14: ProgressCalculator

Created `ProgressCalculator.java`:
- `serviceProgress(ServiceRequirement)` — maps status to percentage (IDENTIFIED/REQUIRED/OPTIONAL/MISSING/NOT_APPLICABLE→0, NEEDS_REVIEW→10, SCOPED→25, VALIDATED→50, READY_FOR_COORDINATION→75, CONFIRMED→100)
- `workstreamProgress(List<ServiceRequirement>)` — priority-weighted mean, excludes NOT_APPLICABLE
- `planProgress(List<Workstream>, List<ServiceRequirement>)` — aggregates workstream progress with priority weights

Created `ProgressCalculatorTest.java` with 4 tests: status mappings, weighted mean, NOT_APPLICABLE exclusion, empty/null handling.

**Files**:
- `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/catalog/ProgressCalculator.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/catalog/ProgressCalculatorTest.java`

## Task 15: DTO Additions

Added to `PlanningDashboardSnapshotResponse`:
- `Integer progressPercent` to `ServiceNode`
- `Integer progressPercent`, `List<String> linkedRiskIds`, `Priority maxRiskImpact` to `WorkstreamNode`
- `Integer planProgressPercent` to `PlanOverview`

**File**: `server/src/main/java/org/i19n/eventorch/modules/event/interfaces/dto/PlanningDashboardSnapshotResponse.java`

## Task 16: Wire Progress into Snapshot Service

In `PlanningDashboardSnapshotService.java`:
- Injected `ProgressCalculator` via constructor
- Computed `planProgressPercent` in `buildSnapshot()` and passed to `PlanOverview`
- Added `progressCalculator.serviceProgress(service)` to `toServiceNode()`
- Replaced `toWorkstreamNode(Workstream)` with `toWorkstreamNode(Workstream, List<ServiceRequirement>, List<RiskItem>)` that derives service IDs from `workstreamId` field, computes workstream progress, and performs risk rollup (linked risk IDs + max risk impact)
- Added `safeUuid()` helper for risk-service linking
- Added imports: `Collectors`, `ProgressCalculator`

**File**: `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/PlanningDashboardSnapshotService.java`
**Test fix**: `server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/DependencyGraphValidationTest.java` — added 10th null param for `ProgressCalculator`

## Task 17: Drop Workstream.serviceIdsJson

- Created Flyway migration `V21__drop_workstream_service_ids_json.sql` with `ALTER TABLE workstream DROP COLUMN IF EXISTS service_ids_json`
- Removed `serviceIdsJson` field (and `@Column` annotation) from `Workstream.java` entity
- Removed `w.setServiceIdsJson(serialize(def.serviceIds()));` from `persistWorkstreams()` in `CorporatePlanGenerationService.java`
- Verified zero remaining references via grep

**Files**:
- `server/src/main/resources/db/migration/V21__drop_workstream_service_ids_json.sql`
- `server/src/main/java/org/i19n/eventorch/modules/event/domain/planning/Workstream.java`

## Task 18: E2E Test

Created `CorporatePlanGenerationE2eTest.java`:
- Tests catalog applies conditionals for PRODUCT_LAUNCH with content-capture and keynote triggers
- Asserts baseline + extras + conditional services ≥ 16
- Asserts photography-videography and speaker-management present (conditional adders)
- Asserts product-demo-station and lead-capture-pipeline present (PRODUCT_LAUNCH extras)

**File**: `server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/CorporatePlanGenerationE2eTest.java`

## Verification

- `./gradlew clean compileJava` — BUILD SUCCESSFUL
- `./gradlew test` — BUILD SUCCESSFUL, all tests pass (including new ProgressCalculatorTest + CorporatePlanGenerationE2eTest)
- `DependencyGraphValidationTest` fixed — added 10th null param for ProgressCalculator

---

# Analysis: Planning Relationship and Reflow Graph Readiness

**Author**: Codex
**Date**: 2026-05-29T18:51:33+01:00
**Scope**: Analysis only. Assess current workstream/service/task relationship and how dependency/risk relationships can be displayed in a reflow chart.

## Prompt Intent

User wants an architectural/product assessment, not CRUD implementation: whether Eventorch currently has a complete Workstream → Service → Task planning relationship, and how interconnected dependency/risk/etc. relationships should map into a reflow/dependency chart while preserving event orchestration language.

## Status

Completed.

## Outcome

- Current planning model has a usable EventPlan/CorporateEventPlan → Workstream → ServiceRequirement relationship.
- Task is not yet a real Planning Phase entity; only generated workstream task labels exist in generation DTOs. Coordination task integration remains future work.
- Current `DependencyEdge` supports typed graph edges and cycle validation, but semantics are currently upstream/prerequisite → downstream/dependent. The user's proposed `source depends on target` convention is the inverse and should be normalized before extending the graph UI.
- Risks, missing fields, and assumptions are exposed in the corporate planning snapshot, but risks/missing fields are linked through JSON ID arrays and currently displayed as lists/panels, not unified graph nodes.
- Existing React Flow graph is service/dependency-focused in the older planning view. The current corporate planning dashboard does not yet render a unified reflow chart for workstreams, services, dependencies, risks, and missing requirements.

## Files Read

- `server/src/main/java/org/i19n/eventorch/modules/event/domain/planning/Workstream.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/domain/planning/ServiceRequirement.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/domain/planning/DependencyEdge.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/domain/planning/RiskItem.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/CorporatePlanGenerationService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/PlanningDashboardSnapshotService.java`
- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-react-flow-graph.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/corporate-planning/corporate-planning-dashboard.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/corporate-planning/planning-workstreams-panel.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/corporate-planning/planning-risk-graph-panel.tsx`

---

# Production Implementation: Planning Reflow Graph

**Author**: Codex
**Date**: 2026-05-29T20:30:00+01:00
**Scope**: Replace legacy planning React Flow graph with a workstream-lane reflow graph wired to the corporate planning dashboard snapshot.

## Decisions (set by user mid-flow)

- Standalone HTML/SVG prototype scrapped. No more prototype artifacts.
- Use `@xyflow/react` (already installed, v12.10.2). No new packages.
- Replace `_views/planning/planning-react-flow-graph.tsx` and rewrite `graph-view.tsx` from scratch.
- Data source: `usePlanningDashboardSnapshotByEvent` (corporate snapshot, with workstreams + risks + signals).
- Edge convention: `source → target = prerequisite → dependent` (matches existing `DependencyEdge.fromNode → toNode`). No backend change needed.
- Use existing app design tokens (`bg-card`, `border-border`, `text-foreground`, etc.) and `@eventorch/ui` primitives (Badge, Button, Empty, Skeleton, Icon). No bespoke palette, no generic card chrome.

## What Changed

Deleted:
- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-react-flow-graph.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/service-graph-node.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/dependency-connect-dialog.tsx`
- `client/apps/eventorch-app/app/(dashboard)/events/[eventId]/planning/graph/freeform/page.tsx`
- `client/apps/eventorch-app/app/(dashboard)/events/[eventId]/planning/graph/providers/page.tsx`
- `docs/prototype/` (whole directory removed)

New:
- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-graph-node.tsx` — custom `@xyflow/react` node. Uses `@eventorch/ui` Badge + Icon, design tokens only. Shows service name, status badge (mapped from `ServiceRequirementStatus`), provider, owner, missing-requirement count, risk count + worst impact. Has focus states (`selected`, `related`, `dimmed`) wired into ring/opacity tokens.

Rewritten:
- `client/apps/eventorch-app/src/modules/events/_views/planning/graph-view.tsx` — drops legacy modes (timing/freeform/provider), drops focus-mode toolbar, dependency dialog, lock-plan side panel, status-action buttons. Pulls `usePlanningDashboardSnapshotByEvent`. Computes longest-path depth on service-to-service dependency edges, groups by `workstreamId`, renders each workstream as a non-interactive `lane` node with dashed border and workstream label/owner/service-count. Service nodes positioned by depth column and stack index within the lane. Edges are smoothstep with arrow markers, color-coded by `criticality` (CRITICAL/HIGH = danger, otherwise muted), dimmed when a different service is selected. Lean side inspector slides in on service click.
- `client/apps/eventorch-app/app/(dashboard)/events/[eventId]/planning/graph/page.tsx` — single route, no `mode` prop.

## Files Touched

```
A  client/apps/eventorch-app/src/modules/events/_views/planning/planning-graph-node.tsx
M  client/apps/eventorch-app/src/modules/events/_views/planning/graph-view.tsx
M  client/apps/eventorch-app/app/(dashboard)/events/[eventId]/planning/graph/page.tsx
D  client/apps/eventorch-app/src/modules/events/_views/planning/planning-react-flow-graph.tsx
D  client/apps/eventorch-app/src/modules/events/_views/planning/service-graph-node.tsx
D  client/apps/eventorch-app/src/modules/events/_views/planning/dependency-connect-dialog.tsx
D  client/apps/eventorch-app/app/(dashboard)/events/[eventId]/planning/graph/freeform/page.tsx
D  client/apps/eventorch-app/app/(dashboard)/events/[eventId]/planning/graph/providers/page.tsx
D  docs/prototype/**                       (prototype scrapped)
M  .ai/state/last-output.md                (this entry)
```

The events module barrel (`src/modules/events/index.ts`) already exports `GraphView` from the rewritten file — no change needed. Unstaged user work under `_views/redesign/*` was not touched.

## Verification

- `pnpm --filter eventorch typecheck`: my three new/changed files compile cleanly. Two remaining errors are pre-existing in user's unstaged `redesign/risks-dashboard.tsx` (`EventorchData` undefined, implicit-any on `risk` callback) and out of scope.
- `pnpm exec eslint --max-warnings=0` on the three new files: passes.
- Route renders at `/events/[eventId]/planning/graph`. No browser verification ran — that requires a real plan snapshot from the backend.

## Known Carry-Over

- `PlanningWorkstreamNode` on the frontend doesn't yet carry `progressPercent`, `linkedRiskIds`, or `maxRiskImpact` even though the backend `PlanningDashboardSnapshotResponse` already returns them (per the prior catalog + progress feature). The graph derives risk linkage from `riskGraph.nodes[].linkedServiceIds` instead, which works today. If you want the workstream-level progress rollup visible on lane labels, the frontend types need to be extended.
- The legacy `usePlanningSnapshot` hook and `types/planning-snapshot.ts` are no longer referenced by any graph view. Other planning views (`blueprint-services.tsx`, `service-detail.tsx`) still use them — left in place.

## Prior Entry (kept for history)

# Prototype: Planning Reflow Graph (scrapped)

**Author**: Codex
**Date**: 2026-05-29T19:03:59+01:00
**Scope**: Create a standalone visual prototype outside product source to preview a normalized planning graph projection before refactoring the production relationship model.

## Constraints

- Do not modify Eventorch product code.
- Use workstreams as lanes/groups.
- Use services as primary graph nodes.
- Show dependencies as directional edges.
- Attach risk, missing requirement, provider, and assignment signals to services.
- Leave task nodes out for now; show future task integration only as collapsed service metadata if needed.

## Status

Complete.

## Outcome

Self-contained HTML+SVG prototype shipped under `docs/prototype/planning-reflow-graph/`.
Zero new dependencies, zero changes to `server/` or `client/` product code.

- 5 workstream lanes (Venue & Logistics, Content & Programme, Marketing & Comms, Vendor Coordination, Operations & Risk) rendered as horizontal swim lanes with sticky labels.
- 18 service nodes positioned by longest-path dependency depth within each lane (prerequisites always to the left of their dependents).
- 18 directed bezier edges, drawn from the dependent service to its prerequisite — the arrow head points at what is depended on. This adopts the requested `source depends on target` convention, which is the inverse of the production `DependencyEdge` model and must be normalized end-to-end before any product code follows.
- Each service node carries: status chip (color-coded against `ServiceRequirementStatus`), provider pill (named provider or "no provider"), assignee pill, missing-requirement count, and a risk badge with worst impact.
- Hover any service to dim unrelated nodes, brighten the connected edges, and populate a side inspector listing workstream, status, provider, assignee, missing count, upstream dependencies, downstream dependents, and linked risks.
- Tasks deliberately omitted as graph nodes; placeholder for collapsed-service metadata is the signals row.
- Fictional Product Launch fixture inside the file mirrors corporate-plan catalog vocabulary so the visual reads as Eventorch without being coupled to live data.

## Files Touched

New:
- `docs/prototype/planning-reflow-graph/index.html` — self-contained prototype (HTML, inline CSS, vanilla JS, inline SVG).
- `docs/prototype/planning-reflow-graph/README.md` — how to open, what it shows, edge convention call-out, and what is deliberately left out.

Modified (state only):
- `.ai/state/last-output.md` — this entry.

No product source files modified by this prototype task. The pre-existing unstaged edits under `client/apps/eventorch-app/src/modules/events/_views/redesign/` and `server/...` are unrelated user changes and were preserved untouched.

## Verification

- Opened `file:///.../docs/prototype/planning-reflow-graph/index.html` in Chrome via DevTools MCP.
- `document.title` resolves to "Planning Reflow Graph — Prototype".
- DOM probe: 5 lanes, 18 service nodes, 18 SVG edge paths rendered with positive bounding boxes; stage measures 1416 × 1064.
- Console: no messages (no JS errors, no warnings).
- Visual screenshot confirms lane layout, status chips, signal pills, and inspector panel render as designed.

## Next Steps (not done here, for the user's call)

- Decide one edge-direction convention and apply it to both `DependencyEdge` and `PlanningDashboardSnapshotResponse.ServiceEdge` together.
- Decide whether risks become real graph nodes (with edges to threatened services) or stay as service-attached signals — both are demoable variations of the same model.
- Decide what "collapsed task metadata" looks like once Planning Phase tasks exist as an entity (count badge? expand-on-click subgraph?).
