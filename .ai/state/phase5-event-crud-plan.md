# Phase 5: Event CRUD Backend — Implementation Plan

**Author**: Backend Implementer
**Date**: 2026-05-10
**Status**: Plan Complete — Ready for Implementation

---

## 1. Domain Model

### 1.1 Aggregate: Event

The Event is the central aggregate root for this phase. Per `_sdlc/02-domain/aggregates.md`, the Event aggregate contains:

| Entity | Relationship | Phase 5 Scope |
|---|---|---|
| **Event** | Root | Full CRUD |
| **Task** | Child of Event (event_id FK) | Create, read, update, status transitions |
| **Dependency** | Child of Task graph | CRUD edges, cycle detection |
| **Schedule** | One-to-one with Task | Create/update alongside Task |
| **Actor** | Child of Event | Deferred to Phase 7-8 |
| **TaskAssignment** | Child of Task + Actor | Deferred |
| **Resource** | Org-level, linked via EventResource | Deferred |
| **ResourceAssignment** | Child of Task + Resource | Deferred |

### 1.2 Entities to Implement (Phase 5)

#### Event (`domain/Event.java`)
```
Event extends TenantAwareEntity {
  id:                UUID (PK, from BaseEntity)
  organizationId:    UUID (FK → Organization, from TenantAwareEntity)
  name:              String (NOT NULL)
  description:       String? (TEXT)
  eventType:         EventType enum (DEFAULT: CORPORATE_EVENT)
  status:            EventStatus enum (DEFAULT: DRAFT)
  blockPropagation:  BlockPropagation enum (DEFAULT: SOFT)
  venueName:         String?
  venueAddress:      String?
  timezone:          String (DEFAULT: "UTC")
  startDate:         LocalDate?
  endDate:           LocalDate?
  criticalPathDuration: Long? (millis)
  totalTasks:        int (DEFAULT: 0)
  completedTasks:    int (DEFAULT: 0)
  blockedTasks:      int (DEFAULT: 0)
  createdBy:         UUID (FK → User, NOT NULL)
  createdAt:         Instant (from BaseEntity)
  updatedAt:         Instant (from BaseEntity)
}
```

**Enums**: `EventType`, `EventStatus`, `BlockPropagation` — defined as Java enums in `domain/`.

**Domain behavior methods**:
- `transitionStatus(EventStatus newStatus, UUID userId)` — enforces state machine (see §1.4)
- `incrementTotalTasks()` / `decrementTotalTasks()` / `incrementCompletedTasks()` / `incrementBlockedTasks()`
- `isGraphLocked()` — returns true if status is CONFIRMED or IN_PROGRESS (invariant I-011, I-012)

#### Task (`domain/Task.java`)
```
Task extends BaseEntity {  // Note: NOT TenantAwareEntity — scoped via event_id → Event → org
  id:              UUID
  eventId:         UUID (FK → Event, NOT NULL)
  name:            String (NOT NULL, max 500)
  description:     String? (TEXT)
  status:          TaskStatus enum (DEFAULT: PENDING)
  priority:        Priority enum (DEFAULT: MEDIUM)
  scheduleId:      UUID? (FK → Schedule)
  actualStart:     Instant?
  actualEnd:       Instant?
  notes:           String?
  atRisk:          boolean (DEFAULT: false)
  blockReason:     String?
  positionX:       Double?  // for DAG canvas
  positionY:       Double?  // for DAG canvas
  createdBy:       UUID (FK → User)
  createdAt:       Instant
  updatedAt:       Instant
}
```

**Enums**: `TaskStatus`, `Priority`

**Domain behavior methods**:
- `transitionStatus(TaskStatus newStatus, String reason)` — enforces state machine
- `isTerminal()` — COMPLETED or CANCELLED
- `canTransitionTo(TaskStatus target)` — pure predicate

#### Dependency (`domain/Dependency.java`)
```
Dependency {
  id:              UUID (PK)
  eventId:         UUID (FK → Event)
  predecessorId:   UUID (FK → Task) — the upstream task
  successorId:     UUID (FK → Task) — the downstream task
  dependencyType:  DependencyType enum (DEFAULT: FINISH_TO_START)
  lagDuration:     Long? (millis)
  createdAt:       Instant
  createdBy:       UUID (FK → User)
}
```

**Enum**: `DependencyType` — `FINISH_TO_START`, `START_TO_START`

**Invariants enforced in domain**:
- `predecessorId != successorId` (no self-loops — I-002)
- `predecessorId` and `successorId` belong to the same event (I-004)
- Cycle detection via `DependencyAcyclicValidator` domain service (I-001)

#### Schedule (`domain/Schedule.java`)
```
Schedule {
  id:               UUID (PK)
  taskId:           UUID (FK → Task, 1:1, UNIQUE)
  estimatedDuration: Long? (millis)
  actualDuration:    Long? (millis)
  scheduledStart:    Instant?
  scheduledEnd:      Instant?
  deadline:          Instant?
  recurrenceRule:    String?  // RFC 5545, post-MVP
  createdAt:         Instant
  updatedAt:         Instant
}
```

**Invariant**: `scheduledEnd > scheduledStart` when both set (S-001); `deadline > scheduledStart` (S-002)

### 1.3 Value Objects

- `EventType`, `EventStatus`, `BlockPropagation` — Java enums
- `TaskStatus`, `Priority`, `DependencyType` — Java enums
- These are pure enums with no JPA annotations (column type `VARCHAR` mapped by JPA automatically via `@Enumerated(EnumType.STRING)`)

### 1.4 State Machines (Enforced in Domain Layer)

**Event Lifecycle** (per `state-machines.md`):
```
DRAFT → PLANNING → CONFIRMED → IN_PROGRESS → COMPLETED
  ↓         ↓          ↓            ↓
  └──── CANCELLED ←────┴────────────┘
```
Key guards:
- DRAFT → PLANNING: requires ≥ 1 task
- CONFIRMED/IN_PROGRESS: graph is LOCKED (no structural changes)
- IN_PROGRESS → COMPLETED: all tasks COMPLETED or CANCELLED
- CANCELLED: cascade-cancels all active tasks

**Task Lifecycle**:
```
PENDING → READY → IN_PROGRESS → COMPLETED
                       ↓
                    BLOCKED → IN_PROGRESS
Any → CANCELLED
```
Key guards:
- PENDING → READY: all FS predecessors COMPLETED, all SS predecessors IN_PROGRESS/COMPLETED
- BLOCKED propagation: SOFT (AT_RISK only) vs HARD (cascade-block)

### 1.5 Domain Services (Pure Logic in `domain/`)

| Service | Purpose | File |
|---|---|---|
| `DependencyAcyclicValidator` | DFS-based cycle detection | `domain/DependencyAcyclicValidator.java` |
| `TaskReadinessEvaluator` | Given a task and all predecessor states, returns `true` if the task can go READY | `domain/TaskReadinessEvaluator.java` |
| `EventLifecycleStateMachine` | Validates event status transitions, returns allowed next states | `domain/EventLifecycleStateMachine.java` |
| `TaskStatusStateMachine` | Validates task status transitions | `domain/TaskStatusStateMachine.java` |

### 1.6 Inter-Aggregate References

- `Task.eventId` → references Event by ID (within same aggregate)
- `Dependency.eventId`, `predecessorId`, `successorId` → references Event and Tasks by ID
- `Schedule.taskId` → references Task by ID (1:1)
- All cross-aggregate lookups (e.g., "list tasks for event") are done via repositories, NOT direct entity navigation

---

## 2. Module Structure

Following the existing `modules/organization/` pattern exactly:

```
modules/event/
├── domain/
│   ├── Event.java                          # Root aggregate entity
│   ├── Task.java                           # Task entity
│   ├── Dependency.java                     # Dependency (edge) entity
│   ├── Schedule.java                       # Schedule entity (1:1 with Task)
│   ├── EventStatus.java                    # Enum
│   ├── EventType.java                      # Enum
│   ├── BlockPropagation.java               # Enum
│   ├── TaskStatus.java                     # Enum
│   ├── Priority.java                       # Enum
│   ├── DependencyType.java                 # Enum
│   ├── EventLifecycleStateMachine.java     # Domain service
│   ├── TaskStatusStateMachine.java         # Domain service
│   ├── DependencyAcyclicValidator.java     # Domain service — cycle detection
│   └── TaskReadinessEvaluator.java         # Domain service — READY guard
│
├── application/
│   ├── EventService.java                   # Event CRUD orchestration
│   ├── TaskService.java                    # Task CRUD + status transitions
│   ├── DependencyService.java              # Dependency CRUD + cycle validation
│   ├── EventLifecycleService.java          # Event status transitions
│   ├── ActivityFeedService.java            # Audit record query (read-only)
│   ├── EventNotFoundException.java         # 404 for missing events
│   ├── TaskNotFoundException.java          # 404 for missing tasks
│   ├── InvalidTransitionException.java     # 422 for bad state transitions
│   ├── CycleDetectedException.java         # 422 for cycle in dependency graph
│   └── DuplicateDependencyException.java   # 409 for duplicate edge
│
├── infrastructure/
│   ├── EventRepository.java                # JPA repository (JpaRepository<Event, UUID>)
│   ├── TaskRepository.java                 # JPA repository
│   ├── DependencyRepository.java           # JPA repository
│   ├── ScheduleRepository.java             # JPA repository
│   └── AuditRecordRepository.java          # JPA repository (read-only, no save/delete)
│
└── interfaces/
    ├── EventController.java                # REST: /api/v1/events
    ├── TaskController.java                 # REST: /api/v1/events/{eventId}/tasks
    ├── DependencyController.java           # REST: /api/v1/events/{eventId}/dependencies
    ├── GraphController.java                # REST: /api/v1/events/{eventId}/graph
    ├── ActivityFeedController.java         # REST: /api/v1/events/{eventId}/activity
    └── dto/
        ├── CreateEventRequest.java         # record, @Valid
        ├── UpdateEventRequest.java         # record
        ├── EventResponse.java              # record (response DTO)
        ├── EventListResponse.java          # record (for list view)
        ├── CreateTaskRequest.java          # record, @Valid
        ├── UpdateTaskRequest.java          # record
        ├── TaskResponse.java               # record
        ├── ChangeTaskStatusRequest.java    # record, @Valid
        ├── ChangeEventStatusRequest.java   # record, @Valid
        ├── CreateDependencyRequest.java    # record, @Valid
        ├── DependencyResponse.java         # record
        ├── GraphResponse.java              # record (nodes + edges)
        ├── ActivityEntryResponse.java      # record (audit trail entry)
        └── PaginatedResponse.java          # Generic record for paginated lists
```

### Routing Justification

**Why a single `modules/event/` module?** The Event aggregate contains Tasks and Dependencies. Per DDD, they share a consistency boundary. Splitting into `modules/task/` and `modules/dependency/` would introduce cross-module transaction complexity with no benefit at this stage. Per ADR-001 and the layered monolith approach, we co-locate tightly-coupled entities.

**Future split point**: When resources and actors are added (Phase 7-8), `modules/resource/` and `modules/actor/` will be separate modules since they are separate bounded contexts (per `service-contracts.md` and `aggregates.md`).

---

## 3. API Contracts

All endpoints follow the existing pattern: prefix `/api/v1`, wrap responses in `ApiResponse<T>`, use `@Valid` on request bodies.

### 3.1 Event Endpoints (`EventController.java`)

| Method | Path | Purpose | Auth | Status |
|---|---|---|---|---|
| `GET` | `/api/v1/events` | List events (paginated, filterable) | Required | 200 |
| `POST` | `/api/v1/events` | Create event | Required | 201 |
| `GET` | `/api/v1/events/{eventId}` | Get event by ID | Required | 200/404 |
| `PUT` | `/api/v1/events/{eventId}` | Update event (name, dates, venue, etc.) | Required (EDITOR+) | 200/404 |
| `DELETE` | `/api/v1/events/{eventId}` | Delete event | Required (OWNER) | 204/404 |
| `PATCH` | `/api/v1/events/{eventId}/status` | Change event status | Required (OWNER) | 200/422 |

#### Query Parameters for `GET /events`
- `page` (int, default 0)
- `size` (int, default 20)
- `sort` (string, default `createdAt,desc` — allowed: `name`, `createdAt`, `updatedAt`, `startDate`)
- `status` (optional, EventStatus filter)
- `search` (optional, ILIKE on name)

#### Request/Response Shapes

**POST /events** — `CreateEventRequest`
```json
{
  "name": "Q3 Leadership Offsite",
  "description": "Annual leadership summit",
  "eventType": "CORPORATE_EVENT",
  "venueName": "Grand Hyatt",
  "venueAddress": "123 Main St, NY",
  "timezone": "America/New_York",
  "startDate": "2026-09-15",
  "endDate": "2026-09-17"
}
```
Validation: `name` `@NotBlank`, `eventType` must be valid enum, `endDate` >= `startDate` when both present.

**Response** — `EventResponse`
```json
{
  "status": "success",
  "data": {
    "id": "uuid",
    "name": "Q3 Leadership Offsite",
    "eventType": "CORPORATE_EVENT",
    "status": "DRAFT",
    "blockPropagation": "SOFT",
    "venueName": "Grand Hyatt",
    "venueAddress": "123 Main St, NY",
    "timezone": "America/New_York",
    "startDate": "2026-09-15",
    "endDate": "2026-09-17",
    "totalTasks": 0,
    "completedTasks": 0,
    "blockedTasks": 0,
    "createdBy": "uuid",
    "createdAt": "2026-05-10T12:00:00Z",
    "updatedAt": "2026-05-10T12:00:00Z"
  },
  "timestamp": "2026-05-10T12:00:00Z"
}
```

**PUT /events/{eventId}** — `UpdateEventRequest`: same shape as Create but all fields optional (only included fields change).

**PATCH /events/{eventId}/status** — `ChangeEventStatusRequest`
```json
{
  "status": "PLANNING",
  "reason": "All tasks defined, ready to start planning"
}
```

**GET /events** response — `ApiResponse<PaginatedResponse<EventListResponse>>`
```json
{
  "status": "success",
  "data": {
    "items": [
      {
        "id": "uuid",
        "name": "Q3 Leadership Offsite",
        "eventType": "CORPORATE_EVENT",
        "status": "DRAFT",
        "startDate": "2026-09-15",
        "endDate": "2026-09-17",
        "totalTasks": 5,
        "completedTasks": 3,
        "blockedTasks": 1,
        "createdAt": "2026-05-10T12:00:00Z"
      }
    ],
    "page": 0,
    "size": 20,
    "totalElements": 1,
    "totalPages": 1
  },
  "timestamp": "2026-05-10T12:00:00Z"
}
```

### 3.2 Task Endpoints (`TaskController.java`)

Base path: `/api/v1/events/{eventId}/tasks`

| Method | Path | Purpose | Auth | Status |
|---|---|---|---|---|
| `GET` | `/api/v1/events/{eventId}/tasks` | List tasks within event | Required | 200 |
| `POST` | `/api/v1/events/{eventId}/tasks` | Create task | Required (EDITOR+) | 201 |
| `GET` | `/api/v1/events/{eventId}/tasks/{taskId}` | Get task detail | Required | 200/404 |
| `PUT` | `/api/v1/events/{eventId}/tasks/{taskId}` | Update task (name, description, etc.) | Required (EDITOR+) | 200/404 |
| `DELETE` | `/api/v1/events/{eventId}/tasks/{taskId}` | Delete task (if no deps) | Required (EDITOR+) | 204/422 |
| `PATCH` | `/api/v1/events/{eventId}/tasks/{taskId}/status` | Change task status | Required (EDITOR+) | 200/422 |

**POST /events/{eventId}/tasks** — `CreateTaskRequest`
```json
{
  "name": "Book venue",
  "description": "Finalize and sign venue contract",
  "priority": "HIGH",
  "estimatedDuration": 86400000,
  "scheduledStart": "2026-06-01T09:00:00Z",
  "scheduledEnd": "2026-06-01T17:00:00Z",
  "deadline": "2026-07-15T23:59:59Z",
  "positionX": 150.0,
  "positionY": 100.0
}
```
Validation: `name` `@NotBlank`, `priority` valid enum, `estimatedDuration > 0` if set.

**PATCH /events/{eventId}/tasks/{taskId}/status** — `ChangeTaskStatusRequest`
```json
{
  "status": "IN_PROGRESS",
  "reason": "Started working on the venue booking"
}
```

**TaskResponse**
```json
{
  "id": "uuid",
  "eventId": "uuid",
  "name": "Book venue",
  "description": "Finalize and sign venue contract",
  "status": "PENDING",
  "priority": "HIGH",
  "schedule": {
    "estimatedDuration": 86400000,
    "scheduledStart": "2026-06-01T09:00:00Z",
    "scheduledEnd": "2026-06-01T17:00:00Z",
    "deadline": "2026-07-15T23:59:59Z"
  },
  "actualStart": null,
  "actualEnd": null,
  "atRisk": false,
  "blockReason": null,
  "positionX": 150.0,
  "positionY": 100.0,
  "createdBy": "uuid",
  "createdAt": "2026-05-10T12:00:00Z",
  "updatedAt": "2026-05-10T12:00:00Z"
}
```

### 3.3 Dependency Endpoints (`DependencyController.java`)

Base path: `/api/v1/events/{eventId}/dependencies`

| Method | Path | Purpose | Auth | Status |
|---|---|---|---|---|
| `GET` | `/api/v1/events/{eventId}/dependencies` | List all dependencies | Required | 200 |
| `POST` | `/api/v1/events/{eventId}/dependencies` | Add dependency edge | Required (EDITOR+) | 201/422/409 |
| `DELETE` | `/api/v1/events/{eventId}/dependencies/{depId}` | Remove dependency | Required (EDITOR+) | 204/404 |

**POST /events/{eventId}/dependencies** — `CreateDependencyRequest`
```json
{
  "predecessorId": "uuid-for-task-a",
  "successorId": "uuid-for-task-b",
  "dependencyType": "FINISH_TO_START",
  "lagDuration": 3600000
}
```

Validation: `predecessorId` `@NotNull`, `successorId` `@NotNull`, `dependencyType` valid enum.

Error responses:
- 422: `"Adding this dependency would create a cycle: A → B → C → A"` (I-001)
- 422: `"A task cannot depend on itself"` (I-002)
- 409: `"This dependency already exists"` (I-003)
- 422: `"Tasks must belong to the same event"` (I-004)

**DependencyResponse**
```json
{
  "id": "uuid",
  "eventId": "uuid",
  "predecessorId": "uuid-for-task-a",
  "successorId": "uuid-for-task-b",
  "dependencyType": "FINISH_TO_START",
  "lagDuration": 3600000,
  "createdBy": "uuid",
  "createdAt": "2026-05-10T12:00:00Z"
}
```

### 3.4 Graph Endpoint (`GraphController.java`)

| Method | Path | Purpose | Auth | Status |
|---|---|---|---|---|
| `GET` | `/api/v1/events/{eventId}/graph` | Get graph (all nodes + edges) | Required | 200 |

**GraphResponse**
```json
{
  "nodes": [
    {
      "id": "uuid",
      "label": "Book venue",
      "status": "PENDING",
      "priority": "HIGH",
      "atRisk": false,
      "positionX": 150.0,
      "positionY": 100.0
    }
  ],
  "edges": [
    {
      "id": "uuid",
      "source": "uuid-for-task-a",
      "target": "uuid-for-task-b",
      "type": "FINISH_TO_START",
      "lagDuration": 3600000
    }
  ]
}
```

### 3.5 Activity Feed Endpoint (`ActivityFeedController.java`)

| Method | Path | Purpose | Auth | Status |
|---|---|---|---|---|
| `GET` | `/api/v1/events/{eventId}/activity` | Paginated activity feed | Required | 200 |

Query params: `page`, `size` (default 20 newest-first), `action` (optional filter).

**ActivityEntryResponse**
```json
{
  "id": "uuid",
  "action": "TASK_STATUS_CHANGED",
  "entityType": "Task",
  "entityId": "uuid",
  "changes": {
    "before": {"status": "PENDING"},
    "after": {"status": "READY"}
  },
  "actorId": "uuid",
  "actorName": "Alice Smith",
  "occurredAt": "2026-05-10T12:00:00Z"
}
```

---

## 4. Database Schema

### 4.1 Status

The database schema **already exists** in `V1__initial_schema.sql` and includes all tables needed for Phase 5:

- `eventorch.events` — all columns defined, including denormalized counters
- `eventorch.tasks` — all columns defined, including `position_x`, `position_y`, `at_risk`, `block_reason`
- `eventorch.schedules` — one-to-one with tasks, including `estimated_duration`, `scheduled_start`, `scheduled_end`, `deadline`
- `eventorch.dependencies` — edges with `predecessor_id`, `successor_id`, `dependency_type`, `lag_duration`, UNIQUE constraint, no-self-loop CHECK
- `eventorch.audit_records` — append-only, includes `action`, `entity_type`, `entity_id`, `changes` (JSONB), `occurred_at`
- `eventorch.actors`, `eventorch.task_assignments`, `eventorch.resources`, etc. — deferred to later phases

### 4.2 Migration Strategy

**No new migration needed** for Phase 5. The V1 schema covers everything.

If any schema gaps are discovered during implementation, we will create `V2__event_module_additions.sql` as a new Flyway migration. Candidates:
- Add `eventorch.tasks.sort_order INT` if reordering needs a dedicated column (currently using `position_x`/`position_y` for canvas, which could double as order)

### 4.3 Key Indexes (Already Exist)

- `idx_events_org` on `events(organization_id)` — tenant-scoped listing
- `idx_events_status` on `events(organization_id, status)` — filtered listing
- `idx_tasks_event` on `tasks(event_id)` — task listing within event
- `idx_tasks_status` on `tasks(event_id, status)` — filtered task list
- `idx_dep_predecessor` on `dependencies(predecessor_id)` — downstream lookup
- `idx_dep_successor` on `dependencies(successor_id)` — upstream lookup
- `idx_audit_event` on `audit_records(event_id, occurred_at DESC)` — activity feed

### 4.4 Audit Fields

All entities already have the proper infrastructure:
- `BaseEntity`: `id` (UUID), `createdAt` (Instant), `updatedAt` (Instant) — auto-managed via `@PrePersist`/`@PreUpdate`
- `events.created_by` (UUID → User), `tasks.created_by`, `dependencies.created_by` — set at creation time
- Tenant scoping: `events.organization_id` via `TenantAwareEntity`; other entities scoped via event → organization chain

---

## 5. Implementation Order (Phased Sprints)

### Sprint A: Foundation (Day 1–2) — NO dependencies

**Goal**: Entity classes, enums, repositories, and the first working endpoint (Event CRUD).

**Files to create**:
1. `domain/EventType.java` — enum
2. `domain/EventStatus.java` — enum
3. `domain/BlockPropagation.java` — enum
4. `domain/TaskStatus.java` — enum
5. `domain/Priority.java` — enum
6. `domain/DependencyType.java` — enum
7. `domain/Event.java` — entity extends `TenantAwareEntity`
8. `domain/EventLifecycleStateMachine.java` — domain service
9. `domain/TaskStatusStateMachine.java` — domain service
10. `infrastructure/EventRepository.java` — JPA repository with tenant-scoped queries:
    - `Page<Event> findByOrganizationId(UUID orgId, Pageable pageable)`
    - `Page<Event> findByOrganizationIdAndStatus(...)`
    - `Page<Event> findByOrganizationIdAndNameContainingIgnoreCase(...)`
    - `Optional<Event> findByIdAndOrganizationId(UUID id, UUID orgId)` — for GET/PUT/DELETE (tenant check)
    - `long count()` — maybe not needed
11. `application/EventNotFoundException.java` — extends RuntimeException
12. `application/InvalidTransitionException.java` — extends RuntimeException
13. `application/EventService.java` — CRUD orchestration:
    - `create(CreateEventRequest, TenantContext)` → EventResponse
    - `findById(UUID, TenantContext)` → EventResponse
    - `findAll(Pageable, EventStatus?, String?, TenantContext)` → PaginatedResponse
    - `update(UUID, UpdateEventRequest, TenantContext)` → EventResponse
    - `delete(UUID, TenantContext)` → void (check OWNER role)
    - `changeStatus(UUID, EventStatus, String reason, TenantContext)` → EventResponse
14. `interfaces/dto/CreateEventRequest.java` — record
15. `interfaces/dto/UpdateEventRequest.java` — record
16. `interfaces/dto/EventResponse.java` — record
17. `interfaces/dto/EventListResponse.java` — record
18. `interfaces/dto/ChangeEventStatusRequest.java` — record
19. `interfaces/dto/PaginatedResponse.java` — generic record
20. `interfaces/EventController.java`

**Verification**: Integration test covering event CRUD + status transitions (AC: create, read, list, update, delete, status change with guards).

### Sprint B: Task CRUD (Day 3–4) — depends on Sprint A

**Goal**: Tasks within events, with schedules. State machine enforcement.

**Files to create**:
1. `domain/Task.java` — entity (NOT TenantAware — scoped via eventId)
2. `domain/Schedule.java` — entity (1:1 with Task)
3. `domain/TaskReadinessEvaluator.java` — domain service for READY guard
4. `infrastructure/TaskRepository.java` — JPA repository:
    - `List<Task> findByEventId(UUID eventId)` — all tasks for event
    - `List<Task> findByEventIdAndStatus(UUID eventId, TaskStatus status)`
    - `Optional<Task> findByIdAndEventId(UUID id, UUID eventId)` — composite key lookup
    - `long countByEventIdAndStatusNot(UUID eventId, TaskStatus status)` — for counter updates
    - `List<Task> findAllByEventId(UUID eventId)` — for graph operations
    - `List<Task> findSuccessorsOfTask(UUID taskId, UUID eventId)` — via dependency graph
5. `infrastructure/ScheduleRepository.java` — JPA repository
6. `application/TaskNotFoundException.java`
7. `application/TaskService.java`:
    - `create(UUID eventId, CreateTaskRequest, TenantContext)` → TaskResponse
    - `findByEventId(UUID eventId, TaskStatus?, TenantContext)` → List<TaskResponse>
    - `findById(UUID eventId, UUID taskId, TenantContext)` → TaskResponse
    - `update(UUID eventId, UUID taskId, UpdateTaskRequest, TenantContext)` → TaskResponse
    - `delete(UUID eventId, UUID taskId, TenantContext)` → void (check I-010: no deps)
    - `changeStatus(UUID eventId, UUID taskId, TaskStatus, String reason, TenantContext)` → TaskResponse
8. `interfaces/dto/CreateTaskRequest.java` — record
9. `interfaces/dto/UpdateTaskRequest.java` — record
10. `interfaces/dto/TaskResponse.java` — record (includes Schedule)
11. `interfaces/dto/ChangeTaskStatusRequest.java` — record
12. `interfaces/TaskController.java`

**Key domain logic**: `changeStatus()` triggers:
- **READY**: Automatic if all predecessors met; manual override possible
- **COMPLETED**: Triggers dependency resolution — all successors where ALL predecessors are now COMPLETED (FS) or IN_PROGRESS/COMPLETED (SS) → auto-transition to READY
- **BLOCKED**: If `blockPropagation = HARD`, cascade-block downstream tasks. If SOFT, flag downstream AT_RISK.
- Updates denormalized counters on Event (`totalTasks`, `completedTasks`, `blockedTasks`)

**Verification**: Integration tests for task CRUD, status transitions, dependency resolution on completion, block propagation, READY guard conditions.

### Sprint C: Dependency Management + Graph (Day 5–6) — depends on Sprint B

**Goal**: Create edges between tasks, cycle detection, graph visualization endpoint.

**Files to create**:
1. `domain/Dependency.java` — entity
2. `domain/DependencyAcyclicValidator.java` — DFS cycle detection (pure algorithm, unit-testable)
3. `infrastructure/DependencyRepository.java`:
    - `List<Dependency> findByEventId(UUID eventId)` — all edges
    - `List<Dependency> findByPredecessorId(UUID predecessorId)` — downstream edges
    - `List<Dependency> findBySuccessorId(UUID successorId)` — upstream edges
    - `boolean existsByPredecessorIdAndSuccessorId(UUID predId, UUID succId)` — duplicate check
    - `long deleteByPredecessorIdOrSuccessorId(UUID predId, UUID succId)` — cleanup on task delete
4. `application/CycleDetectedException.java` — with cycle path in message
5. `application/DuplicateDependencyException.java`
6. `application/DependencyService.java`:
    - `create(UUID eventId, CreateDependencyRequest, TenantContext)` → DependencyResponse
    - `findByEventId(UUID eventId, TenantContext)` → List<DependencyResponse>
    - `delete(UUID eventId, UUID depId, TenantContext)` → void
7. `interfaces/dto/CreateDependencyRequest.java`
8. `interfaces/dto/DependencyResponse.java`
9. `interfaces/dto/GraphResponse.java` — nodes + edges
10. `interfaces/DependencyController.java`
11. `interfaces/GraphController.java`

**Cycle Detection Algorithm** (in `domain/DependencyAcyclicValidator.java`):
```
function hasCycle(taskId, proposedSuccessorId, allDependencies):
    // Check if there exists a path from proposedSuccessorId → taskId
    // which would create a cycle: taskId → proposedSuccessorId → ... → taskId
    visited = Set()
    return dfs(proposedSuccessorId, taskId, adjacencyList, visited)

function dfs(current, target, adjacency, visited):
    if current == target: return true  // cycle found
    if current in visited: return false
    visited.add(current)
    for each successor of current in adjacency:
        if dfs(successor, target, adjacency, visited): return true
    return false
```

This is O(V+E) per check, acceptable for 500-node graphs.

**Verification**: Integration tests for dependency CRUD, cycle rejection, duplicate rejection, self-loop rejection, graph response format.

### Sprint D: Activity Feed (Day 7) — depends on Sprint A+B

**Goal**: Audit record creation on state changes, paginated activity feed endpoint.

**Strategy**: Since the `audit_records` table already exists with the V1 schema, and the Domain Events system (Spring Application Events) is deferred to a later phase, we'll take a **pragmatic approach**:

1. **Embed audit record creation in application services** — at each state-changing operation, the service creates an `AuditRecord` and saves it via `AuditRecordRepository` in the same transaction. This is the pattern recommended in `aggregates.md`: "Audit records SHOULD be created in the same transaction as the state change."

2. **AuditRecord domain entity** (lightweight — just a data holder, no business logic since it's append-only):
   - No `extends BaseEntity` (has its own `id`, `createdAt`/`occurredAt` setup)
   - JPA `@Entity` with `@Table(name = "audit_records")`
   - Immutable — no setters for `changes`, only constructor

**Files to create**:
1. `infrastructure/AuditRecordRepository.java`:
    - `Page<AuditRecord> findByEventIdOrderByOccurredAtDesc(UUID eventId, Pageable pageable)`
    - `Page<AuditRecord> findByEventIdAndAction(UUID eventId, String action, Pageable pageable)`
2. `application/ActivityFeedService.java`:
    - `getActivityFeed(UUID eventId, Pageable, String? action, TenantContext)` → PaginatedResponse<ActivityEntryResponse>
3. `interfaces/dto/ActivityEntryResponse.java`
4. `interfaces/ActivityFeedController.java`

**Audit record creation points** (embedded in existing services):

| Action | Trigger | Service |
|---|---|---|
| `EVENT_CREATED` | `EventService.create()` | EventService |
| `EVENT_STATUS_CHANGED` | `EventService.changeStatus()` | EventService |
| `TASK_CREATED` | `TaskService.create()` | TaskService |
| `TASK_STATUS_CHANGED` | `TaskService.changeStatus()` | TaskService |
| `TASK_DELETED` | `TaskService.delete()` | TaskService |
| `DEPENDENCY_CREATED` | `DependencyService.create()` | DependencyService |
| `DEPENDENCY_REMOVED` | `DependencyService.delete()` | DependencyService |

The `AuditRecord` is constructed with:
- `organizationId` → from `TenantContext`
- `eventId` → from the affected event
- `actorId` → `TenantContext.getUserId()`
- `action` → enum string (e.g., `"TASK_STATUS_CHANGED"`)
- `entityType` → `"Task"`, `"Event"`, `"Dependency"`
- `entityId` → the entity's UUID
- `changes` → `{"before": {...}, "after": {...}}` as JSONB
- `occurredAt` → `Instant.now()` at creation time

**Verification**: Integration tests verifying audit records appear for each state change, activity feed pagination, and action filtering.

### Sprint E: Integration Tests + Edge Cases (Day 8) — depends on all above

**Goal**: Comprehensive integration test suite, edge case validation, API documentation.

1. Create shared test base class with JWT helper for authenticated requests
2. Write integration tests:
   - `EventControllerIntegrationTest.java` — CRUD + status transitions + invalid transitions
   - `TaskControllerIntegrationTest.java` — CRUD + status machine + dependency resolution
   - `DependencyControllerIntegrationTest.java` — CRUD + cycle/duplicate/self-loop rejection
   - `EventWorkflowIntegrationTest.java` — end-to-end: create event → add tasks → link deps → complete task → verify successors READY
3. Global exception handler updates — add handlers for:
   - `EventNotFoundException` → 404
   - `TaskNotFoundException` → 404
   - `InvalidTransitionException` → 422 (via InvariantViolationException)
   - `CycleDetectedException` → 422 (via InvariantViolationException)
   - `DuplicateDependencyException` → 409
4. Verify all endpoint responses conform to `ApiResponse<T>` envelope
5. Add tenant-scoping guard to controllers (verify `TenantContext.getOrganizationId()` is used in all service calls)

### Dependency Graph (What Blocks What)

```
Sprint A (Event CRUD)
     │
     ├──▶ Sprint B (Task CRUD)
     │         │
     │         ├──▶ Sprint C (Dependencies + Graph)  ← needs tasks to link
     │         │
     │         └──▶ Sprint D (Activity Feed)  ← needs state changes to record
     │
     └──▶ Sprint E (Integration Tests)  ← needs all above
```

Sprints C and D are independent of each other and can be parallelized.

---

## 6. Patterns to Follow

### 6.1 Existing Code Patterns (from `modules/organization/`)

**Entity pattern**:
```java
// Domain entity with JPA annotations (pragmatic compromise per DDD guide)
@Entity
@Table(name = "events")
@Getter
@Setter
@NoArgsConstructor
public class Event extends TenantAwareEntity {
    // fields with @Column annotations
    // domain behavior methods (not just getters/setters)
}
```

**Repository pattern**:
```java
// JpaRepository interface in infrastructure/
public interface EventRepository extends JpaRepository<Event, UUID> {
    Page<Event> findByOrganizationId(UUID organizationId, Pageable pageable);
    Optional<Event> findByIdAndOrganizationId(UUID id, UUID organizationId);
}
```

**Service pattern**:
```java
@Service
@RequiredArgsConstructor
public class EventService {
    private final EventRepository eventRepository;
    private final TenantContext tenantContext;

    @Transactional
    public EventResponse create(CreateEventRequest request) {
        // validate, create entity, save, return DTO
    }
}
```

**Controller pattern**:
```java
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class EventController {
    private final EventService eventService;

    @PostMapping("/events")
    public ResponseEntity<ApiResponse<EventResponse>> create(
        @Valid @RequestBody CreateEventRequest request
    ) {
        EventResponse response = eventService.create(request);
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(response));
    }
}
```

**DTO pattern** (Java records):
```java
public record CreateEventRequest(
    @NotBlank String name,
    String description,
    // ...
) {}
```

**Test pattern** (from `OrganizationRegistrationControllerIntegrationTest`):
```java
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class EventControllerIntegrationTest {
    @Autowired private WebApplicationContext webApplicationContext;
    private MockMvc mockMvc;

    @BeforeEach
    void setup() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext).build();
    }

    @Nested
    @DisplayName("Event CRUD")
    class EventCrud {
        @Test
        @DisplayName("creates event and returns 201")
        void shouldCreateEvent() throws Exception {
            // register first to get JWT
            // POST /events with JWT header
            // assert 201 + response shape
        }
    }
}
```

### 6.2 Error Handling Pattern

Use `InvariantViolationException` for domain rule violations (422):
```java
throw new InvariantViolationException(
    "I-001",                              // invariant ID
    "Adding this dependency would create a cycle: A → B → C → A",  // message
    "successorId"                         // field path
);
```

This maps to the standard RFC 7807-style response in `GlobalExceptionHandler`.

Use domain-specific exceptions for:
- 404: `EventNotFoundException` / `TaskNotFoundException`
- 422: `InvalidTransitionException` (wrapping `InvariantViolationException`)
- 409: `DuplicateDependencyException`

### 6.3 Tenant Scoping Pattern

All repository queries for multi-tenant entities (Event) include `organizationId`:
```java
// In EventRepository
Page<Event> findByOrganizationId(UUID orgId, Pageable pageable);
Optional<Event> findByIdAndOrganizationId(UUID id, UUID orgId);
```

For entities scoped via Event (Task, Dependency), verify the parent Event belongs to the org:
```java
// In TaskService
Event event = eventRepository.findByIdAndOrganizationId(eventId, tenantContext.getOrganizationId())
    .orElseThrow(() -> new EventNotFoundException(eventId));
```

### 6.4 Counter Denormalization Pattern

When task status changes, update Event counters in the same transaction:
```java
@Transactional
public TaskResponse changeStatus(...) {
    Task task = taskRepo.findByIdAndEventId(taskId, eventId).orElseThrow(...);
    TaskStatus oldStatus = task.getStatus();
    task.transitionStatus(newStatus, reason);
    taskRepo.save(task);

    // Update event counters
    Event event = eventRepo.findById(eventId).orElseThrow(...);
    if (newStatus == TaskStatus.COMPLETED) event.incrementCompletedTasks();
    if (newStatus == TaskStatus.BLOCKED) event.incrementBlockedTasks();
    if (oldStatus == TaskStatus.BLOCKED) event.decrementBlockedTasks();
    eventRepo.save(event);

    // Create audit record
    auditRecordRepo.save(AuditRecord.of(...));

    return TaskResponse.from(task);
}
```

### 6.5 Test Profile Configuration

Use the existing `application.yaml` under `src/test/resources/`:
- H2 in-memory with PostgreSQL mode
- Flyway disabled
- Redis, RabbitMQ, Modulith auto-config excluded
- OTLP disabled
- Custom JWT secret for integration tests

For authenticated test requests, build JWT token helper:
```java
// Add to shared test utilities
public class TestJwtHelper {
    public static String generateTestToken(UUID userId, UUID orgId, String email) {
        // Use the same JsonWebTokenService or construct JWT manually
    }
}
```

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Dependency resolution (READY propagation) logic is complex | Medium | High | Unit-test `TaskReadinessEvaluator` and `DependencyAcyclicValidator` in isolation before integration |
| Graph lock (CONFIRMED event prevents structural changes) may break UX flow | Low | Medium | Clear API error messages; frontend disables edit UI when locked |
| Counter denormalization drift | Medium | Medium | Integration test verifying `total_tasks` = COUNT on every mutation |
| Cycle detection performance on 500+ nodes | Low | Low | O(V+E) DFS is adequate; benchmark with 500-node graph |
| Register-first JWT dance in every test | Low | Low | Build `TestJwtHelper` + shared `@BeforeEach` in base test class |

---

## Exit Criteria (Phase 5 Complete)

- [ ] Event CRUD fully functional (create, read, update, delete, list with filters/pagination)
- [ ] Task CRUD fully functional (create, read, update, delete with dependency checks)
- [ ] Task status state machine enforced (valid transitions only, guards for READY)
- [ ] Event status state machine enforced (valid transitions, graph locking)
- [ ] Dependency CRUD with cycle detection, duplicate rejection, self-loop rejection
- [ ] Activity feed returns paginated audit records for each event
- [ ] Denormalized counters on Event stay consistent
- [ ] All endpoints return `ApiResponse<T>` envelope
- [ ] Error handling maps to proper HTTP status codes (400, 404, 409, 422)
- [ ] Integration test coverage > 80% on service layer
- [ ] All tests pass with `./gradlew test`
- [ ] Tenant isolation verified (cannot access other org's events)
- [ ] Flyway migration verified (no schema drift — V1 already covers tables)

---

## Summary

**Total estimated effort**: 8 development days for backend implementation (single developer)

**Total new files**: ~45 Java files across domain, application, infrastructure, and interfaces layers

**Database migrations**: 0 new migrations needed (V1 schema already covers all Phase 5 tables)

**Key architectural decisions**:
1. Single `modules/event/` module houses Event, Task, Dependency, and Schedule (they share an aggregate consistency boundary)
2. Audit records created synchronously in the same transaction as state changes (pragmatic approach before Spring Application Events are wired)
3. Domain services for cycle detection and readiness evaluation are pure Java algorithms (unit-testable without Spring)
4. Counter denormalization is updated in the same `@Transactional` boundary as the triggering state change
