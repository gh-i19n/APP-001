# Software Requirements Specification (SRS) — Event Orchestrator Platform

_Version 1.0 — MVP (Corporate Events)_

---

## 1. Introduction

### 1.1 Purpose

This SRS defines the complete functional and non-functional requirements for the
Event Orchestrator Platform (EOP) Minimum Viable Product. The MVP targets corporate
event planners and delivers DAG-based event orchestration with real-time operational visibility.

### 1.2 Scope

The MVP supports: event management, DAG-based task orchestration with FINISH_TO_START
and START_TO_START dependencies, resource management with cross-event conflict detection,
actor coordination with role-based access, real-time operational dashboards, in-app and
email notifications, immutable audit logging, and multi-tenant SaaS deployment.

### 1.3 Definitions

| Term | Definition |
|---|---|
| **Event** | The orchestration target (corporate event, conference, offsite) |
| **Task** | A node in the DAG — a unit of work |
| **Dependency** | An edge between two tasks defining execution order |
| **DAG** | Directed Acyclic Graph — the task dependency structure |
| **Critical Path** | The longest path through the DAG; determines minimum event duration |
| **Actor** | A user assigned to an event with a role |
| **Resource** | A physical or logical item needed for task execution |
| **Tenant** | An Organization — the top-level data isolation boundary |
| **Block Propagation** | Configurable behavior when a task is blocked (SOFT = AT_RISK, HARD = cascade block) |

---

## 2. Functional Requirements

### FR-1: Organization & User Management

| ID | Requirement | Priority |
|---|---|---|
| FR-1.1 | User can register a new organization (tenant) with email, password, and organization name | P0 |
| FR-1.2 | User can log in with email/password; receives JWT access token + refresh token | P0 |
| FR-1.3 | User can refresh their access token using a valid refresh token | P0 |
| FR-1.4 | User can log out; refresh token is invalidated | P1 |
| FR-1.5 | Organization admin can invite users to the organization by email | P1 |
| FR-1.6 | Organization admin can remove users from the organization | P1 |
| FR-1.7 | Organization admin can update organization settings (name, timezone) | P1 |

### FR-2: Event Management

| ID | Requirement | Priority |
|---|---|---|
| FR-2.1 | User can create a new event with name, description, type, venue, timezone, dates | P0 |
| FR-2.2 | User can view list of all events in their organization (paginated, searchable) | P0 |
| FR-2.3 | User can view event detail dashboard showing status, task counts, critical path | P0 |
| FR-2.4 | User can update event metadata (name, description, dates, venue) | P1 |
| FR-2.5 | User with OWNER role can transition event status through lifecycle: DRAFT → PLANNING → CONFIRMED → IN_PROGRESS → COMPLETED | P0 |
| FR-2.6 | User with OWNER role can cancel an event from any state (except COMPLETED) | P0 |
| FR-2.7 | System enforces event state machine (e.g., cannot set to IN_PROGRESS from DRAFT) | P0 |
| FR-2.8 | System enforces structural graph lock in CONFIRMED/IN_PROGRESS states | P0 |
| FR-2.9 | User can clone an existing event as a template for a new event | P2 |
| FR-2.10 | System displays denormalized counters: total/completed/blocked tasks on dashboard | P0 |

### FR-3: Task Orchestration (DAG Engine)

| ID | Requirement | Priority |
|---|---|---|
| FR-3.1 | User can create a task with name, description, priority, and schedule | P0 |
| FR-3.2 | User can view all tasks in an event as a list (filterable by status, assignee) | P0 |
| FR-3.3 | User can view task dependency graph as a visual DAG (nodes and edges) | P0 |
| FR-3.4 | User can create a FINISH_TO_START dependency between two tasks | P0 |
| FR-3.5 | User can create a START_TO_START dependency between two tasks | P0 |
| FR-3.6 | System prevents circular dependencies (rejects with clear error) | P0 |
| FR-3.7 | System prevents self-loops (task cannot depend on itself) | P0 |
| FR-3.8 | User can remove a dependency between two tasks | P1 |
| FR-3.9 | User can delete a task (only if it has no dependencies) | P1 |
| FR-3.10 | User can transition task status: PENDING → READY → IN_PROGRESS → COMPLETED | P0 |
| FR-3.11 | User can block a task (IN_PROGRESS → BLOCKED) with a reason | P0 |
| FR-3.12 | User can unblock a task (BLOCKED → IN_PROGRESS) | P0 |
| FR-3.13 | User can cancel a task from any non-terminal state | P1 |
| FR-3.14 | System automatically transitions PENDING → READY when all FS predecessors complete AND all SS predecessors started | P0 |
| FR-3.15 | System calculates and displays the critical path on demand | P0 |
| FR-3.16 | System recalculates critical path when graph structure changes | P1 |
| FR-3.17 | User can set lag duration on a dependency (delay after condition met) | P2 |
| FR-3.18 | User can configure block propagation: SOFT (AT_RISK only) or HARD (cascade block) | P1 |
| FR-3.19 | In SOFT mode, downstream tasks flagged AT_RISK when upstream task blocked | P1 |
| FR-3.20 | In HARD mode, downstream PENDING/READY tasks auto-blocked when upstream blocked | P1 |

### FR-4: Schedule Management

| ID | Requirement | Priority |
|---|---|---|
| FR-4.1 | User can set estimated duration on a task | P0 |
| FR-4.2 | User can set scheduled start and end times on a task | P1 |
| FR-4.3 | User can set a hard deadline on a task | P1 |
| FR-4.4 | System automatically calculates actual duration when task completes | P0 |
| FR-4.5 | System triggers deadline warning notifications when approaching | P2 |

### FR-5: Resource Management

| ID | Requirement | Priority |
|---|---|---|
| FR-5.1 | Organization admin can create resource types with custom attribute schemas | P0 |
| FR-5.2 | User can create resources at the organization level (shared across events) | P0 |
| FR-5.3 | User can add org-level resources to an event | P0 |
| FR-5.4 | User can assign a resource to a task with start/end times | P0 |
| FR-5.5 | User can unassign a resource from a task | P1 |
| FR-5.6 | User can remove a resource from an event | P1 |
| FR-5.7 | System detects temporal resource conflicts (overlapping assignments across events) | P0 |
| FR-5.8 | System warns (does not block) on resource conflicts | P0 |
| FR-5.9 | User can view resource assignments per event | P1 |
| FR-5.10 | User can view resource conflicts across the organization | P1 |

### FR-6: Actor Coordination

| ID | Requirement | Priority |
|---|---|---|
| FR-6.1 | User can add organization members as actors to an event | P0 |
| FR-6.2 | User can assign a role to each actor: OWNER, EDITOR, or VIEWER | P0 |
| FR-6.3 | User can remove an actor from an event | P1 |
| FR-6.4 | User can assign an actor to a task (task assignment) | P0 |
| FR-6.5 | User can reassign a task to a different actor | P1 |
| FR-6.6 | System enforces role-based permissions (OWNER vs EDITOR vs VIEWER) | P0 |
| FR-6.7 | Actor visibility: actors only see events they are members of | P0 |

### FR-7: Real-Time Dashboard

| ID | Requirement | Priority |
|---|---|---|
| FR-7.1 | Dashboard displays live event status, task counts, critical path | P0 |
| FR-7.2 | Task state changes pushed to all connected clients via WebSocket within 500ms | P0 |
| FR-7.3 | WebSocket reconnects with exponential backoff on disconnect | P1 |
| FR-7.4 | Fallback to SSE or polling if WebSocket unavailable | P1 |
| FR-7.5 | Dashboard auto-updates when another user modifies a task | P0 |
| FR-7.6 | Recent activity feed shows last N actions in the event | P1 |

### FR-8: Timeline Visualization

| ID | Requirement | Priority |
|---|---|---|
| FR-8.1 | User can view tasks on a Gantt-style timeline | P1 |
| FR-8.2 | Timeline shows dependency arrows between tasks | P1 |
| FR-8.3 | Timeline highlights critical path visually | P1 |
| FR-8.4 | User can zoom timeline: day, week, month views | P2 |
| FR-8.5 | User can drag tasks on timeline to adjust dates | P2 |

### FR-9: Notifications

| ID | Requirement | Priority |
|---|---|---|
| FR-9.1 | In-app notification bell with unread count | P0 |
| FR-9.2 | System creates notification on: task assigned, task ready, task blocked, deadline approaching, event status changed | P0 |
| FR-9.3 | User can view notification list | P0 |
| FR-9.4 | User can mark notification as read | P1 |
| FR-9.5 | User can mark all notifications as read | P1 |
| FR-9.6 | Email notification sent for: task assigned, task blocked, event status changed | P1 |
| FR-9.7 | User can configure notification preferences (in-app on/off, email on/off per type) | P2 |

### FR-10: Audit Trail

| ID | Requirement | Priority |
|---|---|---|
| FR-10.1 | System records every state change as an immutable audit record | P0 |
| FR-10.2 | Audit record includes: who, what, when, before/after values | P0 |
| FR-10.3 | User can view audit trail for an event (paginated, filterable) | P1 |
| FR-10.4 | Audit records are append-only — no update or delete | P0 |

---

## 3. Non-Functional Requirements

See `01-discovery/non-functional-scope.md` for detailed NFRs. Key SLAs:

| Requirement | Target |
|---|---|
| Platform uptime | 99.9% (normal), 99.99% (active event window) |
| API response P95 (read) | < 200ms |
| API response P95 (write) | < 500ms |
| Real-time state propagation | < 500ms |
| DAG resolution (500 nodes) | < 1 second |
| Page load (initial) | < 2 seconds |
| Concurrent users per event | 50 |
| Tasks per event graph | 500 |

---

## 4. Priority Definitions

| Priority | Definition |
|---|---|
| **P0** | MVP must-have. Ship-blocking if missing. Core value proposition. |
| **P1** | MVP should-have. Important but not ship-blocking. Included if time allows. |
| **P2** | Nice-to-have. Deferred to post-MVP if necessary. |
