# Structured ServiceRequirement Model Assessment

**Author**: Codex
**Date**: 2026-05-25T09:46:24+01:00
**Scope**: Planning/architecture investigation before coding for the proposed structured service model.

## Outcome

- Inspected shared memory/state, blackbox constraints, architecture context, backend planning model, AI gateway prompts/parsers, persistence schema, dashboard snapshot, frontend types, and current planning service UI.
- Confirmed the proposal is directionally correct and compatible with the current architecture.
- Confirmed current services are still shallow and not yet sufficient as first-class operational capability objects.
- Wrote the phased refactor plan to `current-feature.md`.

## Files Touched

- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`

## Verification

- No production code changed.
- No tests run; this was an inspection and planning chunk only.

## Next Step

- Implement additive backend service contract/types, normalization/migration support, validation, then update AI prompts and frontend contract.

## Implementation Start

**Date**: 2026-05-25T10:14:38+01:00

- User approved beginning the refactor.
- Starting with backend structured service contract/persistence/parser/normalizer before frontend UI changes.

## Continuation

**Date**: 2026-05-25T10:43:07+01:00

- User asked to continue the active loop.
- Resuming Phase 4: backend structured service contract/persistence/parser/normalizer.
- First action is to inspect existing planning backend classes, migrations, AI parser, and dashboard snapshot before editing.

## Backend Structured Service Contract

**Date**: 2026-05-25T10:57:28+01:00

- Completed the backend structured service model slice.
- Added a deterministic normalizer for legacy/shallow service outputs, stable service IDs, enum normalization, provider defaults, signed-contract evidence checks, typed dependency repair, and validation warnings.
- Updated AI plan-generation prompt and parser to accept structured services and typed relationships.
- Extended dashboard snapshot response mapping to expose structured service fields and relationship IDs.
- Added `V18__structured_service_requirements.sql` for additive structured-service schema changes.

**Files Changed / Created**

- `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/PlanningServiceNormalizer.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/CorporatePlanGenerationService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/PlanningDashboardSnapshotService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/model/PlanningPlanGeneration.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/infrastructure/DeepSeekCorporateEventGateway.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/interfaces/dto/PlanningDashboardSnapshotResponse.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/domain/enums/ServiceReadinessValue.java`
- `server/src/main/resources/db/migration/V18__structured_service_requirements.sql`
- `server/src/test/java/org/i19n/eventorch/modules/event/application/extraction/PlanningServiceNormalizerTest.java`

**Verification**

- `./gradlew compileJava` passed.
- `./gradlew test --tests org.i19n.eventorch.modules.event.application.extraction.PlanningServiceNormalizerTest` passed.
- `./gradlew test` passed.

**Next Step**

- Update frontend corporate planning types and service UI to consume structured service fields.

## Structured Service Model Completion

**Date**: 2026-05-25T11:12:27+01:00

- Completed frontend contract and UI consumption for structured planning services.
- Updated `corporate-planning.ts` with structured service/provider/scope/requirement/deliverable/readiness/lifecycle/dependency/risk types.
- Updated planning service card/detail UI to show owner, provider, contract, planning readiness, scope known/unknowns, requirements, deliverables, linked risks, linked missing fields, budget links, programme links, and typed dependencies.
- Updated legacy graph adapter to prefer typed dependency service IDs.
- Updated workstream, risk, and review panels with linked-service counts.
- Updated `.ai/context/systems.md` to include the Corporate Planning structured service system.
- Read readiness checklist before marking the feature done.

**Files Changed / Created In This Chunk**

- `.ai/context/systems.md`
- `client/apps/eventorch-app/src/modules/events/types/corporate-planning.ts`
- `client/apps/eventorch-app/src/modules/events/hooks/use-planning-snapshot.ts`
- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-service-card.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/service-detail.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/service-scope-list.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/service-signal-list.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/corporate-planning/planning-workstreams-panel.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/corporate-planning/planning-risk-graph-panel.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/corporate-planning/planning-review-panel.tsx`

**Verification**

- `pnpm --filter eventorch typecheck` passed.
- `pnpm --filter eventorch lint` passed.
- `pnpm --filter eventorch build` passed after rerunning outside the sandbox because Turbopack tried to bind a port during CSS processing.
- `git diff --check` passed.

**Residual Follow-Up**

- Add endpoint integration coverage for generated structured plan and dashboard snapshot contracts.
- Add frontend component tests for the structured service card/detail states.

## Migration Checksum Bugfix

**Date**: 2026-05-25T11:16:24+01:00

- User reported local Spring Boot startup failure from Flyway checksum mismatch on migration version 17.
- Root cause: `V17__service_requirement_timing.sql` was edited after it had already been applied locally.
- Fixed by restoring V17 to the previously applied SQL. The project already sets Flyway `schemas` and `default-schema` to `eventorch`, so the unqualified table name is valid.
- Verified with `./gradlew bootRun`: Flyway validated 18 migrations, applied V18, and the application reached `Started EventorchApplication`.
- Stopped the verification `bootRun` process after startup.

## Extraction Failure Diagnosis Start

**Date**: 2026-05-25T11:42:22+01:00

- User asked why the database `extraction_results` table shows `FAILED_EXTRACTION`.
- Starting blackbox bugfix reproduce/diagnose flow.
- First checks: backend write paths for `FAILED_EXTRACTION`, AI gateway empty-result paths, and latest local database rows.

## Logout Implementation Start

**Date**: 2026-05-25T11:48:10+01:00

- User interrupted the extraction diagnosis and asked to implement logout.
- Switching to a one-off blackbox task for auth logout.
- First checks: backend auth endpoints/services, refresh-token revocation support, Next.js auth route handlers, frontend token manager, and dashboard logout trigger.

## Logout Implementation Complete

**Date**: 2026-05-25T11:53:02+01:00

- Confirmed backend `/api/v1/authentication/logout` and BFF `/api/auth/logout` already revoke the refresh token and clear auth cookies.
- Added `LogoutButton` in the auth module and mounted it in the authenticated dashboard layout.
- Updated logout navigation to use `router.replace('/login')`.
- Verification passed: `pnpm --filter eventorch typecheck`, `pnpm --filter eventorch lint`, `pnpm --filter eventorch test`, `pnpm --filter eventorch build`, and `git diff --check`.
- Dev server start was attempted; port `3003` is already occupied by an existing Next dev process, so no duplicate server was left running.

**Files Changed / Created**

- `client/apps/eventorch-app/app/(dashboard)/layout.tsx`
- `client/apps/eventorch-app/src/modules/auth/components/logout-button.tsx`
- `client/apps/eventorch-app/src/modules/auth/hooks/use-logout.ts`
- `client/apps/eventorch-app/src/modules/auth/index.ts`
