# Use Cases — Event Orchestrator Platform

## UC-01: Create and Plan an Event

**Actor**: Event Planner (EDITOR or OWNER role)

**Preconditions**:
- Actor is authenticated and belongs to an organization
- Actor has at least EDITOR role in the target event (or is creating a new one)

**Main Flow**:
1. Actor creates a new event: names it, selects type "Corporate Event", sets tentative dates
2. System creates event with status DRAFT, returns event ID
3. Actor creates tasks for the event: "Book venue", "Send invitations", "Arrange catering", etc.
4. For each task, actor optionally sets estimated duration, assigns an actor
5. Actor creates dependencies: "Book venue" → "Send invitations" (FINISH_TO_START)
6. Actor creates START_TO_START dependency: "Setup AV" → "Rig lighting"
7. System validates no cycles exist in the graph
8. Actor reviews the DAG visually, adjusts as needed
9. Actor transitions event from DRAFT → PLANNING

**Postconditions**:
- Event is in PLANNING state with a valid DAG
- All tasks are PENDING (waiting for dependencies to resolve)
- Audit records exist for event creation and all task/dependency creations

**Alternative Flows**:
- **Cycle detected**: System rejects dependency, displays "Adding this dependency would create a cycle"
- **Missing required fields**: System returns validation errors

---

## UC-02: Execute an Event (Day of Operation)

**Actor**: Event Planner (EDITOR or OWNER)

**Preconditions**:
- Event is in CONFIRMED state
- All tasks have been assigned to actors
- Resources have been allocated

**Main Flow**:
1. On event day, actor transitions event from CONFIRMED → IN_PROGRESS
2. System activates real-time operational dashboard
3. Root tasks (no predecessors) automatically transition to READY
4. Actor (or assignee) starts a READY task → transitions to IN_PROGRESS
5. Actor completes a task → transitions to COMPLETED
6. System evaluates all successors: if all predecessors complete/started, successors → READY
7. System pushes state change to all connected clients via WebSocket
8. Actor repeats steps 4–7 until all tasks are COMPLETED
9. Actor transitions event from IN_PROGRESS → COMPLETED

**Postconditions**:
- Event is COMPLETED
- All tasks are COMPLETED or CANCELLED
- Full audit trail of every state change exists

**Alternative Flows**:
- **Task blocked**: Actor blocks a task (IN_PROGRESS → BLOCKED) with reason "Venue AC broken"
  - SOFT mode: downstream tasks flagged AT_RISK, assignees notified
  - HARD mode: downstream PENDING/READY tasks → BLOCKED
  - Actor resolves blocker and unblocks → BLOCKED → IN_PROGRESS
- **Resource conflict**: When assigning resource, system warns "Venue A is also assigned to Task X in Event Y"

---

## UC-03: Visual DAG Editor

**Actor**: Event Planner

**Preconditions**:
- Event exists with at least one task
- Event is in DRAFT or PLANNING state (graph is editable)

**Main Flow**:
1. Actor opens the DAG visual editor for the event
2. System renders all tasks as nodes and dependencies as directed edges
3. Actor drags a new task node onto the canvas → creates a task
4. Actor draws an edge from Task A to Task B → creates a FINISH_TO_START dependency
5. Actor selects edge, changes type to START_TO_START
6. Actor moves nodes to organize the visual layout
7. System preserves node positions
8. Actor clicks "Calculate Critical Path" — system highlights the critical path in red

**Postconditions**:
- Graph structure is persisted with node positions
- All invariants are enforced (no cycles, no self-loops)

---

## UC-04: Manage Resources Across Events

**Actor**: Event Planner or Organization Admin

**Preconditions**:
- Organization has existing resources defined
- Actor is planning one or more events

**Main Flow**:
1. Actor creates an org-level resource: "Main Conference Room" (type: Venue)
2. Actor adds the resource to Event A
3. Actor assigns the resource to Task "Setup presentation" with time range 9:00–12:00
4. Actor is planning Event B (same day)
5. Actor adds the same resource to Event B
6. Actor attempts to assign resource to Task "Team meeting" with time range 10:00–11:00
7. System detects overlap and warns: "Main Conference Room is already assigned to Event A: Setup presentation (9:00–12:00)"
8. Actor chooses to keep the assignment (manual override) or adjust times

**Postconditions**:
- Resource has assignments in two events
- Conflict is recorded and visible

---

## UC-05: Configure Block Propagation

**Actor**: Event OWNER

**Preconditions**:
- Event has tasks and dependencies
- Event is in PLANNING or CONFIRMED state

**Main Flow**:
1. Actor opens event settings
2. Actor toggles block propagation from SOFT (default) to HARD
3. Later, Task A is blocked by an assignee
4. System cascades: all downstream PENDING/READY tasks → BLOCKED with reason "Upstream task 'Task A' blocked"
5. IN_PROGRESS downstream tasks are flagged AT_RISK but not interrupted
6. When Task A is unblocked, downstream BLOCKED tasks → their previous state (PENDING or READY)
7. AT_RISK flags are cleared

**Postconditions**:
- Event's blockPropagation setting is HARD
- Cascade behavior is active

---

## UC-06: View Audit Trail

**Actor**: Event VIEWER, EDITOR, or OWNER

**Preconditions**:
- Event has activity (tasks created, status changed, etc.)

**Main Flow**:
1. Actor navigates to event audit log
2. System displays paginated audit records, newest first
3. Actor filters by: action type (TASK_STATUS_CHANGED, etc.), date range, actor
4. Each record shows: timestamp, user name, action, entity, before/after values

**Postconditions**:
- Actor has visibility into all changes made to the event
