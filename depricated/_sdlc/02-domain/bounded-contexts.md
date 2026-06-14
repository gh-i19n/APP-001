# Bounded Contexts

_Domain-Driven Design bounded context map for the Event Orchestrator Platform._

---

## Context Map

```mermaid
graph TD
    subgraph "Event Orchestrator Platform — Bounded Contexts"
        OC[Organization Context]
        EC[Event Management Context]
        TC[Task Orchestration Context]
        RC[Resource Management Context]
        AC[Actor Coordination Context]
        SC[Scheduling Context]
        NC[Notification Context]
        AUC[Audit Context]
    end

    OC -->|"tenant provisioning"| EC
    OC -->|"user management"| AC
    EC -->|"event lifecycle"| TC
    EC -->|"event scope"| RC
    EC -->|"event membership"| AC
    TC -->|"task-resource binding"| RC
    TC -->|"task-actor binding"| AC
    TC -->|"temporal constraints"| SC
    TC -->|"state changes → notifications"| NC
    TC -->|"state changes → audit"| AUC
    RC -->|"resource conflicts"| SC
    AC -->|"actor availability"| SC
    NC -->|"preferences"| OC
```

---

## Context Descriptions

### 1. Organization Context

| Attribute | Detail |
|---|---|
| **Purpose** | Tenant management, user provisioning, organization settings |
| **Owner** | Organization aggregate |
| **Core Entities** | Organization, User, ResourceType |
| **Upstream of** | All other contexts (provides tenant scope and user identity) |
| **Communication** | Synchronous (tenant context resolution at API boundary) |

### 2. Event Management Context

| Attribute | Detail |
|---|---|
| **Purpose** | Event CRUD, lifecycle state management, event metadata |
| **Owner** | Event aggregate (as container, not as execution logic) |
| **Core Entities** | Event |
| **Upstream of** | Task Orchestration, Resource Management, Actor Coordination |
| **Communication** | Synchronous (event exists before tasks/resources/actors) |

### 3. Task Orchestration Context

| Attribute | Detail |
|---|---|
| **Purpose** | DAG management, dependency resolution, task state machine execution |
| **Owner** | Task aggregate (within Event aggregate boundary) |
| **Core Entities** | Task, Dependency |
| **Key Algorithms** | Dependency propagation, cycle detection, critical path |
| **Upstream of** | Notification Context (state changes trigger notifications), Audit Context |
| **Downstream of** | Event Management (event must exist), Scheduling (temporal constraints) |

**This is the most critical bounded context.** It implements the core value proposition:
DAG-based workflow orchestration.

### 4. Resource Management Context

| Attribute | Detail |
|---|---|
| **Purpose** | Resource type definitions, resource allocation, conflict detection |
| **Owner** | Resource aggregate |
| **Core Entities** | Resource, ResourceType, ResourceAssignment |
| **Upstream of** | Scheduling Context (resource temporal constraints) |
| **Downstream of** | Event Management (resources scoped to event), Task Orchestration (resources assigned to tasks) |

### 5. Actor Coordination Context

| Attribute | Detail |
|---|---|
| **Purpose** | Actor membership in events, role assignment, availability tracking |
| **Owner** | Actor entity (within Event aggregate) |
| **Core Entities** | Actor, TaskAssignment |
| **Downstream of** | Organization Context (actors are users), Event Management (actors belong to events), Task Orchestration (actors assigned to tasks) |

### 6. Scheduling Context

| Attribute | Detail |
|---|---|
| **Purpose** | Temporal constraints, timeline management, scheduling conflict detection |
| **Core Entities** | Schedule (embedded in Task as scheduled_start/scheduled_end/deadline) |
| **Key Operations** | Temporal overlap detection, critical path time calculation, lag duration enforcement |
| **Downstream of** | Task Orchestration, Resource Management, Actor Coordination |

**Note**: In MVP, Scheduling is not a separate aggregate — temporal data lives on the Task
entity. It's modeled as a separate bounded context because it has distinct logic and could
be extracted into a dedicated scheduling engine post-MVP.

### 7. Notification Context

| Attribute | Detail |
|---|---|
| **Purpose** | Event-driven communication to users via in-app, email, and future channels |
| **Owner** | Notification aggregate |
| **Core Entities** | Notification, NotificationPreference |
| **Communication Style** | Eventual consistency (notifications are not critical path for domain operations) |
| **Downstream of** | Task Orchestration (state changes), Event Management (event status changes) |

### 8. Audit Context

| Attribute | Detail |
|---|---|
| **Purpose** | Immutable, append-only record of all domain state changes |
| **Owner** | AuditRecord aggregate (standalone) |
| **Core Entities** | AuditRecord |
| **Communication Style** | Synchronous within transaction (audit records must not be lost) |
| **Downstream of** | All contexts (every state change in any context generates an audit record) |

---

## Context Relationship Patterns

| Relationship | Contexts | Pattern | Rationale |
|---|---|---|---|
| **Shared Kernel** | Task Orchestration + Scheduling | Shared Task entity (scheduling data is on Task) | Premature to separate; scheduling logic is co-located with task execution |
| **Customer-Supplier** | Task Orchestration → Notification | Task Orchestration (upstream) emits events; Notification (downstream) consumes | Notifications are secondary; task execution should not block on notification delivery |
| **Conformist** | Notification → Organization | Notification uses User IDs from Organization context | Notification doesn't need user details beyond ID and email |
| **Separate Ways** | Audit → All contexts | Audit is a standalone, append-only context that records everything | Audit must not couple to any context's internal model |
| **Open Host Service** | Organization → All contexts | Organization provides tenant/user data via a well-defined API | All contexts need tenant/user context; a shared API prevents duplication |

---

## Context Integration Events

When state changes in one context affect another, integration events are used:

| Source Context | Event | Target Context | Delivery |
|---|---|---|---|
| Task Orchestration | `TaskCompleted(taskId, eventId)` | Notification, Audit, Scheduling | Sync (Audit) + Async (Notification) |
| Task Orchestration | `TaskBlocked(taskId, reason)` | Notification, Audit | Sync (Audit) + Async (Notification) |
| Task Orchestration | `DependencyAdded(edgeId, predId, succId)` | Audit, Scheduling | Sync (Audit) + Async (critical path recalc) |
| Event Management | `EventStatusChanged(eventId, oldStatus, newStatus)` | Audit, Notification | Sync (Audit) + Async (Notification) |
| Resource Management | `ResourceAssigned(resourceId, taskId)` | Audit, Scheduling | Sync (Audit) + Async (conflict check) |
| Actor Coordination | `TaskAssigned(taskId, actorId)` | Audit, Notification | Sync (Audit) + Async (Notification) |

**For MVP**, these "integration events" are implemented as direct method calls within the modular
monolith (Spring application events or direct service calls), NOT as a message broker.
The async/sync distinction above prepares for a future where these contexts are separate services.
