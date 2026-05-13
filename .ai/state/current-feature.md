# Current Feature Context

**Feature Name**: Service Orchestration Backend (Phase 5)
**Status**: In Progress — Sprint A refactored, Sprint B pending
**Started**: 2026-05-10T18:00:00+01:00

## Latest Work Chunk: Domain Model Refactor (v1 → v2)
**Started**: 2026-05-12
**Status**: Complete
**Outcome**: Backend domain aligned with wireframes v2 product vision.
- Tasks → Services vocabulary
- EventStatus: PLANNING → COORDINATION → EXECUTION → COMPLETED
- New: ServiceStatus (NOT_ASSIGNED→ASSIGNED→CONFIRMED→IN_PROGRESS→BLOCKED→COMPLETED)
- New: ServiceTiming (PRE_EVENT, EVENT_DAY, HYBRID, POST_EVENT)
- Counters: totalServices, completedServices, blockedServices
- V2 Flyway migration for DB CHECK constraints and column renames
- 24/24 tests pass — zero regressions

## Active Work Chunk: Planner Phase Frontend API Wiring
**Started**: 2026-05-13T09:36:22+01:00
**Status**: Complete
**Completed**: 2026-05-13T10:28:17+01:00
**Prompt Intent**: Analyze the backend event module and wire the planner-facing `/events`
frontend layout to the event API. Keep the existing `/events` layout, use default values
when backend response fields are absent, render fallback text in white, and complete the
planning phase UI consistently with the established design system.
**Outcome**: `/events` now loads the newest backend event through `EventsService` and
TanStack Query, hydrates planner header/status/counter metadata, preserves the existing
service-column layout, and marks API-missing fallback values with token-backed white text.
Narrow backend event-module defects found during analysis were also fixed: event lifecycle
validity now matches the method name and combined `status + search` filtering uses a repository
query instead of null-mapping page rows.

## Active Work Chunk: Complete Event Frontend Endpoint Coverage
**Started**: 2026-05-13T12:11:45+01:00
**Status**: Complete
**Completed**: 2026-05-13T12:26:46+01:00
**Prompt Intent**: Wire all currently available event module endpoints to frontend service APIs,
implement missing planner lifecycle/navigation views with the existing design system, and remove
hardcoded event-view values where dynamic backend-derived data should be used.
**Outcome**: Added service/hook methods for list, create, detail, update, delete, and status
transition endpoints. Added missing `/events/providers`, `/events/services`,
`/events/dependencies`, `/events/coordination`, and `/events/execution` route views using the
existing dashboard shell and design-system primitives. Replaced hardcoded service metrics/sidebar
counts with dynamic blueprint-derived values.

## Feature Goal
Corporate event planners can create, list, read, update, and delete events. Within an event they can manage services with status transitions, link services via dependencies (DAG edges) with cycle detection, and view an activity feed (audit trail).

## Previous Feature: Organization Authentication (Register + Login)
**Status**: Complete
**Started**: 2026-05-09

## Architecture Decisions (updated post-refactor)
- Single `modules/event/` module for Event aggregate (co-located Service, Dependency, Schedule)
- Domain services: `DependencyAcyclicValidator` (DFS cycle detection), `TaskReadinessEvaluator` (READY guard — needs rethinking for v2)
- State machines: `EventLifecycleStateMachine` (PLANNING→COORDINATION→EXECUTION), `ServiceStatusStateMachine` (NOT_ASSIGNED→ASSIGNED→CONFIRMED→IN_PROGRESS→BLOCKED→COMPLETED)
- Audit records created synchronously in same `@Transactional` boundary as state changes
- Counter denormalization updated inline (totalServices, completedServices, blockedServices)
- All entities follow existing patterns: extend `BaseEntity` or `TenantAwareEntity`
- 14 REST endpoints across 5 controllers: Event, Task→Service, Dependency, Graph, ActivityFeed
- V1 Flyway migration covers all Phase 5 tables; V2 migration updates CHECK constraints and columns

## Acceptance Criteria
- [x] AC-001: Event CRUD (create, read, update, delete, list with pagination + filters)
- [ ] AC-002: Service CRUD within events (create, read, update, delete with dependency checks)
- [ ] AC-003: Service status state machine enforced (NOT_ASSIGNED→ASSIGNED→CONFIRMED→IN_PROGRESS→BLOCKED→COMPLETED)
- [ ] AC-004: Event status state machine enforced (PLANNING→COORDINATION→EXECUTION→COMPLETED)
- [ ] AC-005: Dependency CRUD with cycle detection, duplicate rejection, self-loop rejection
- [ ] AC-006: Graph endpoint returns all nodes + edges for DAG visualization
- [ ] AC-007: Activity feed returns paginated audit records for each event
- [ ] AC-008: Denormalized event counters stay consistent across all mutations
- [ ] AC-009: All endpoints return `ApiResponse<T>` envelope
- [ ] AC-010: Error handling maps to proper HTTP codes (400/404/409/422)
- [ ] AC-011: Integration test coverage > 80% on service layer
- [ ] AC-012: Tenant isolation verified (no cross-org data access)

## Active Work Chunk: Frontend Planning System Implementation
**Started**: 2026-05-13T15:00:00+01:00
**Status**: Complete
**Completed**: 2026-05-13T19:00:00+01:00
**Scope**: Full planning-phase frontend for the service orchestration platform. Covers event list, create event, all 15 planning sub-pages, event-context sidebar, mock data services, graph pages, and blueprint lock flow. Follows wireframes 03-04 and sections 1-3 from EOP Wireframes.html.
**Outcome**: All 15 planning routes implemented with App Router pages, event-context sidebar with stage rail and "Lock Blueprint" CTA, mock blueprint service for pre-backend data, event list with search/filter, create event form with backend POST, planning overview with KPIs and setup checklist, blueprint services grouped by timing class, add service form, service detail/edit, dependency table, budget tracker, deliverables checklist, risks grouped by category, blueprint review checklist, and lock confirmation flow. All token-backed styling, proper TypeScript types, consistent error/loading/fallback states.

## Next Work Chunk: Sprint B — Service CRUD
**Scope**: Service entity (mapped to `tasks` table), Schedule entity, ServiceRepository, ServiceService, ServiceController, DTOs, integration tests. Timing class, provider assignment stubs.

## Previous Feature Context

**Feature Name**: Planner-Facing Service Orchestration Dashboard
**Status**: Complete
**Started**: 2026-05-12T00:19:39+01:00
**Completed**: 2026-05-12T01:04:51+01:00
**Outcome**: Dashboard implements orchestration view with mock data. Consumes shared `packages/ui` dashboard lib.
