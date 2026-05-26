# Current Feature Context

**Feature Name**: Corporate event catalog and derived progress
**Status**: Complete (Tasks 1-18 implemented)
**Started**: 2026-05-26T13:59:40+01:00
**Completed**: 2026-05-26T16:20:00+01:00
**Workflow**: Codex backend-implementer sequential execution

## Completed Tasks

- [x] Task 1: Catalog value records (EventCatalogEntry, WorkstreamTemplate, RiskTemplate)
- [x] Task 2: EventPlanningCatalog interface
- [x] Task 3: EventPlanningCatalogRegistry
- [x] Task 4: CorporateEventCatalog — baseline services
- [x] Task 5: Per-subtype service extras (all 19 subtypes)
- [x] Task 6: Workstream templates
- [x] Task 7: Default risk templates
- [x] Task 8: Conditional adders
- [x] Task 9: mergeWithCatalog in PlanningServiceNormalizer
- [x] Task 10: Catalog integration in CorporatePlanGenerationService
- [x] Task 11: Extend PlanGenerationPrompt with CatalogServiceHint/CatalogWorkstreamHint
- [x] Task 12: Wire catalog into generatePlan + rewrite deterministicPlanGeneration + delete dead code
- [x] Task 13: Update DeepSeek plan generation system prompt with catalog-usage rules
- [x] Task 14: ProgressCalculator
- [x] Task 15: DTO additions (progressPercent, linkedRiskIds, maxRiskImpact, planProgressPercent)
- [x] Task 16: Wire progress into PlanningDashboardSnapshotService
- [x] Task 17: Drop Workstream.serviceIdsJson (Flyway V21 + entity + usage removal)
- [x] Task 18: E2E test (CorporatePlanGenerationE2eTest)

## Verification

- `./gradlew clean compileJava` — BUILD SUCCESSFUL
- `./gradlew test` — BUILD SUCCESSFUL, all tests pass
