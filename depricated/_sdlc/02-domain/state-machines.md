# State Transition Models

_Formal state machines for Event, Task, Resource, and Actor lifecycles._

---

## 1. Event Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT : Create event
    DRAFT --> PLANNING : Start planning
    DRAFT --> CANCELLED : Cancel event
    PLANNING --> CONFIRMED : Confirm plan
    PLANNING --> CANCELLED : Cancel event
    PLANNING --> DRAFT : Revert to draft
    CONFIRMED --> IN_PROGRESS : Start execution
    CONFIRMED --> CANCELLED : Cancel event
    IN_PROGRESS --> COMPLETED : Finish event
    IN_PROGRESS --> CANCELLED : Cancel event (force)
    COMPLETED --> [*]
    CANCELLED --> [*]
```

### Transition Rules

| From | To | Guard Conditions | Side Effects |
|---|---|---|---|
| — | DRAFT | None (creation) | Initialize event, create audit record |
| DRAFT | PLANNING | Event has at least 1 task | Set status, create audit record |
| PLANNING | CONFIRMED | All tasks have status != PENDING (all are scheduled) | Set status, lock graph from structural changes, create audit record |
| CONFIRMED | IN_PROGRESS | Current date >= event start date (or manual override) | Activate real-time dashboard, create audit record |
| IN_PROGRESS | COMPLETED | All tasks COMPLETED or CANCELLED | Finalize event, generate completion report, create audit record |
| Any → | CANCELLED | User has OWNER role | Set status, propagate cancellation to all active tasks, create audit record |
| PLANNING | DRAFT | User has OWNER role | Set status, create audit record |

**Cancellation semantics**: When an Event is cancelled:
1. All `IN_PROGRESS` tasks → `CANCELLED`
2. All `READY` tasks → `CANCELLED`
3. All `PENDING` tasks → `CANCELLED`
4. All `BLOCKED` tasks → `CANCELLED` (block reason: "Event cancelled")
5. All resource assignments are released
6. Notifications sent to all Actors

---

## 2. Task Lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING : Create task
    PENDING --> READY : All predecessors completed
    PENDING --> CANCELLED : Cancel task
    READY --> IN_PROGRESS : Assignee starts work
    READY --> CANCELLED : Cancel task
    IN_PROGRESS --> COMPLETED : Work finished
    IN_PROGRESS --> BLOCKED : Blocker encountered
    IN_PROGRESS --> CANCELLED : Cancel task
    BLOCKED --> IN_PROGRESS : Blocker resolved
    BLOCKED --> CANCELLED : Cancel task
    COMPLETED --> [*]
    CANCELLED --> [*]
```

### Transition Rules

| From | To | Guard Conditions | Side Effects |
|---|---|---|---|
| — | PENDING | None (creation) | Add node to DAG, create audit record |
| PENDING | READY | All FS predecessors = COMPLETED. All SS predecessors = IN_PROGRESS or COMPLETED. | Mark task as actionable, notify assignee, create audit record |
| READY | IN_PROGRESS | Task has an assignee (TaskAssignment exists). No resource conflicts for assigned resources. | Set actual_start, create audit record |
| IN_PROGRESS | COMPLETED | Assignee confirms completion | Set actual_end, set schedule.actual_duration, evaluate all successors (trigger dependency resolution), update Event counters, create audit record |
| IN_PROGRESS | BLOCKED | Block reason provided | If Event.blockPropagation = HARD: cascade-block all downstream tasks. If SOFT: flag downstream as AT_RISK. Notify affected actors. Create audit record. |
| BLOCKED | IN_PROGRESS | Blocker manually resolved | If Event.blockPropagation = HARD: unblock downstream tasks (PENDING only — IN_PROGRESS tasks stay as-is). Clear AT_RISK from downstream. Create audit record. |
| Any → | CANCELLED | User has EDITOR or OWNER role | Remove from active execution. If task had successors, they remain in current state (dependency not met). Create audit record. |

### Key Semantics

**READY transition**: This is the core dependency resolution. When Task A completes or starts:
1. Find all tasks B where A is a predecessor (B depends on A)
2. For each B, check dependency type:
   - FS: Are ALL of B's FS predecessors COMPLETED?
   - SS: Are ALL of B's SS predecessors IN_PROGRESS or COMPLETED?
3. If ALL conditions met, B transitions PENDING → READY
4. Notify B's assignee

**BLOCKED transition**: Behavior depends on `Event.blockPropagation`:
- **SOFT** (default): Downstream tasks flagged `AT_RISK`. No state changes. Human decides escalation.
- **HARD**: All downstream PENDING/READY tasks → BLOCKED. IN_PROGRESS tasks → flagged AT_RISK
  but NOT interrupted (work in progress is respected).
The event owner can toggle this per event. Default is SOFT to prevent one person's delay
from freezing the entire event graph.

**COMPLETED is terminal**: Once a task is COMPLETED, it cannot transition to any other state.
This is a hard invariant. If a completed task needs to be "undone," a NEW task must be created
to represent the re-work. This preserves audit integrity.

---

## 3. Resource Lifecycle

```mermaid
stateDiagram-v2
    [*] --> AVAILABLE : Create resource
    AVAILABLE --> RESERVED : Assign to task
    AVAILABLE --> UNAVAILABLE : Mark unavailable
    RESERVED --> AVAILABLE : Unassign from task
    RESERVED --> IN_USE : Task execution starts
    IN_USE --> AVAILABLE : Task execution ends
    UNAVAILABLE --> AVAILABLE : Mark available again
```

### Transition Rules

| From | To | Guard Conditions | Side Effects |
|---|---|---|---|
| — | AVAILABLE | None (creation) | — |
| AVAILABLE | RESERVED | Assigned to a Task via ResourceAssignment | Check for temporal conflicts (overlapping assignments). Warn if conflict detected. |
| RESERVED | IN_USE | Linked Task transitions to IN_PROGRESS | Auto-transition |
| IN_USE | AVAILABLE | Linked Task transitions to COMPLETED or CANCELLED | Auto-transition |
| AVAILABLE | UNAVAILABLE | Manual override (e.g., equipment broken) | Notify affected task assignees if resource was assigned |
| UNAVAILABLE | AVAILABLE | Manual override | — |

### Conflict Detection

When a Resource is assigned to a Task (RESERVED state):
```
SELECT * FROM resource_assignments ra
JOIN tasks t ON ra.task_id = t.id
WHERE ra.resource_id = :resourceId
  AND t.status NOT IN ('COMPLETED', 'CANCELLED')
  AND ra.start_time < :newEndTime
  AND ra.end_time > :newStartTime
```

If this query returns rows, there is a temporal overlap — a CONFLICT exists.
The system WARNS but does not BLOCK the assignment (human judgment may override).

---

## 4. Actor Lifecycle

```mermaid
stateDiagram-v2
    [*] --> INVITED : Add to event
    INVITED --> ACTIVE : Accept invitation
    INVITED --> DECLINED : Decline invitation
    ACTIVE --> BUSY : Overlapping task assignments
    BUSY --> ACTIVE : Tasks completed
    ACTIVE --> REMOVED : Remove from event
    BUSY --> REMOVED : Remove from event
```

### Transition Rules

| From | To | Guard Condition |
|---|---|---|
| — | INVITED | Actor added to Event by OWNER/EDITOR |
| INVITED | ACTIVE | Actor accepts (or auto-accept for org-internal events) |
| INVITED | DECLINED | Actor declines |
| ACTIVE | REMOVED | Removed by OWNER |
| ACTIVE | BUSY | Actor assigned to 2+ overlapping tasks — informational only |

**Note**: For MVP, the invitation/acceptance flow is simplified — actors added to an event
are automatically ACTIVE. The invitation workflow is a Post-MVP enhancement.
