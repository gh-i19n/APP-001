# Phase 1 Output — Planner — ADR-007 Slice 2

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
