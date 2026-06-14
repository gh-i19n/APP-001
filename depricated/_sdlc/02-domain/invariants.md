# Core Invariants & Business Rules

_Non-negotiable constraints. Every invariant listed here MUST be enforced by the system._
_A violation of any invariant is a bug, not a feature request._

---

## 1. Graph Invariants (DAG)

| # | Invariant | Enforcement Layer | Error Response |
|---|---|---|---|
| **I-001** | No circular dependencies. The task dependency graph MUST be acyclic. | Application (cycle detection on edge creation) + Database (no cycles in adjacency list) | HTTP 422: "Adding this dependency would create a cycle" |
| **I-002** | No self-loops. A task cannot depend on itself. | Application (validation before insert) | HTTP 422: "A task cannot depend on itself" |
| **I-003** | No duplicate edges. A dependency between the same predecessor and successor cannot exist more than once. | Database (UNIQUE constraint on (predecessor_id, successor_id)) | HTTP 409: "This dependency already exists" |
| **I-004** | All predecessors must belong to the same Event as the successor. | Application (validate event_id matches) | HTTP 422: "Tasks must belong to the same event" |

---

## 2. Task State Invariants

| # | Invariant | Enforcement Layer |
|---|---|---|
| **I-005** | A task can transition to READY ONLY IF: (a) ALL FINISH_TO_START predecessors are COMPLETED, AND (b) ALL START_TO_START predecessors are IN_PROGRESS or COMPLETED. | Application (state transition guard) |
| **I-005a** | When Event.blockPropagation = HARD and a task transitions to BLOCKED: all downstream PENDING/READY tasks MUST transition to BLOCKED. IN_PROGRESS downstream tasks are flagged AT_RISK but NOT interrupted. | Application (state transition guard) |
| **I-005b** | When Event.blockPropagation = SOFT and a task transitions to BLOCKED: downstream tasks are flagged AT_RISK with NO state change. | Application (state transition guard) |
| **I-006** | A COMPLETED task MUST NOT transition to any other state. COMPLETED is terminal (except for event replay post-MVP). | Application (state machine) |
| **I-007** | A CANCELLED task MUST NOT transition to any other state. CANCELLED is terminal. | Application (state machine) |
| **I-008** | A task's `actual_duration` MUST be calculated as `actual_end - actual_start` when transitioning to COMPLETED. | Application (derived field) |
| **I-009** | If a task has `estimated_duration`, it MUST be a positive duration (PT0S is not allowed for estimable tasks). | Application (validation) |
| **I-010** | A task cannot be deleted if it has ANY incoming or outgoing dependencies. Edges must be removed first. | Application (pre-delete check) |

---

## 3. Event State Invariants

| # | Invariant | Enforcement Layer |
|---|---|---|
| **I-011** | An Event in CONFIRMED status MUST NOT allow structural graph changes (add/remove tasks, add/remove edges). Only task status updates and assignments are allowed. | Application (state machine guard) |
| **I-012** | An Event in IN_PROGRESS status MUST NOT allow graph changes (same as CONFIRMED, stricter). | Application (state machine guard) |
| **I-013** | An Event can transition to COMPLETED ONLY IF all tasks are COMPLETED or CANCELLED. | Application (pre-transition check) |
| **I-014** | When an Event is CANCELLED, all active tasks (not COMPLETED/CANCELLED) MUST be transitioned to CANCELLED. | Application (cascading transition, within transaction) |

---

## 4. Multi-Tenancy Invariants

| # | Invariant | Enforcement Layer |
|---|---|---|
| **I-015** | Every query MUST be scoped to a single tenant (`organization_id`). No cross-tenant data access. | Application (repository base class) + Database (RLS as defense-in-depth) |
| **I-016** | A User belongs to exactly ONE Organization. Cross-organization membership is not supported in MVP. | Database (FK + application validation) |
| **I-017** | Tenant context MUST be resolved from the JWT at the API boundary before any business logic executes. | Application (Spring Security filter — fail fast if missing) |

---

## 5. Resource Invariants

| # | Invariant | Enforcement Layer |
|---|---|---|
| **I-018** | A ResourceAssignment MUST have `start_time < end_time`. Negative or zero-duration assignments are invalid. | Application (validation) |
| **I-019** | A Resource cannot be deleted if it has active (non-completed-task) ResourceAssignments. | Application (pre-delete check) |
| **I-020** | ResourceType cannot be deleted if any Resource references it. | Database (RESTRICT foreign key) |

---

## 6. Actor Invariants

| # | Invariant | Enforcement Layer |
|---|---|---|
| **I-021** | An Actor cannot be added to an Event more than once. | Database (UNIQUE constraint on (event_id, user_id)) |
| **I-022** | Only an OWNER can change the Event's status or remove other Actors. | Application (authorization check) |
| **I-023** | A User cannot be removed from the Organization while they are an Actor in any active Event. | Application (pre-delete check) |

---

## 7. Audit Invariants

| # | Invariant | Enforcement Layer |
|---|---|---|
| **I-024** | Audit records are APPEND-ONLY. No UPDATE or DELETE operations are permitted on the audit_records table. | Database (revoke UPDATE/DELETE permissions from application user) + Application (no update/delete code paths) |
| **I-025** | Every state change in the domain MUST generate an AuditRecord. No state change is silent. | Application (audit service called from every state transition) |
| **I-026** | An AuditRecord's `occurred_at` timestamp MUST be set by the application server clock at the time of the event, not the database default. | Application (explicit timestamp setting) |

---

## 8. Authorization Rules

| # | Rule | Enforcement |
|---|---|---|
| **A-001** | Only Event OWNER can change Event status (DRAFT→PLANNING, CONFIRMED→IN_PROGRESS, etc.) | Application (role check) |
| **A-002** | Event OWNER and EDITOR can create/edit/delete Tasks, Dependencies, Resources | Application (role check) |
| **A-003** | Event VIEWER can only read — no mutations | Application (role check) |
| **A-004** | ORG_ADMIN can manage Organization settings, invite/remove users, view all events | Application (role check) |
| **A-005** | Only the notification recipient can mark a notification as read | Application (user ID check) |

---

## 9. Data Integrity Rules

| # | Rule | Enforcement |
|---|---|---|
| **D-001** | `events.total_tasks` MUST equal `COUNT(tasks) WHERE event_id = ? AND status != 'CANCELLED'` | Application (denormalized counter updated synchronously) |
| **D-002** | `events.completed_tasks` MUST equal `COUNT(tasks) WHERE event_id = ? AND status = 'COMPLETED'` | Application (denormalized counter) |
| **D-003** | `events.blocked_tasks` MUST equal `COUNT(tasks) WHERE event_id = ? AND status = 'BLOCKED'` | Application (denormalized counter) |
| **D-004** | When a Task is created, `events.total_tasks` must increment. When a Task is hard-deleted, it must decrement. | Application (same transaction) |

---

## 10. Scheduling Rules (MVP)

| # | Rule | Enforcement |
|---|---|---|
| **S-001** | `scheduled_start` must be before `scheduled_end` if both are set | Application (validation) |
| **S-002** | `deadline` must be after `scheduled_start` if both are set | Application (validation) |
| **S-003** | A successor task's `scheduled_start` cannot be before its predecessor's `scheduled_end` (for FINISH_TO_START) — WARNING only, not hard block | Application (soft validation) |

---

## Violation Response Pattern

When an invariant is violated, the system responds with:

```json
{
  "status": "error",
  "message": "Human-readable explanation of what went wrong",
  "errors": [
    {
      "code": "INVARIANT_VIOLATION",
      "invariant": "I-001",
      "detail": "Adding this dependency would create a cycle: A → B → C → A",
      "path": "successorId"
    }
  ],
  "timestamp": "2026-05-08T12:00:00Z"
}
```

Each invariant violation includes the invariant ID (e.g., `I-001`) so that support and debugging
can trace exactly which business rule was violated.
