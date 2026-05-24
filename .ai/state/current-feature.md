# Current Feature Context

**Feature Name**: ADR-007 Slice 2 — PlannedService aggregate, lock materialization, durable approval state
**Status**: Planning
**Started**: 2026-05-23
**Reference**: ADR-007 in `.ai/memory/decisions.md`

## Scope

Slice 2 of the five-slice ADR-007 migration. This slice introduces a `PlannedService` aggregate inside the planning context, moves Plan Engine output to write there, adds durable planner approval and budget-override state to the Event entity, removes auto-invitation from `ServiceService.createService`, and spins up a `coordination` sub-package in the frontend with minimal scaffolding.

## Acceptance Criteria

- [ ] `planned_services` and `planned_dependencies` tables created (new migration)
- [ ] `PlannedService` + `PlannedDependency` domain aggregates in `modules/event/domain/`
- [ ] `PlannedServiceRepository` + `PlannedDependencyRepository` in `modules/event/infrastructure/`
- [ ] Plan Engine writes output to `PlannedService`/`PlannedDependency` (dual-write alongside `Service`/`ServiceDependency`)
- [ ] `Event` entity gains `plannerApprovedAt` (Instant) and `planningBudgetOverrideAcknowledged` (boolean) columns
- [ ] Lock-plan POST creates a `PlanApproved` event, materializes one `ServiceCommitment` per `PlannedService`, transitions event to `COORDINATION`
- [ ] Auto-invitation removed from `ServiceService.createService` (no more provider invite on service creation)
- [ ] Frontend coordination sub-package scaffolding created at `_views/coordination/`
- [ ] `./gradlew test` passes (existing + new tests)
