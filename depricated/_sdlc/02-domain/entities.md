# Domain Entities — Event Orchestrator Platform

_Core domain entities with attributes, types, and descriptions._

---

## 1. Organization

The top-level tenant container. All data is scoped to an Organization.

```
Organization {
  id:                  UUID          // PK
  name:                string        // Display name, e.g. "Acme Corp"
  slug:                string        // URL-safe unique identifier, e.g. "acme-corp"
  plan:                PlanTier      // STARTER | PROFESSIONAL | BUSINESS | ENTERPRISE
  settings:            JSON          // Organization-level configuration (timezone, date format, etc.)
  createdAt:           Instant       // ISO 8601
  updatedAt:           Instant       // ISO 8601
}
```

---

## 2. User

A person who authenticates and uses the platform. Belongs to exactly one Organization.

```
User {
  id:                  UUID          // PK
  organizationId:      UUID          // FK → Organization
  email:               string        // Unique within the platform; login identifier
  passwordHash:        string        // bcrypt/argon2 hash
  firstName:           string
  lastName:            string
  avatarUrl:           string?
  role:                OrgRole       // ORG_ADMIN | ORG_MEMBER
  refreshTokenHash:    string?       // For JWT refresh token rotation
  lastLoginAt:         Instant?
  createdAt:           Instant
  updatedAt:           Instant
}
```

---

## 3. Event

The orchestration target — the "thing being planned and executed."
This is the central aggregate root of the entire domain.

```
Event {
  id:                  UUID          // PK
  organizationId:      UUID          // FK → Organization
  name:                string        // e.g. "Q3 Leadership Offsite"
  description:         string?
  eventType:           EventType     // CORPORATE_EVENT | WEDDING | CONFERENCE | FESTIVAL | INTERNAL_OPS | OTHER
  status:              EventStatus   // DRAFT → PLANNING → CONFIRMED → IN_PROGRESS → COMPLETED | CANCELLED
  venueName:           string?
  venueAddress:        string?
  timezone:            string        // IANA timezone, e.g. "America/New_York"
  startDate:           LocalDate?    // Event start date (nullable until scheduling is done)
  endDate:             LocalDate?    // Event end date
  criticalPathDuration: Duration?    // Cached: longest path through the DAG (recalculated on graph change)
  blockPropagation:     BlockPropagation // SOFT (AT_RISK only) | HARD (cascade-block downstream tasks)
  totalTasks:           int          // Cached count of tasks (denormalized for dashboard)
  completedTasks:       int          // Cached count of completed tasks
  blockedTasks:         int          // Cached count of blocked tasks
  createdAt:            Instant
  updatedAt:            Instant
  createdBy:            UUID         // FK → User
}

**BlockPropagation enum**: `SOFT` (default — downstream flagged AT_RISK, no state change), `HARD` (all downstream tasks automatically transition to BLOCKED)
```

**EventType enum**: `CORPORATE_EVENT`, `WEDDING`, `CONFERENCE`, `FESTIVAL`, `TRAINING_BOOTCAMP`, `PRODUCT_LAUNCH`, `INTERNAL_OPS`, `OTHER`

---

## 4. Task

A node in the DAG. A unit of work that must be executed for the event.
Tasks form a directed acyclic graph (DAG) through Dependency edges.

```
Task {
  id:                  UUID          // PK
  eventId:             UUID          // FK → Event
  name:                string        // e.g. "Book venue" or "Send invitations"
  description:         string?
  status:              TaskStatus    // State machine (see state-machines.md)
  priority:            Priority      // LOW | MEDIUM | HIGH | CRITICAL (for visual ordering, not execution)
  scheduleId:           UUID?         // FK → Schedule (nullable — not all tasks need scheduling)
  actualStart:         Instant?      // When work actually started
  actualEnd:           Instant?      // When work actually completed
  notes:               string?       // Free-text notes for the assignee
  positionX:           float?        // Canvas position for visual DAG editor
  positionY:           float?        // Canvas position for visual DAG editor
  createdBy:           UUID          // FK → User
  createdAt:           Instant
  updatedAt:           Instant
}
```

**TaskStatus enum**: `PENDING`, `READY`, `IN_PROGRESS`, `COMPLETED`, `BLOCKED`, `CANCELLED`

**Priority enum**: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`

---

## 5. Schedule

Temporal constraints for a Task. Extracted as a separate entity to support recurrence,
multi-slot scheduling, and complex temporal patterns in later phases.

```
Schedule {
  id:                  UUID          // PK
  taskId:              UUID          // FK → Task (one-to-one in MVP; one-to-many in future)
  estimatedDuration:   Duration?     // e.g. PT2H (2 hours) or P3D (3 days)
  actualDuration:      Duration?     // Calculated when task completes
  scheduledStart:      Instant?      // Planned start time
  scheduledEnd:        Instant?      // Planned end time
  deadline:            Instant?      // Hard deadline — triggers escalation if approaching
  recurrenceRule:      string?       // RFC 5545 RRULE (post-MVP: "every day at 9am during event")
  createdAt:           Instant
  updatedAt:           Instant
}
```

---

## 6. Dependency

An edge in the DAG. Defines a predecessor → successor relationship between two Tasks.
The collection of all Dependencies for an Event forms the orchestration graph.

```
Dependency {
  id:                  UUID          // PK
  eventId:             UUID          // FK → Event
  predecessorId:       UUID          // FK → Task (the upstream task)
  successorId:         UUID          // FK → Task (the downstream task)
  dependencyType:      DependencyType // FINISH_TO_START | START_TO_START
  lagDuration:         Duration?     // Optional delay after dependency condition met
  createdAt:           Instant
  createdBy:           UUID          // FK → User
}
```

**DependencyType enum**: `FINISH_TO_START` (successor starts after predecessor finishes), `START_TO_START` (successor starts after predecessor starts). `FINISH_TO_FINISH` and `START_TO_FINISH` are post-MVP.

**Invariant**: predecessorId ≠ successorId (no self-loops)

---

## 7. Resource

Something needed to execute tasks — venues, rooms, equipment, vendors, materials.
**Resources are organization-level**: created once, shared across all events in the org.
This enables cross-event conflict detection (same room booked in two concurrent events).

```
Resource {
  id:                  UUID          // PK
  organizationId:      UUID          // FK → Organization
  name:                string        // e.g. "Main Conference Room", "DJ Equipment", "CaterCorp Inc."
  resourceTypeId:      UUID          // FK → ResourceType
  status:              ResourceStatus // AVAILABLE | RESERVED | IN_USE | UNAVAILABLE
  capacity:            int?          // e.g. room capacity, equipment quantity
  attributes:          JSON          // Custom key-value attributes defined by ResourceType schema
  notes:               string?
  createdAt:           Instant
  updatedAt:           Instant
}
```

**ResourceStatus enum**: `AVAILABLE`, `RESERVED`, `IN_USE`, `UNAVAILABLE`

### EventResource (Join Entity)

Links an org-level Resource to a specific Event. A resource must be added to an event before
it can be assigned to tasks within that event.

```
EventResource {
  id:                  UUID          // PK
  eventId:             UUID          // FK → Event
  resourceId:          UUID          // FK → Resource
  addedAt:             Instant
  addedBy:             UUID          // FK → User
}
```

**Invariant**: A Resource cannot be assigned to a Task (ResourceAssignment) unless it has been
added to that Task's Event via EventResource.

---

## 8. ResourceType

Defines the schema for a category of resources. Enables custom attributes per type.

```
ResourceType {
  id:                  UUID          // PK
  organizationId:      UUID          // FK → Organization
  name:                string        // e.g. "Venue", "AV Equipment", "Vendor", "Vehicle"
  attributeSchema:     JSON          // JSON Schema defining the allowed attributes for resources of this type
  icon:                string?       // Icon identifier for UI
  createdAt:           Instant
}
```

Example `attributeSchema` for "Venue":
```json
{
  "type": "object",
  "properties": {
    "capacity": { "type": "integer", "minimum": 1 },
    "hasKitchen": { "type": "boolean" },
    "floorNumber": { "type": "integer" }
  },
  "required": ["capacity"]
}
```

---

## 9. ResourceAssignment

Links a Resource to a Task. Establishes a temporal reservation.

```
ResourceAssignment {
  id:                  UUID          // PK
  taskId:              UUID          // FK → Task
  resourceId:          UUID          // FK → Resource
  startTime:           Instant      // When the resource is needed
  endTime:             Instant      // When the resource is released
  quantity:            int?          // How many units (for multi-unit resources)
  createdAt:           Instant
}
```

**Invariant**: No two ResourceAssignments for the same Resource can have overlapping time ranges
— checked ACROSS ALL EVENTS within the organization (cross-event conflict detection).

---

## 10. Actor

A User assigned to an Event with a specific role. Not all Users in an Organization are
Actors for every Event — Actors are explicitly added to Events.

```
Actor {
  id:                  UUID          // PK
  eventId:             UUID          // FK → Event
  userId:              UUID          // FK → User
  role:                EventRole     // OWNER | EDITOR | VIEWER
  availabilityStatus:  Availability  // AVAILABLE | BUSY | UNAVAILABLE
  joinedAt:            Instant       // When they were added to the event
}
```

**EventRole enum**: `OWNER` (full control), `EDITOR` (can modify tasks/resources), `VIEWER` (read-only)

---

## 11. TaskAssignment

Links an Actor to a Task — the "who does what."

```
TaskAssignment {
  id:                  UUID          // PK
  taskId:              UUID          // FK → Task
  actorId:             UUID          // FK → Actor
  assignedAt:          Instant
  assignedBy:          UUID          // FK → User (who made the assignment)
}
```

**Invariant**: An Actor cannot be assigned to two Tasks with overlapping scheduled times (soft warning, not hard block in MVP).

---

## 12. AuditRecord

Immutable, append-only log of every state change in the system.
This is NOT an event-sourcing event — it's a human-readable audit trail.
(Event-sourcing style DomainEvents come post-MVP.)

```
AuditRecord {
  id:                  UUID          // PK
  organizationId:      UUID          // FK → Organization (denormalized for tenant-scoped queries)
  eventId:             UUID          // FK → Event
  actorId:             UUID          // FK → User (who performed the action)
  action:              AuditAction   // e.g. TASK_CREATED, TASK_STATUS_CHANGED, RESOURCE_ASSIGNED
  entityType:          string        // e.g. "Task", "Event", "Resource"
  entityId:            UUID          // ID of the changed entity
  changes:             JSON          // { before: {...}, after: {...} } — the diff
  metadata:            JSON?         // Optional context (e.g. reason for status change)
  occurredAt:          Instant       // When the action happened (not when it was recorded)
}
```

**AuditAction enum**: `EVENT_CREATED`, `EVENT_STATUS_CHANGED`, `TASK_CREATED`, `TASK_UPDATED`, `TASK_STATUS_CHANGED`, `TASK_DELETED`, `DEPENDENCY_CREATED`, `DEPENDENCY_REMOVED`, `RESOURCE_CREATED`, `RESOURCE_ASSIGNED`, `RESOURCE_UNASSIGNED`, `ACTOR_ADDED`, `ACTOR_REMOVED`, `TASK_ASSIGNED`, `TASK_UNASSIGNED`

**Invariant**: AuditRecord is append-only. No updates. No deletes. Ever.

---

## 13. Notification

A communication triggered by a state change. Delivered via in-app bell, email, or (future) SMS/Slack.

```
Notification {
  id:                  UUID          // PK
  organizationId:      UUID          // FK → Organization
  userId:              UUID          // FK → User (recipient)
  eventId:             UUID          // FK → Event
  type:                NotificationType
  title:               string        // e.g. "Task ready to start"
  body:                string        // e.g. "Task 'Book venue' is now ready to start (all dependencies completed)"
  isRead:              boolean
  channel:             NotificationChannel // IN_APP | EMAIL
  entityType:          string?       // e.g. "Task" — what this notification is about
  entityId:            UUID?         // ID of the related entity (for deep linking)
  createdAt:           Instant
  readAt:              Instant?
}
```

**NotificationType enum**: `TASK_ASSIGNED`, `TASK_READY`, `TASK_BLOCKED`, `TASK_OVERDUE`, `DEADLINE_APPROACHING`, `EVENT_STATUS_CHANGED`, `ACTOR_ADDED`

---

## 14. NotificationPreference

Per-user, per-notification-type preferences for delivery channels.

```
NotificationPreference {
  id:                  UUID          // PK
  userId:              UUID          // FK → User
  notificationType:    NotificationType
  inAppEnabled:        boolean       // Default true
  emailEnabled:        boolean       // Default true
}
```

---

## Summary Entity Map

```
Organization ──< User ──< Actor >── Event ──< EventResource >── Resource
                                    │                              │
                    ┌───────────────┼───────────────┐              │
                    │               │               │              │
                   Task ──< Dependency          ResourceType ──────┘
                    │       (edge)
                    │               │
                    ├── Schedule
                    │
                    ├──< TaskAssignment >── Actor
                    │
                    ├──< ResourceAssignment >── Resource
                    │
                    ├──< AuditRecord
                    │
                    └──< Notification
```

**Notation**: `─<` = one-to-many, `>──` = many-to-one, `──` = many-to-many through join entity
