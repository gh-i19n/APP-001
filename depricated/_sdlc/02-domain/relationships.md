# Entity Relationships — Event Orchestrator Platform

_Entity-Relationship mapping with cardinalities, foreign keys, and join strategies._

---

## ER Diagram

```mermaid
erDiagram
    Organization ||--o{ User : "has members"
    Organization ||--o{ ResourceType : "defines"
    Organization ||--o{ Resource : "owns (org-level)"
    Organization ||--o{ Event : "owns"
    Organization ||--o{ AuditRecord : "scoped to"

    User ||--o{ Actor : "becomes"
    User ||--o{ Notification : "receives"
    User ||--o{ NotificationPreference : "configures"

    Event ||--o{ Actor : "has"
    Event ||--o{ Task : "contains"
    Event ||--o{ Dependency : "has edges"
    Event ||--o{ EventResource : "links resources"
    Event ||--o{ AuditRecord : "logged for"
    Event ||--o{ Notification : "triggers"

    Task ||--o{ Dependency : "as predecessor"
    Task ||--o{ Dependency : "as successor"
    Task ||--o{ TaskAssignment : "assigned to"
    Task ||--o{ ResourceAssignment : "reserves"
    Task ||--o{ AuditRecord : "audited"
    Task ||--|| Schedule : "has temporal constraints"

    ResourceType ||--o{ Resource : "categorizes"

    Resource ||--o{ EventResource : "added to events"
    Resource ||--o{ ResourceAssignment : "allocated in"

    Actor ||--o{ TaskAssignment : "assigned to"
```

---

## Relationship Cardinalities

| Parent | Child | Cardinality | FK Column | Delete Rule |
|---|---|---|---|---|
| Organization | User | 1 : N | `users.organization_id` | CASCADE (org deletion cascades everything) |
| Organization | Event | 1 : N | `events.organization_id` | CASCADE |
| Organization | Resource | 1 : N | `resources.organization_id` | CASCADE |
| Organization | ResourceType | 1 : N | `resource_types.organization_id` | CASCADE |
| Event | Task | 1 : N | `tasks.event_id` | CASCADE |
| Event | Actor | 1 : N | `actors.event_id` | CASCADE |
| Event | EventResource | 1 : N | `event_resources.event_id` | CASCADE |
| Event | AuditRecord | 1 : N | `audit_records.event_id` | NO ACTION (audit trails outlive events) |
| Task | Schedule | 1 : 1 | `schedules.task_id` | CASCADE |
| User | Actor | 1 : N | `actors.user_id` | CASCADE (when user deleted, remove from events) |
| User | Notification | 1 : N | `notifications.user_id` | CASCADE |
| ResourceType | Resource | 1 : N | `resources.resource_type_id` | RESTRICT (can't delete type if resources exist) |
| Resource | EventResource | 1 : N | `event_resources.resource_id` | CASCADE |
| Resource | ResourceAssignment | 1 : N | `resource_assignments.resource_id` | RESTRICT (can't delete resource if assigned to active tasks) |
| Task | Dependency (as predecessor) | 1 : N | `dependencies.predecessor_id` | CASCADE |
| Task | Dependency (as successor) | 1 : N | `dependencies.successor_id` | CASCADE |
| Task | TaskAssignment | 1 : N | `task_assignments.task_id` | CASCADE |
| Task | ResourceAssignment | 1 : N | `resource_assignments.task_id` | CASCADE |
| Actor | TaskAssignment | 1 : N | `task_assignments.actor_id` | CASCADE |

---

## Join Tables (Many-to-Many)

| Join Entity | Left | Right | Additional Columns |
|---|---|---|---|
| TaskAssignment | Task | Actor | `assigned_at`, `assigned_by` |
| ResourceAssignment | Task | Resource | `start_time`, `end_time`, `quantity` |
| EventResource | Event | Resource | `added_at`, `added_by` |
| Dependency | Task (predecessor) | Task (successor) | `dependency_type`, `lag_duration` |
| Actor | Event | User | `role`, `availability_status`, `joined_at` |
| Schedule | Task (one-to-one) | — | `estimated_duration`, `scheduled_start`, `scheduled_end`, `deadline`, `recurrence_rule` |

---

## Query Patterns & Optimization

### Critical Queries

| Query | Pattern | Optimization |
|---|---|---|---|
| Get downstream tasks (dependency resolution) | Recursive CTE from `dependencies` | Index on `(successor_id)`, `(predecessor_id)` |
| Get critical path | Topological sort + longest path in application layer | Cache per event, invalidate on graph mutation |
| Get all tasks for an event | Simple join `tasks WHERE event_id = ?` | Index on `(event_id, status)` |
| Get task schedule | Join `tasks JOIN schedules ON tasks.schedule_id = schedules.id` | Index on `(task_id)` |
| Get audit trail for an event | Select from `audit_records WHERE event_id = ? ORDER BY occurred_at DESC` | Index on `(event_id, occurred_at)` |
| Detect resource conflicts (cross-event) | Overlap query on `resource_assignments` JOIN `tasks` JOIN `events` for org scope | GiST index on `(resource_id, start_time, end_time)` with `&&` overlap operator |
| Get org resources for an event | Select from `event_resources WHERE event_id = ?` JOIN `resources` | Index on `(event_id)` |
| Tenant-scoped queries | Every query filtered by `organization_id` | Index on `(organization_id, ...)` for composite keys |

### Denormalization Strategy

Some fields are cached on the Event aggregate for dashboard performance:
- `events.total_tasks` — updated synchronously on task create/delete
- `events.completed_tasks` — updated synchronously on task completion
- `events.blocked_tasks` — updated synchronously on task block/unblock
- `events.critical_path_duration` — recalculated lazily (on view, or on significant graph change)

This avoids expensive COUNT queries on every dashboard load. Cache consistency is maintained
by updating the counters in the same transaction as the state change.
