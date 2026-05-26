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
