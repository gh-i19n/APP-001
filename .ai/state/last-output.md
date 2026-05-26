# Structured ServiceRequirement Model Assessment

**Author**: Codex
**Date**: 2026-05-25T09:46:24+01:00
**Scope**: Planning/architecture investigation before coding for the proposed structured service model.

## Application State Analysis Start

**Date**: 2026-05-26T06:11:37+01:00

- User asked to analyse the current state of the application.
- Starting a blackbox task-style assessment after mandatory memory/state load.
- First checks: repo/worktree status, project structure, backend/frontend architecture, current known issues, recent feature state, and verification posture.

## Application State Analysis Complete

**Date**: 2026-05-26T06:19:49+01:00

- Current branch is `dev`; last commit is `bd91035 fix: reslved architecture issues`.
- Local app is running: Next dev server responds on `http://localhost:3003/login`; Spring Swagger UI responds on `http://localhost:8080/swagger-ui/index.html`.
- The completed client redesign is present: `/` renders `ExternalBriefPage`; dashboard routes use the new Eventorch redesign shell; `/events` and graph routes still exist separately.
- Current worktree is dirty beyond this state update: redesign shell/rail edits, UI token changes, `tsconfig.tsbuildinfo`, and an untracked planning-issues backend/frontend slice.
- The untracked planning-issues slice compiles and is wired into the rail, but it is not production-ready: frontend uses raw `fetch` instead of `HttpAdapter`, backend marks generated patches as applied without mutating the plan aggregates, and controller/service error paths use generic maps/exceptions.
- Existing production-readiness gaps remain: no Next middleware for server-side dashboard auth, hardcoded CORS origin, default local secrets in config/session code, sparse frontend tests, and stale client README template documentation.

**Verification**

- `./gradlew compileJava` passed.
- `./gradlew test` passed, with tasks reported up-to-date.
- `pnpm --dir client/apps/eventorch-app exec eslint . --max-warnings=0` passed.
- `pnpm --dir client/apps/eventorch-app exec tsc --noEmit --pretty false` passed.
- `pnpm --dir client/apps/eventorch-app exec vitest run --passWithNoTests` passed with no frontend test files found.
- `pnpm --dir client/apps/eventorch-app build` failed in sandbox due Turbopack process/port binding, then passed outside the sandbox.
- `git diff --check` passed.

**Next Step**

- Stabilize the planning-issues slice before treating the current worktree as releasable: route frontend calls through the existing event service/HttpAdapter pattern, add real patch application or rename the status semantics, add tests, and address auth/CORS/secrets readiness gaps.

## Planning Issues / Graph Bugfix Start

**Date**: 2026-05-26T07:07:39+01:00

- User asked to fix three concrete issues from the current-state assessment:
  frontend planning-issues raw `fetch`, backend issue-resolution patches being marked applied without mutating plan aggregates, and inert graph mutations.
- Starting blackbox bugfix workflow after mandatory memory/state/context load.
- First checks: current dirty worktree, corporate plan/service/risk/dependency models, event graph controllers, frontend service dependency registry, query keys, and existing mutation call sites.

## Planning Issues / Graph Bugfix Complete

**Date**: 2026-05-26T07:22:53+01:00

- Replaced planning-issues frontend raw `fetch` calls with the existing `CorporateEventPlanService` + service-hook/`HttpAdapter` pattern.
- Added typed planning issue and patch response contracts on both client and server.
- Added `PlanningIssuePatchApplier` so supported issue patches mutate persisted `ServiceRequirement` and `RiskItem` aggregates before being marked `APPLIED`; unsupported operations now become `FAILED` with `failureReason` instead of falsely resolving the issue.
- Updated planning issue resolution to resolve only when all generated patches apply; partial/failed patch application escalates the issue with patch details.
- Restored graph mutations by wiring dependency add/remove, service status changes, and plan lock actions to real backend-backed service methods with dashboard/snapshot/service/dependency query invalidation.
- Added corporate planning dependency create/delete endpoints and service methods.
- Added focused backend regression coverage for service patch application, risk patch application, and unsupported patch failure.

**Files Changed / Created In This Chunk**

- `client/apps/eventorch-app/src/lib/react-query/query-keys.ts`
- `client/apps/eventorch-app/src/modules/events/hooks/use-planning-issues.ts`
- `client/apps/eventorch-app/src/modules/events/hooks/use-planning-snapshot.ts`
- `client/apps/eventorch-app/src/modules/events/services/corporate-event-plan.service.ts`
- `client/apps/eventorch-app/src/modules/events/types/corporate-planning.ts`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/extraction/CorporatePlanGenerationService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/planning/PlanningIssuePatchApplier.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/planning/PlanningIssueResolutionService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/domain/planning/PlanPatch.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/interfaces/CorporateEventPlanController.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/interfaces/PlanningIssueController.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/interfaces/dto/CreatePlanningDependencyRequest.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/interfaces/dto/PlanPatchResponse.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/interfaces/dto/PlanningIssueResolutionResponse.java`
- `server/src/main/resources/db/migration/V19__planning_issues.sql`
- `server/src/test/java/org/i19n/eventorch/modules/event/application/planning/PlanningIssuePatchApplierTest.java`

**Verification**

- `./gradlew test` passed from `server/`.
- `pnpm --dir client/apps/eventorch-app exec tsc --noEmit --pretty false` passed.
- `pnpm --dir client/apps/eventorch-app exec eslint . --max-warnings=0` passed.
- `pnpm --dir client/apps/eventorch-app build` passed outside the sandbox after the sandboxed run failed on Turbopack local port binding.
- `git diff --check` passed.

**Notes**

- Existing unrelated dirty redesign/token files and build info files were not reverted.
- Current dependency mutation persists corporate `DependencyEdge` records; `lagDays` is accepted by the client service contract but is not persisted because the current corporate dependency entity has no lag field.

## Flyway V19 Checksum Bugfix Start

**Date**: 2026-05-26T07:32:49+01:00

- User reported Spring Boot startup failure from Flyway validation.
- Root cause signal from log: migration version 19 was already applied with checksum `-1176081516`, but the local `V19__planning_issues.sql` now resolves to `1327454596`.
- Applying the project migration rule: do not repair history or keep editing an already-applied migration as a code fix. Restore V19 to the applied shape and move later schema additions into a new V20 migration.

## Flyway V19 Checksum Bugfix Complete

**Date**: 2026-05-26T07:38:00+01:00

- Confirmed with Flyway's checksum calculator that removing only `plan_patch.failure_reason` and `plan_patch.updated_at` from V19 restores checksum `-1176081516`, matching the user's database log.
- Restored `server/src/main/resources/db/migration/V19__planning_issues.sql` to that applied shape.
- Added `server/src/main/resources/db/migration/V20__plan_patch_application_metadata.sql` for the two post-apply columns required by the current `PlanPatch` entity and automatic patch application flow.
- Verified backend startup with `./gradlew bootRun`: Flyway validated 20 migrations, applied V20, and the application reached `Started EventorchApplication`.
- Stopped the verification backend process after startup.

**Verification**

- `./gradlew bootRun` passed startup and migrated local DB to v20.
- `./gradlew test --tests org.i19n.eventorch.modules.event.application.planning.PlanningIssuePatchApplierTest` passed.
- `./gradlew test` passed.
- `git diff --check` passed.

## Missing-field Suggestion Badge Start

**Date**: 2026-05-26T08:02:42+01:00

- User clarified the intended UX: missing fields are suggestions, not resolvable planning issues.
- Starting frontend-only refactor to remove missing-field fallback from the rail and show missing-field suggestions as a reusable rotating badge at the bottom-left of the plan page only.
- First checks: reusable UI package exports, plan page composition, redesign rail fallback rendering, and dashboard data shape.

## Missing-field Suggestion Badge Complete

**Date**: 2026-05-26T08:12:46+01:00

- Added reusable `SuggestionBadge` at `client/packages/ui/src/components/suggestion-badge.tsx`.
- The badge accepts suggestions, cycles every 3 seconds by default, and fades text between suggestions.
- Updated the plan dashboard to render missing fields as bottom-left planning suggestions only.
- Removed the missing-field fallback from the orchestration rail, so "What needs you" now only shows real persisted planning issues or an empty planning-issue state.
- Restored generated `client/packages/ui/tsconfig.tsbuildinfo` after package verification touched it.

**Files Changed / Created In This Chunk**

- `client/packages/ui/src/components/suggestion-badge.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/redesign/plan-dashboard.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/redesign/orchestration-rail.tsx`
- `.ai/state/current-feature.md`
- `.ai/state/loop-status.md`
- `.ai/state/last-output.md`

**Verification**

- `pnpm --dir client/apps/eventorch-app exec tsc --noEmit --pretty false` passed.
- `pnpm --dir client/apps/eventorch-app exec eslint . --max-warnings=0` passed.
- `pnpm --dir client/packages/ui exec eslint src/components/suggestion-badge.tsx --max-warnings=0` passed.
- `pnpm --dir client/apps/eventorch-app build` passed outside the sandbox after the expected Turbopack sandbox port-binding failure.
- `git diff --check` passed.

**Notes**

- Full `client/packages/ui typecheck` and full `client/packages/ui lint` still fail on pre-existing unrelated package issues: stale `@workspace/ui` imports, implicit `any` items in older table/pagination code, and an unused `triggerClassName` warning.

## Suggestion Badge Cadence Adjustment

**Date**: 2026-05-26T08:17:31+01:00

- Updated reusable `SuggestionBadge` default interval from `3000ms` to `7000ms`.

**Verification**

- `pnpm --dir client/apps/eventorch-app exec tsc --noEmit --pretty false` passed.
- `pnpm --dir client/apps/eventorch-app exec eslint . --max-warnings=0` passed.
- `pnpm --dir client/packages/ui exec eslint src/components/suggestion-badge.tsx --max-warnings=0` passed.
- `git diff --check` passed.

## Client Redesign Start

**Date**: 2026-05-25T16:02:22+01:00

- User clarified the design-guide path as `docs/design-example`.
- Starting blackbox frontend-feature workflow for a full client redesign.
- Scope constraints: `/` becomes the external brief page, dashboard layout is replaced, `/events` and the service graph view are preserved unchanged.
- First checks: design example contents, app routes, dashboard layout, global styles, UI tokens, and current dirty frontend changes.

## Planning DoD Review Start

**Date**: 2026-05-25T15:36:10+01:00

- User asked to observe the implementation so far and assess whether it meets the planning-phase DoD.
- Starting blackbox review workflow after mandatory memory/state/context load.
- First checks: current dirty diff, prior structured planning output, workflow planner requirements, constraints, and readiness checklist.

## Planning DoD Review Complete

**Date**: 2026-05-25T15:39:56+01:00

- Verdict: current implementation is partial and does not yet meet the Planning Phase DoD.
- Product DoD is represented in `PlanningDashboardSnapshotService`, including plan generated, critical planning fields resolved, services defined, graph valid, dependency reasons complete, severe risks mitigated, readiness threshold met, and planner approved.
- Blocking gap: approval service method still only checks `EventPlanStatus.PLANNING_READY`, so backend approval is not tied to the computed DoD items.
- Blocking gap: current service-requirement update work adds an unvalidated `Map<String,Object>` patch path instead of using the typed `UpdateServiceRequirementRequest` DTO.
- Blocking gap: state/handoff artifacts were stale; `current-feature.md` still described logout while planning implementation changes were dirty.
- Coverage gap: only dependency graph validation is covered; no tests assert full DoD aggregation, approval blocking, or the new editable service requirement path.
- Verification passed: `./gradlew compileJava`, targeted `DependencyGraphValidationTest`, `pnpm --filter eventorch typecheck`, `pnpm --filter eventorch lint`, and `git diff --check`.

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

## Client Redesign Planning Assessment

**Date**: 2026-05-25T16:11:25+01:00

- Verdict: the current client redesign implementation does not yet meet the feature DoD.
- Discovery is sufficient to proceed: design guide route surfaces and preserved route boundaries are mapped.
- Current `/` still renders the old `HomePageView`; no external brief page has been wired.
- Dashboard routes still use the existing `EventWorkspaceShell`/`DashboardShell` structure.
- `/events` and service graph routes remain untouched, which matches the preservation constraint.
- New `.eventorch-design` scoped CSS tokens/classes exist in `app/globals.css`, but they are not consumed by any route and cover only part of the target guide.

**Next Step**

- Implement the new root brief page and new dashboard shell/screens against `docs/design-example`, keeping `/events` and service graph routes out of scope.

## Client Redesign Implementation Start

**Date**: 2026-05-25T16:16:56+01:00

- User approved implementation of everything necessary for the client redesign.
- Moving from scoped route planning into implementation.
- Route plan: `/` becomes the external brief page; event planning, services,
  coordination/programme, dependencies, risks/execution routes move to the new
  top-spine design shell; `/events` and planning graph routes remain untouched.
- Guardrails: no new frontend packages, no raw API calls in components, no edits
  to preserved route files or graph components.

## Client Redesign Data Constraint Correction

**Date**: 2026-05-25T16:27:15+01:00

- User corrected the implementation direction: do not hardcode design-example
  content into the product.
- Applying the guide as visual/layout reference only.
- Dashboard content must be derived from the real server planning snapshot; no
  Helios/mock event content should be used as a fallback.

## Auth Redesign Scope Added

**Date**: 2026-05-25T16:42:57+01:00

- User asked to update the auth page look and feel as part of the redesign.
- Next work: inspect login/register routes and restyle them with the new
  Eventorch design system while preserving current auth behavior.

## Client Redesign Complete

**Date**: 2026-05-25T16:46:43+01:00

- Implemented the external brief intake page at `/` using the new scoped
  Eventorch visual system and existing server mutations.
- Implemented the new top-spine dashboard shell and server-snapshot-driven
  planning, services, programme, dependencies, and risks screens.
- Implemented the auth page look and feel update for login/register while
  preserving existing auth behavior and validation.
- Confirmed no hardcoded design-example event content is present in the new
  redesign module.
- Confirmed `/events` and service graph route/component files have no diff.

**Files Changed In This Redesign Chunk**

- `client/apps/eventorch-app/app/page.tsx`
- `client/apps/eventorch-app/app/globals.css`
- `client/apps/eventorch-app/app/(dashboard)/events/[eventId]/planning/page.tsx`
- `client/apps/eventorch-app/app/(dashboard)/events/[eventId]/planning/services/page.tsx`
- `client/apps/eventorch-app/app/(dashboard)/events/[eventId]/planning/services/[serviceId]/page.tsx`
- `client/apps/eventorch-app/app/(dashboard)/events/[eventId]/coordination/page.tsx`
- `client/apps/eventorch-app/app/(dashboard)/events/[eventId]/coordination/services/page.tsx`
- `client/apps/eventorch-app/app/(dashboard)/events/[eventId]/coordination/readiness/page.tsx`
- `client/apps/eventorch-app/app/(dashboard)/events/[eventId]/coordination/vendors/page.tsx`
- `client/apps/eventorch-app/app/(dashboard)/events/[eventId]/execution/page.tsx`
- `client/apps/eventorch-app/app/(dashboard)/events/services/page.tsx`
- `client/apps/eventorch-app/app/(dashboard)/events/dependencies/page.tsx`
- `client/apps/eventorch-app/app/(dashboard)/events/coordination/page.tsx`
- `client/apps/eventorch-app/app/(dashboard)/events/execution/page.tsx`
- `client/apps/eventorch-app/src/modules/auth/components/auth-shell.tsx`
- `client/apps/eventorch-app/src/modules/auth/_views/login/index.tsx`
- `client/apps/eventorch-app/src/modules/auth/_views/register/index.tsx`
- `client/apps/eventorch-app/src/modules/events/index.ts`

**Files Created In This Redesign Chunk**

- `client/apps/eventorch-app/app/(dashboard)/events/[eventId]/dependencies/page.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/redesign/dependencies-dashboard.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/redesign/design-shell.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/redesign/design-types.ts`
- `client/apps/eventorch-app/src/modules/events/_views/redesign/design-utils.ts`
- `client/apps/eventorch-app/src/modules/events/_views/redesign/external-brief-page.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/redesign/index.ts`
- `client/apps/eventorch-app/src/modules/events/_views/redesign/orchestration-rail.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/redesign/plan-dashboard.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/redesign/programme-dashboard.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/redesign/risks-dashboard.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/redesign/services-dashboard.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/redesign/use-design-dashboard-data.ts`

**Verification**

- `pnpm --filter eventorch typecheck` passed.
- `pnpm --filter eventorch lint` passed.
- `pnpm --filter eventorch build` passed.
- `pnpm --filter eventorch test` passed with no test files found.
- `git diff --check` passed.
- Browser smoke checks passed for `/`, `/login`, and `/register` on
  `http://localhost:3003`.

**Existing Unrelated Dirty Work Preserved**

- Existing planning/service-requirement/backend edits, tsbuildinfo files,
  deleted `docs/adr-007-slice2-architecture.drawio`, untracked
  `docs/design-example/`, and other prior dirty files were not reverted.

## Auth Dark Mode Correction

**Date**: 2026-05-25T16:57:18+01:00

- User flagged that the auth view is in dark mode but the redesign was applying
  light Eventorch surfaces.
- Added dark-mode Eventorch token overrides in `app/globals.css`.
- Added explicit auth panel and inverse surface variables so login/register and
  intentional dark panels stay coherent in both light and dark modes.
- Verified `/login` and `/register` in-browser by forcing `.dark` on the document;
  root, story panel, auth card, and form inputs compute to dark token colors.

**Verification**

- `pnpm --dir client/apps/eventorch-app exec tsc --noEmit` passed.
- `pnpm --dir client/apps/eventorch-app exec eslint . --max-warnings=0` passed.
- `pnpm --dir client/apps/eventorch-app build` passed outside the sandbox after
  Turbopack required worker/IPC permissions.
- `git diff --check` passed.
- `pnpm --dir client/apps/eventorch-app exec vitest run` reports no test files
  and exits 1.
- Repo-level `pnpm --filter eventorch typecheck` and lint currently fail in
  unrelated `client/packages/ui` files; the app-scoped checks pass.
