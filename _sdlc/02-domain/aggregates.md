# Aggregate Definitions & Consistency Boundaries

_Aggregates are clusters of domain objects treated as a single unit for data changes._
_Each aggregate has one root entity. External references hold only the root's ID._

---

## Aggregate Map

```
┌─────────────────────────────────────────────────────────────┐
│                     Organization Aggregate                   │
│  Root: Organization                                          │
│  Contains: Users, ResourceTypes (org-level resources post-MVP)│
│  Boundary: Tenant isolation. All aggregates below are        │
│            children of an Organization.                      │
└─────────────────────────────────────────────────────────────┘
                              │
                              │ 1 : N
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                       Event Aggregate                        │
│  Root: Event                                                 │
│  Contains: Tasks, Dependencies, Actors, TaskAssignments,     │
│            ResourceAssignments, Resources (event-scoped)     │
│  Boundary: Event-level consistency. All task/actor/resource  │
│            mutations within an event are transactional.      │
│  Size: Potentially large (500+ tasks). Load with care.       │
└─────────────────────────────────────────────────────────────┘
                              │
                              │ References by ID only
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                     Audit Aggregate                          │
│  Root: AuditRecord                                           │
│  Contains: Nothing (leaf aggregate)                          │
│  Boundary: Append-only. No updates. No deletes.              │
│  References: Event ID, User ID, entity ID (not FK-constrained│
│              for durability — audit trails survive deletes)  │
└─────────────────────────────────────────────────────────────┘
                              │
                              │ References by ID only
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   Notification Aggregate                     │
│  Root: Notification                                          │
│  Contains: NotificationPreference (per user)                │
│  Boundary: Read/write by notification service only.         │
│            User marks as read. System creates.               │
└─────────────────────────────────────────────────────────────┘
```

---

## Event Aggregate (Primary)

The Event aggregate is the most complex and important. Here's a detailed breakdown:

### Root: Event

The Event entity itself. All external references to anything inside this aggregate
go through the Event ID.

### Internal Entities

| Entity | Relationship to Root | Lifecycle |
|---|---|---|
| Task | Child (event_id FK) | Created/destroyed within event's lifecycle |
| Dependency | Child of Task graph | Created when edge added, destroyed when edge removed |
| Actor | Child (event_id FK) | Added/removed independently of tasks |
| TaskAssignment | Child of Task + Actor | Created when actor assigned, destroyed when unassigned |
| Resource | Child (event_id FK) | Created independently, may outlive event if org-level (post-MVP) |
| ResourceAssignment | Child of Task + Resource | Created when resource assigned, destroyed when unassigned |

### Consistency Rules

1. **Task status transitions**: When a Task moves to `COMPLETED`, all downstream tasks with
   no other incomplete predecessors must move to `READY` — this MUST happen in the same transaction.

2. **Cycle prevention**: When a Dependency edge is added, the system MUST verify no cycle is
   created. This requires graph traversal — acceptable performance for 500-node graphs in a
   single transaction.

3. **Event status transitions**: Event status changes (`PLANNING` → `CONFIRMED`, etc.)
   are single-row updates. No cascading consistency requirements.

4. **Counter denormalization**: `events.total_tasks`, `events.completed_tasks`,
   `events.blocked_tasks` are updated in the same transaction as the task state change.

### Loading Strategy

The full Event aggregate (all tasks, dependencies, actors, resources) could be large.
Loading strategy depends on operation:

| Operation | Load Scope | Rationale |
|---|---|---|
| Dashboard view | Event row + denormalized counters | No need to load tasks |
| Task list view | Event + all Tasks (paginated) | Load tasks, not full dependency graph |
| DAG visualization | Tasks + Dependencies (edges) | Load graph structure, not actors/resources |
| Task detail | Single Task + its dependencies + assignments | Narrow, deep load |
| Critical path calculation | Tasks + Dependencies (by event ID) | Application-layer computation |
| Audit log view | AuditRecords (by event ID, paginated) | Separate aggregate |

**Rule**: Never load the full Event aggregate eagerly. Load only what the operation needs.

---

## Organization Aggregate

### Root: Organization

### Internal Entities

| Entity | Relationship |
|---|---|
| User | Child (organization_id FK) |
| ResourceType | Child (organization_id FK) |

### Consistency Rules

1. **User email uniqueness**: Enforced at the database level (unique constraint on `email`).
   Cross-organization email reuse is allowed (different tenants).

2. **ResourceType deletion**: RESTRICT if Resources of that type exist anywhere in the
   organization.

---

## Audit Aggregate

### Root: AuditRecord

### Key Design Decisions

1. **Append-only**: No UPDATE or DELETE operations on the `audit_records` table.
   Application code must never issue these statements.

2. **No FK constraints to mutable entities**: `entity_id` references are logical, not enforced
   by foreign keys. If a Task is deleted, its audit records survive.

3. **Immutable storage consideration**: At Scale phase, audit records may be moved to an
   append-only storage (e.g., PostgreSQL with `AFTER INSERT` triggers preventing modifications,
   or an immutable blob store).

4. **Not event sourcing**: These are human-readable audit entries, not domain events for
   state reconstruction. Domain events (for event sourcing) come post-MVP and are a
   different concept — they would be stored in a separate event store.

---

## Notification Aggregate

### Root: Notification

### Internal Entities

| Entity | Relationship |
|---|---|
| NotificationPreference | Independent child of User |

### Consistency Rules

1. **Notification creation**: Triggered by domain events (task completed, task blocked, etc.).
   May be created outside the primary transaction (eventual consistency is acceptable for
   notifications — they don't affect business state).

2. **Read status**: Only the recipient User can mark a notification as read. This is a
   single-row update, no cross-aggregate consistency needed.

---

## Cross-Aggregate Communication

```
Event Aggregate ──(state change)──▶ Notification Aggregate
     │                                   │
     │                                   ▼
     │                            Notification created
     │                            (async, eventually consistent)
     │
     └──(state change)──▶ Audit Aggregate
                              │
                              ▼
                         AuditRecord appended
                         (sync, same transaction recommended)
```

**Key rule**: Audit records SHOULD be created in the same transaction as the state change.
Notifications MAY be created asynchronously (eventual consistency).
