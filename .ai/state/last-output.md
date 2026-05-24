# Phase 1 Output — Planner — ADR-007 Slice 2

---

# DOCX Brief Upload Support

**Author**: Codex
**Date**: 2026-05-24T14:43:47+01:00
**Scope**: Plan Engine prompt file intake.

## Prompt Intent

User requested `.docx` brief support in addition to PDF and text.

## Outcome

- Added a frontend `.docx` reader that extracts `word/document.xml` from the DOCX ZIP and converts Word XML paragraphs into plain text.
- Updated `EventPromptInput` file input to accept `.docx` files.
- Kept the implementation dependency-free.

## Files Changed

- `client/apps/eventorch-app/src/modules/events/lib/brief-file-reader.ts`
- `client/apps/eventorch-app/src/modules/events/_views/event-prompt-input.tsx`

## Verification

- `pnpm --filter eventorch typecheck` passed from `client/`.

---

# Event Table Generation UX Fix

**Author**: Codex
**Date**: 2026-05-24T14:21:02+01:00
**Scope**: Events table frontend UX.

## Prompt Intent

User shared a screenshot showing a bad UX where the table loading row appears while the newly generated event row is still visible underneath.

## Outcome

- Updated `EventListView` so plan-generation mode hides stale table rows and stat cards.
- The events table now shows only the dedicated generation/syncing row until generation completes and the list is refreshed.

## Files Changed

- `client/apps/eventorch-app/src/modules/events/_views/event-list.tsx`

## Verification

- `pnpm --filter eventorch typecheck` passed from `client/`.
- Restoring generated `client/apps/eventorch-app/tsconfig.tsbuildinfo` via Git failed because the sandbox could not create `.git/index.lock` (`Read-only file system`).

---

# Runtime 404 Triage

**Author**: Codex
**Date**: 2026-05-24T14:17:24+01:00
**Scope**: Local backend runtime.

## Prompt Intent

User reported `GET http://localhost:8080/api/v1/events?page=0&size=20` returning `404 Not Found`.

## Outcome

- Confirmed `EventController` still maps `GET /api/v1/events`.
- Confirmed the server code compiles.
- Found a stale Spring process and restarted `./gradlew bootRun` from `server/`.
- Startup completed successfully on port `8080`; Flyway validated 12 migrations and schema version 12.

---

# Event-Owned Brief Stabilization Intake

**Author**: Codex
**Date**: 2026-05-24T14:07:55+01:00
**Scope**: Planning phase architecture stabilization.

## Prompt Intent

User confirmed the direction: every brief is an event; every brief is converted into the planning phase; rollout should make the brief part of the Event domain and simplify the UI.

## Initial Direction

Replace the description-field workaround with durable Event-owned brief state, have planning snapshots derive from that event brief, and simplify the planning UI around the saved brief source of truth.

## Outcome

- Added `EventBrief` as an embedded value on `Event`.
- Added `events.brief_raw_text` via `V12__event_brief.sql` and backfilled it from existing descriptions when present.
- Replaced the description workaround with `Event.applyBrief(...)`.
- Planning snapshot now rebuilds `planningForm` from Event-owned brief state.
- Brief intake UI now shows the living brief form and two clear exits: Overview and Services, instead of duplicating proposal services/dependencies/risks.
- Recorded ADR-011 for Event-owned professional brief state.

## Files Changed

- `server/src/main/java/org/i19n/eventorch/modules/event/domain/model/Event.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/domain/model/EventBrief.java`
- `server/src/main/resources/db/migration/V12__event_brief.sql`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/plan/PlanProposalService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/plan/PlanningBriefFormBuilder.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/interfaces/dto/EventResponse.java`
- `client/apps/eventorch-app/src/modules/events/types/orchestration.ts`
- `client/apps/eventorch-app/src/modules/events/_views/planning/brief-intake.tsx`

## Verification

- `./gradlew test --tests org.i19n.eventorch.modules.event.interfaces.PlanEngineControllerIntegrationTest --tests org.i19n.eventorch.modules.event.application.plan.PlanningBriefFormBuilderTest` passed from `server/`.
- `pnpm --filter eventorch typecheck` passed from `client/`.

---

# Brief-First Planning Overview Intake

**Author**: Codex
**Date**: 2026-05-24T13:45:09+01:00
**Scope**: Planning overview frontend/backend contract as needed.

## Prompt Intent

User asked that the plan overview should now reflect the brief.

## Initial Direction

Trace the planning overview data source and update it to surface brief-shaped planning information from the new living-form contract, keeping this slice planning-only.

## Outcome

- Persisted the submitted raw brief into the event description during brief proposal generation.
- Added `planningForm` to the planning snapshot response, rebuilt from persisted event brief/source fields and current planning services.
- Added a compact `PlanningBriefOverview` section to the planning overview.
- Moved planning-form frontend types into a shared type file used by both proposal and snapshot contracts.

## Files Changed

- `server/src/main/java/org/i19n/eventorch/modules/event/application/plan/PlanProposalService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/plan/PlanningBriefFormBuilder.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/snapshot/PlanningSnapshotService.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/snapshot/PlanningSnapshotView.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/interfaces/dto/PlanningSnapshotResponse.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/interfaces/PlanEngineControllerIntegrationTest.java`
- `client/apps/eventorch-app/src/modules/events/types/planning-brief-form.ts`
- `client/apps/eventorch-app/src/modules/events/types/planning-snapshot.ts`
- `client/apps/eventorch-app/src/modules/events/services/plan-engine.service.ts`
- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-brief-form.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-brief-overview.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-overview.tsx`

## Verification

- `./gradlew test --tests org.i19n.eventorch.modules.event.interfaces.PlanEngineControllerIntegrationTest --tests org.i19n.eventorch.modules.event.application.plan.PlanningBriefFormBuilderTest` passed from `server/`.
- `pnpm --filter eventorch typecheck` passed from `client/`.

---

# Brief-First Planning Refactor Outcome

**Author**: Codex
**Date**: 2026-05-24T13:37:25+01:00
**Scope**: Planning phase only.

## Outcome

- Added a backend `planningForm` response contract for `/plan-engine/propose`.
- Added deterministic brief-section parsing that converts raw professional briefs into planning sections and fields with labels, values, field types, required flags, and source context.
- Rendered the generated planning living form in the planning brief intake, replacing the old fixed extracted-brief grid.
- Kept services, dependencies, risks, and existing proposal generation intact.

## Files Changed

- `server/src/main/java/org/i19n/eventorch/modules/event/interfaces/dto/ProposePlanResponse.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/plan/PlanningBriefFormBuilder.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/plan/model/PlanningBriefField.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/plan/model/PlanningBriefForm.java`
- `server/src/main/java/org/i19n/eventorch/modules/event/application/plan/model/PlanningBriefSection.java`
- `server/src/test/java/org/i19n/eventorch/modules/event/application/plan/PlanningBriefFormBuilderTest.java`
- `client/apps/eventorch-app/src/modules/events/services/plan-engine.service.ts`
- `client/apps/eventorch-app/src/modules/events/_views/planning/brief-intake.tsx`
- `client/apps/eventorch-app/src/modules/events/_views/planning/planning-brief-form.tsx`

## Verification

- `./gradlew test --tests org.i19n.eventorch.modules.event.application.plan.PlanningBriefFormBuilderTest` passed from `server/`.
- `pnpm --filter eventorch typecheck` passed from `client/`.

---

# Planning Slice Intake — Brief-First Living Form

**Author**: Codex
**Date**: 2026-05-24T13:26:49+01:00
**Scope**: Planning phase only.

## Prompt Intent

User asked to refactor for the brief on only the planning phase.

## Initial Direction

Implement the first planning-only slice: convert raw professional brief content into a structured planning living-form response and render it in the planning brief intake. Coordination and execution automation are explicitly out of scope for this slice.

---

# Task Reset — Brief-First Refactor Only

**Author**: Codex
**Date**: 2026-05-24T13:24:06+01:00
**Scope**: State reset requested by user.

## Prompt Intent

User explicitly instructed: clear all outstanding tasks, discard them as invalid, and make the brief-first refactor the only task that matters.

## Outcome

- Replaced `.ai/state/current-feature.md` with `Brief-first living form refactor`.
- Replaced `.ai/state/loop-status.md` with a new `brief-first-refactor` loop.
- Marked prior ADR-007 Slice 2 and sidecar tasks as no longer active for this session.
- No code was reverted; this reset only changes shared task focus/state.

---

# Sidecar Refactor Intake — Brief-First Living Form

**Author**: Codex
**Date**: 2026-05-24T13:22:45+01:00
**Scope**: First fullstack refactor slice while ADR-007 Slice 2 remains in reviewer stage.

## Prompt Intent

User approved the brief-first direction and asked to refactor now so a professional event brief becomes the source that shapes the form, planning, coordination, and execution.

## Initial Direction

Implement a bounded first slice: backend returns a dynamic brief form schema from the raw brief with planning / coordination / execution groupings, and frontend renders that generated form in the planning brief intake. Avoid DB schema churn in this slice unless needed.

---

# Sidecar Task Intake — Plan Generation Table Loading State

**Author**: Codex
**Date**: 2026-05-24T12:47:58+01:00
**Scope**: Targeted frontend task while ADR-007 Slice 2 remains in reviewer stage.

## Prompt Intent

User requested that when a plan is generating, the table view should show its loading state.

## Initial Direction

Trace plan-generation mutations and the relevant event/planning table view, then wire the pending generation state into the existing loading UI without introducing raw styling or bypassing feature hooks/services.

## Outcome

**Completed**: 2026-05-24T12:51:34+01:00

- `EventPromptInput` now exposes an optional generation-state callback and reports pending state while event creation / plan proposal generation is running.
- `EventListView` now tracks that pending state and renders a loading row inside the events table, including the empty-table case, while the plan is being generated and the list is syncing.

**Verification**:

- `pnpm --filter eventorch typecheck` passed.
- `pnpm run build` reached the successful Next/Turbo build summary, but the parent Turbo process did not exit and was terminated to avoid leaving an idle background process.

---

# Bugfix Intake — Plan Agent Brief Extraction

**Author**: Codex
**Date**: 2026-05-24T11:55:58+01:00
**Scope**: Targeted bugfix while ADR-007 Slice 2 remains in reviewer stage.

## Prompt Intent

User reported that the Plan Engine / Plan Agent is hallucinating on a professional Eventorch event brief: the brief contains labeled event name, recommended budget, and attendance fields, but the agent fails to extract budget and event name reliably.

## Initial Direction

Investigate `PlanFallbackInterpreter`, `PlanAgentService`, and regression tests for document-style labeled brief extraction. Preserve existing active Slice 2 state and avoid unrelated frontend worktree changes.

## Outcome

**Completed**: 2026-05-24T12:06:39+01:00

- Added event-name support to the Plan Agent draft contract and frontend handoff, so events created from the chat can use the extracted name instead of a generic type-derived name.
- Added generic deterministic label parsing for document-style briefs. The parser reads label/value pairs, classifies labels by normalized semantic keys, and parses event name, budget ranges, and attendance ranges without sample-specific regex branches.
- Updated `/plan-engine/propose` to reuse the same deterministic brief interpretation instead of dropping `eventName`.
- Added regression coverage for a professional launch brief with labeled event name, budget range, in-person attendance, and virtual attendance.

**Verification**:

- `./gradlew test --tests org.i19n.eventorch.modules.event.application.plan.PlanAgentServiceTest --tests org.i19n.eventorch.modules.event.infrastructure.DeepSeekPlanningAgentGatewayTest` passed.
- `pnpm run build` passed in `client/`.

**Author**: Planner agent
**Date**: 2026-05-23
**Scope**: Slice 2 of ADR-007 — `PlannedService` aggregate, Plan Engine dual-write, lock materialization, durable approval state, remove auto-invitation, coordination scaffolding.

---

## Summary

Slice 2 introduces `PlannedService`/`PlannedDependency` as distinct aggregates for the planning context, adds persistent planner-approval and budget-override columns to the `Event` entity, replaces the transient approval-gesture with durable persisted state, dual-writes Plan Engine output to both old and new tables, removes auto-invitation-on-service-create, and enhances the coordination frontend scaffolding.

---

## 1. File inventory

### New files (11)

| Path | Purpose |
|---|---|
| `server/src/main/resources/db/migration/V11__planned_services.sql` | Create `planned_services`, `planned_dependencies`, + Event columns |
| `server/src/main/java/org/i19n/eventorch/modules/event/domain/model/PlannedService.java` | JPA entity — planning-context service (no provider/status fields) |
| `server/src/main/java/org/i19n/eventorch/modules/event/domain/model/PlannedDependency.java` | JPA entity — planning-context dependency |
| `server/src/main/java/org/i19n/eventorch/modules/event/domain/event/PlanApprovedEvent.java` | Domain event published when a plan is locked |
| `server/src/main/java/org/i19n/eventorch/modules/event/infrastructure/repository/PlannedServiceRepository.java` | JPA repo for `PlannedService` |
| `server/src/main/java/org/i19n/eventorch/modules/event/infrastructure/repository/PlannedDependencyRepository.java` | JPA repo for `PlannedDependency` |
| `client/apps/eventorch-app/src/modules/events/_views/coordination/services-view.tsx` | Coordination services stub view |
| `client/apps/eventorch-app/src/modules/events/_views/coordination/vendors-view.tsx` | Coordination vendors stub view |
| `client/apps/eventorch-app/src/modules/events/_views/coordination/readiness-view.tsx` | Coordination readiness stub view |
| `client/apps/eventorch-app/src/modules/events/_views/coordination/index.ts` | Coordination barrel export |
| `server/src/test/java/org/i19n/eventorch/modules/event/infrastructure/repository/PlannedServiceRepositoryTest.java` | CRUD integration test |

### Modified files (15)

| Path | Change |
|---|---|
| `server/.../domain/Event.java` | Add `plannerApprovedAt` (Instant), `planningBudgetOverrideAcknowledged` (boolean) |
| `server/.../application/plan/PlanEngineService.java` | Dual-write: after each `Service`/`ServiceDependency`, also save `PlannedService`/`PlannedDependency` |
| `server/.../application/snapshot/PlanningSnapshotService.java` | `lockPlan` saves persisted state; `evaluateLockReadiness` reads `plannerApprovedAt`/`overrideAcknowledged`; publishes `PlanApprovedEvent` |
| `server/.../application/ServiceService.java` | Remove `sendInviteForAttachedProvider` call from `createService` |
| `server/.../interfaces/dto/LockPlanRequest.java` | Add `boolean acknowledgeBudgetOverride` field |
| `server/.../interfaces/dto/EventResponse.java` | Add `plannerApprovedAt`, `planningBudgetOverrideAcknowledged` to record + mapper |
| `server/.../interfaces/PlanningSnapshotController.java` | Forward `LockPlanRequest` to service (already passing full request) |
| `server/src/test/.../PlanEngineControllerIntegrationTest.java` | Add dual-write assertions, over-budget lock tests |
| `client/.../types/planning-snapshot.ts` | Add `acknowledgeBudgetOverride` to `LockPlanRequest` |
| `client/.../hooks/use-planning-snapshot.ts` | Support `acknowledgeBudgetOverride` in mutation |
| `client/.../_views/planning/lock-blueprint.tsx` | Add budget-override checkbox; wire `acknowledgeBudgetOverride` |
| `client/.../_views/planning/planning-setup-checklist.tsx` | Budget-fit detail with override action |
| `client/.../index.ts` | Add coordination view exports |
| `client/apps/eventorch-app/app/(dashboard)/events/[eventId]/coordination/services/page.tsx` | New App Router page |
| `client/apps/eventorch-app/app/(dashboard)/events/[eventId]/coordination/vendors/page.tsx` | New App Router page |
| `client/apps/eventorch-app/app/(dashboard)/events/[eventId]/coordination/readiness/page.tsx` | New App Router page |

---

## 2. Task breakdown

### Phase 2: Architect (A1)
- Confirm plan, ID-sharing strategy, `LockPlanRequest` signature, document in `decisions.md`.

### Phase 3: Backend Core (B1-B7)
- **B1**: V11 migration SQL — both tables + Event columns
- **B2**: `PlannedService` + `PlannedDependency` entities (extend `TenantAwareEntity`, share IDs with `Service`/`ServiceDependency`)
- **B3**: Repositories — `PlannedServiceRepository`, `PlannedDependencyRepository`
- **B4**: Add columns to `Event.java`, update `EventResponse.java`
- **B5**: Dual-write in `PlanEngineService.generatePlan`
- **B6**: Lock materialization rewrite — persisted `plannerApprovedAt`, `PlanApprovedEvent`, override flag
- **B7**: Remove auto-invitation from `ServiceService.createService`

### Phase 3b: Backend Tests (T1-T2)
- **T1**: Update `PlanEngineControllerIntegrationTest` — dual-write, over-budget lock tests
- **T2**: New `PlannedServiceRepositoryTest` — CRUD + findByEventId
- Gate: `./gradlew test` passes

### Phase 4: Frontend (F1-F4)
- **F1**: Update `LockPlanRequest` TS type + mutation hook
- **F2**: Budget-override checkbox in `lock-blueprint.tsx`
- **F3**: Checklist rule 4 copy update
- **F4**: Coordination sub-pages (3 App Router routes + 3 stub views + barrel export)
- Gate: `pnpm --filter eventorch build` passes

### Phase 5: Reviewer (R1)
- Verify all acceptance criteria; `./gradlew test` + `pnpm build`

### Phase 6: Optimizer (O1)
- Code-simplify pass on new backend code

---

## 3. Acceptance criteria

- [ ] AC-1: V11 migration creates both tables with correct FK constraints and adds columns to `events`
- [ ] AC-2: `PlannedService` persists with `id = service.id` (same UUID)
- [ ] AC-3: `PlannedDependency` persists with `id = dependency.id`
- [ ] AC-4: Plan Engine generates rows in both new and old tables
- [ ] AC-5: Re-running generation is idempotent — no duplicate rows
- [ ] AC-6: Rule 5 reads from `event.plannerApprovedAt`, not transient flag
- [ ] AC-7: Rule 4 respects `event.planningBudgetOverrideAcknowledged`
- [ ] AC-8: Lock plan saves `plannerApprovedAt`, transitions to `COORDINATION`, publishes event
- [ ] AC-9: Over-budget lock succeeds with `acknowledgeBudgetOverride: true`
- [ ] AC-10: `createService` does NOT send provider invitation
- [ ] AC-11: `updateService` still sends/updates invitations
- [ ] AC-12: `./gradlew test` — 0 failures
- [ ] AC-13: No `ServiceStatus` enum or `Service` entity fields touched
- [ ] AC-14: POST body includes `acknowledgeBudgetOverride`
- [ ] AC-15: Lock blueprint shows budget-override checkbox when over-budget
- [ ] AC-16: Checking checkbox posts `acknowledgeBudgetOverride: true`
- [ ] AC-17: Checklist rule 4 copy changes when over-budget
- [ ] AC-18: Coordination stub pages render without crashing
- [ ] AC-19: `pnpm build` succeeds

---

## 4. Risk register

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| 1 | ID collision on dual-write (same UUID in different tables) | Low | Different tables, separate repos, same `@Transactional`. JPA merge handles it. |
| 2 | Existing `shouldGenerateServicePlan` test broken | Low | Dual-write is invisible to the `PlanGenerationResponse` DTO. No assertion changes needed. |
| 3 | `shouldLockReadyPlan` test flow changes | Low | Test already sets full brief → generates → locks with approval. Only minor assertion updates needed. |
| 4 | `PlannedService` must extend `TenantAwareEntity` | Low | Identical pattern to `Service`/`ServiceDependency`. |
| 5 | Transaction rollback on partial dual-write failure | Low | Single `@Transactional` method — automatic rollback. |
| 6 | Mutation payload shape change breaks callers | Low | Repo-wide grep for `lockPlanMutation.mutate` — 3 callers, all easy to update. |
| 7 | Budget-override UX when user adjusts budgets after acknowledging | Minor | Flag is simply unused when `overBudget` becomes false. |
| 8 | Coordination stubs serve until Slice 3 | Minor | Expected per ADR — placeholder text is fine. |
| 9 | `PlannedService` not consumed by snapshot in Slice 2 | Low | Snapshot still reads from `Service` table. Dual-write only. |

---

## 5. Implementation order

```
Architect sign-off → Backend (migration → entities → repos → Event columns → dual-write → lock mat → remove invite) → Tests → Frontend (types → lock UI → checklist → coordination stubs) → Reviewer → Optimizer
```
