# User Stories & Acceptance Criteria — Event Orchestrator Platform MVP

_Organized by feature area. P0 = MVP critical path. P1 = MVP should-have. P2 = deferred._

---

## Event Management

### US-001: Create Event

**As a** corporate event planner
**I want to** create a new event with name, type, dates, and venue
**So that** I can begin planning an event on the platform

**Priority**: P0

**Acceptance Criteria**:
- [ ] AC-001.1: Form accepts: name (required), description, event type (dropdown: CORPORATE_EVENT default), start date, end date, venue name, venue address, timezone (auto-detected)
- [ ] AC-001.2: On submit, event is created with status DRAFT and user is navigated to event dashboard
- [ ] AC-001.3: Validation errors display inline for: missing name, end date before start date
- [ ] AC-001.4: Created event appears in the event list with correct metadata

---

### US-002: Event List

**As a** corporate event planner
**I want to** view all events in my organization
**So that** I can navigate between multiple events

**Priority**: P0

**Acceptance Criteria**:
- [ ] AC-002.1: Paginated table/list displays: event name, type, status, dates, task progress (completed/total)
- [ ] AC-002.2: Search by event name (client-side filter for MVP)
- [ ] AC-002.3: Filter by status (DRAFT, PLANNING, CONFIRMED, IN_PROGRESS, COMPLETED, CANCELLED)
- [ ] AC-002.4: Clicking an event navigates to its dashboard
- [ ] AC-002.5: Empty state: "No events yet. Create your first event" with CTA button

---

### US-003: Event Status Transitions

**As an** event owner
**I want to** move my event through its lifecycle states
**So that** I can control the planning and execution phases

**Priority**: P0

**Acceptance Criteria**:
- [ ] AC-003.1: Status dropdown/button shows valid next states based on current state
- [ ] AC-003.2: DRAFT → PLANNING allowed (requires at least 1 task)
- [ ] AC-003.3: PLANNING → CONFIRMED allowed (graph locked afterward)
- [ ] AC-003.4: CONFIRMED → IN_PROGRESS allowed
- [ ] AC-003.5: IN_PROGRESS → COMPLETED allowed (requires all tasks COMPLETED or CANCELLED)
- [ ] AC-003.6: Cancel allowed from DRAFT, PLANNING, CONFIRMED, IN_PROGRESS (requires OWNER role)
- [ ] AC-003.7: When cancelled, all active tasks auto-cancelled with reason "Event cancelled"
- [ ] AC-003.8: Transition creates audit record
- [ ] AC-003.9: Non-OWNER users cannot transition status (button disabled/hidden)

---

### US-004: Event Dashboard

**As a** corporate event planner
**I want to** see a real-time overview of my event's status
**So that** I can monitor progress at a glance

**Priority**: P0

**Acceptance Criteria**:
- [ ] AC-004.1: Dashboard displays: event name, status badge, dates, venue
- [ ] AC-004.2: Task progress bar: completed/total/blocked counts
- [ ] AC-004.3: Critical path duration displayed (recalculated on demand)
- [ ] AC-004.4: Recent activity feed (last 20 audit records)
- [ ] AC-004.5: Dashboard auto-updates via WebSocket when any task state changes
- [ ] AC-004.6: Navigation tabs: Tasks, Graph, Timeline, Resources, Actors, Audit

---

## Task Orchestration

### US-005: Create Task

**As a** corporate event planner
**I want to** add tasks to my event with schedules
**So that** I can model the work that needs to be done

**Priority**: P0

**Acceptance Criteria**:
- [ ] AC-005.1: Form accepts: name (required), description, priority (LOW/MEDIUM/HIGH/CRITICAL), estimated duration, scheduled start/end, deadline
- [ ] AC-005.2: Task created with status PENDING
- [ ] AC-005.3: Task appears in the task list and DAG editor
- [ ] AC-005.4: Event total_tasks counter increments

---

### US-006: Task State Transitions

**As a** task assignee
**I want to** update task status as work progresses
**So that** the team has real-time visibility into progress

**Priority**: P0

**Acceptance Criteria**:
- [ ] AC-006.1: Valid transitions available based on current state (state machine enforced)
- [ ] AC-006.2: PENDING → READY: automatic when dependencies met. User can also manually set to READY if no FS/SS predecessors.
- [ ] AC-006.3: READY → IN_PROGRESS: user confirms start. actual_start recorded.
- [ ] AC-006.4: IN_PROGRESS → COMPLETED: user confirms. actual_end recorded, actual_duration calculated.
- [ ] AC-006.5: IN_PROGRESS → BLOCKED: user provides reason. Behavior depends on blockPropagation setting.
- [ ] AC-006.6: BLOCKED → IN_PROGRESS: user resolves blocker.
- [ ] AC-006.7: Terminal states (COMPLETED, CANCELLED) cannot transition further.
- [ ] AC-006.8: State change creates audit record and triggers WebSocket push.

---

### US-007: Dependency Management

**As a** corporate event planner
**I want to** define dependencies between tasks
**So that** the system can manage execution order and flag at-risk tasks

**Priority**: P0

**Acceptance Criteria**:
- [ ] AC-007.1: Can create FINISH_TO_START dependency: "Task B starts after Task A finishes"
- [ ] AC-007.2: Can create START_TO_START dependency: "Task B starts after Task A starts"
- [ ] AC-007.3: System rejects edge if it would create a cycle (error: "Adding this dependency would create a cycle: A → B → C → A")
- [ ] AC-007.4: System rejects self-loop (error: "A task cannot depend on itself")
- [ ] AC-007.5: System rejects duplicate edge (error: "This dependency already exists")
- [ ] AC-007.6: Can remove a dependency edge
- [ ] AC-007.7: When Task A completes (FS) or starts (SS), all successors with all preconditions met → READY

---

### US-008: Critical Path

**As a** corporate event planner
**I want to** see the critical path for my event
**So that** I know which tasks determine the minimum event duration

**Priority**: P1

**Acceptance Criteria**:
- [ ] AC-008.1: "Calculate Critical Path" button available on graph view and task list
- [ ] AC-008.2: Critical path tasks visually highlighted (red border/color)
- [ ] AC-008.3: Critical path total duration displayed
- [ ] AC-008.4: Critical path recalculates when graph structure changes (or on demand)

---

### US-009: Block Propagation Configuration

**As an** event owner
**I want to** configure how blocked tasks affect downstream tasks
**So that** I can choose between aggressive cascading (HARD) or informational alerting (SOFT)

**Priority**: P1

**Acceptance Criteria**:
- [ ] AC-009.1: Event settings includes blockPropagation toggle: SOFT (default) / HARD
- [ ] AC-009.2: SOFT: blocked task → downstream flagged AT_RISK (visual overlay). No state change.
- [ ] AC-009.3: HARD: blocked task → downstream PENDING/READY → BLOCKED. IN_PROGRESS stays IN_PROGRESS but flagged AT_RISK.
- [ ] AC-009.4: HARD unblock: downstream BLOCKED tasks → previous state (PENDING or READY). AT_RISK cleared.
- [ ] AC-009.5: Toggle takes effect immediately (applies to future blocks, not past).

---

## Resource Management

### US-010: Resource Management

**As a** corporate event planner
**I want to** create and manage resources across events
**So that** I can avoid double-booking and track resource usage

**Priority**: P0

**Acceptance Criteria**:
- [ ] AC-010.1: Can create org-level resource with: name, resource type, capacity, custom attributes
- [ ] AC-010.2: Can add resource to an event
- [ ] AC-010.3: Can assign resource to a task with start/end times
- [ ] AC-010.4: System detects temporal conflicts across events and warns
- [ ] AC-010.5: Conflict warning shows: conflicting event name, task name, time range
- [ ] AC-010.6: User can override conflict warning and keep assignment
- [ ] AC-010.7: Can view resource assignments per event and per resource

---

## Actor Management

### US-011: Actor & Role Management

**As a** corporate event planner
**I want to** add team members to my event with specific roles
**So that** the right people have the right access to plan and execute

**Priority**: P0

**Acceptance Criteria**:
- [ ] AC-011.1: Can add org members to event as actors
- [ ] AC-011.2: Can assign role: OWNER (full control), EDITOR (modify tasks/resources), VIEWER (read-only)
- [ ] AC-011.3: Can remove actor from event
- [ ] AC-011.4: VIEWER cannot create/edit/delete tasks, resources, or dependencies (UI controls disabled)
- [ ] AC-011.5: Only OWNER can change event status or remove other actors
- [ ] AC-011.6: Can assign actor to a task

---

## Real-Time

### US-012: Real-Time Updates

**As a** corporate event planner
**I want to** see changes made by my team in real-time
**So that** we can collaborate effectively during event planning and execution

**Priority**: P0

**Acceptance Criteria**:
- [ ] AC-012.1: When another user changes a task status, my dashboard updates within 500ms
- [ ] AC-012.2: WebSocket connection indicator shows connected/disconnected status
- [ ] AC-012.3: On disconnect, client reconnects with exponential backoff (1s, 2s, 4s, max 30s)
- [ ] AC-012.4: On reconnect, dashboard reconciles by fetching full state via REST API
- [ ] AC-012.5: If WebSocket unavailable, falls back to SSE or polling (graceful degradation)

---

## Notifications

### US-013: Notifications

**As a** corporate event planner
**I want to** receive notifications for important event changes
**So that** I don't miss task assignments, blockers, or status changes

**Priority**: P0

**Acceptance Criteria**:
- [ ] AC-013.1: In-app notification bell in header with unread count badge
- [ ] AC-013.2: Notification list shows: type icon, title, body, timestamp, read/unread state
- [ ] AC-013.3: Clicking notification navigates to relevant entity (task, event)
- [ ] AC-013.4: Can mark single notification as read
- [ ] AC-013.5: Can mark all as read
- [ ] AC-013.6: Notifications created for: task assigned, task ready, task blocked, event status changed
- [ ] AC-013.7: Email sent for: task assigned, event status changed (P1)

---

## Audit

### US-014: Audit Trail

**As a** corporate event planner
**I want to** see a complete history of changes to my event
**So that** I can understand what happened, when, and by whom

**Priority**: P1

**Acceptance Criteria**:
- [ ] AC-014.1: Audit log page accessible from event navigation
- [ ] AC-014.2: Paginated list, newest first
- [ ] AC-014.3: Each entry shows: timestamp, user name, action, entity type, entity name, before/after values
- [ ] AC-014.4: Filterable by action type and date range
- [ ] AC-014.5: Audit records are immutable (no edit/delete UI)

---

## DAG Visual Editor

### US-015: Visual DAG Editor

**As a** corporate event planner
**I want to** visually design my event's task dependency graph
**So that** I can understand complex dependencies at a glance

**Priority**: P1

**Acceptance Criteria**:
- [ ] AC-015.1: Canvas renders tasks as nodes and dependencies as directed edges
- [ ] AC-015.2: Nodes color-coded by status (PENDING=blue, READY=green, IN_PROGRESS=yellow, COMPLETED=green, BLOCKED=red)
- [ ] AC-015.3: Can drag nodes to reposition (positions persisted)
- [ ] AC-015.4: Can draw edges between nodes to create dependencies (drag from source to target)
- [ ] AC-015.5: Edge labels show dependency type (FS or SS)
- [ ] AC-015.6: Can delete edge
- [ ] AC-015.7: Critical path edges highlighted in red when calculated
- [ ] AC-015.8: AT_RISK tasks shown with warning indicator (orange border/dashed)
- [ ] AC-015.9: Can click node to open task detail panel
- [ ] AC-015.10: Supports up to 500 nodes without performance degradation
