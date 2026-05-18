# Event Schemas & Protocol Definitions

> Current implementation note (2026-05-18): these WebSocket/STOMP and RabbitMQ schemas are target
> contracts. The active runtime currently uses REST + PostgreSQL and does not expose a server
> WebSocket endpoint or RabbitMQ queues.

## 1. WebSocket Message Protocol (STOMP)

### Connection

```
CONNECT
accept-version:1.2
Authorization:Bearer <jwt_token>
heart-beat:10000,10000

^@
```

### Subscription

```
SUBSCRIBE
id:sub-0
destination:/topic/events/{eventId}/tasks/{taskId}

^@
```

### Message Envelopes

All WebSocket messages follow a standard JSON envelope:

```typescript
interface WebSocketMessage<T = unknown> {
  type: string;         // Message type discriminator
  timestamp: string;    // ISO 8601
  eventId: string;       // UUID of the affected event
  payload: T;
}
```

### Message Types

#### TaskStateChanged

Fired when a task transitions between states.

```typescript
interface TaskStateChangedPayload {
  taskId: string;           // UUID
  taskName: string;
  oldStatus: TaskStatus;
  newStatus: TaskStatus;
  atRisk: boolean;          // Whether the task is now AT_RISK
  updatedBy: string;        // User ID
  updatedByName: string;    // Display name
}
```

#### EventStatusChanged

Fired when an event changes lifecycle state.

```typescript
interface EventStatusChangedPayload {
  oldStatus: EventStatus;
  newStatus: EventStatus;
  updatedBy: string;
}
```

#### DashboardUpdate

Fired when any denormalized counter changes.

```typescript
interface DashboardUpdatePayload {
  totalTasks: number;
  completedTasks: number;
  blockedTasks: number;
  atRiskTasks: number;
  criticalPathDuration: string | null;  // ISO 8601 duration
}
```

#### GraphChanged

Fired when the DAG structure changes (edge added/removed, node added/removed).

```typescript
interface GraphChangedPayload {
  addedNodes: Array<{ id: string; label: string }>;
  removedNodes: string[];                 // Task IDs
  addedEdges: Array<{ id: string; source: string; target: string; type: DependencyType }>;
  removedEdges: string[];                  // Edge IDs
}
```

#### NewNotification

Fired when a notification is created for the subscribed user.

```typescript
interface NewNotificationPayload {
  id: string;               // Notification ID
  type: NotificationType;
  title: string;
  body: string;
  entityType: string | null;
  entityId: string | null;   // For deep linking
}
```

#### Error

Fired when a server-side error affects the user's session.

```typescript
interface ErrorPayload {
  code: string;
  message: string;
  path: string | null;
}
```

### Topic Subscription Map

```
/topic/events/{eventId}/tasks/{taskId}   → TaskStateChanged
/topic/events/{eventId}/state            → EventStatusChanged
/topic/events/{eventId}/dashboard        → DashboardUpdate
/topic/events/{eventId}/graph            → GraphChanged
/topic/notifications/{userId}            → NewNotification
/user/queue/errors                       → Error (per-user)
```

---

## 2. Spring Application Events (Internal Module Communication)

These are in-process Spring Application Events. When a module is extracted to a
separate service, these become RabbitMQ messages.

```java
// ============================================================================
// Task Orchestration Events
// ============================================================================

public record TaskCompletedEvent(
    String taskId,
    String eventId,
    String completedBy,
    Instant completedAt
) implements DomainEvent {}

public record TaskBlockedEvent(
    String taskId,
    String eventId,
    String blockedBy,
    String reason,
    Instant blockedAt
) implements DomainEvent {}

public record TaskUnblockedEvent(
    String taskId,
    String eventId,
    String unblockedBy,
    Instant unblockedAt
) implements DomainEvent {}

public record TaskReadyEvent(
    String taskId,
    String eventId,
    Instant readyAt
) implements DomainEvent {}

public record TaskDeadlineApproachingEvent(
    String taskId,
    String eventId,
    Instant deadline,
    long minutesRemaining
) implements DomainEvent {}

public record DependencyAddedEvent(
    String dependencyId,
    String eventId,
    String predecessorId,
    String successorId,
    DependencyType type
) implements DomainEvent {}

public record DependencyRemovedEvent(
    String dependencyId,
    String eventId,
    String predecessorId,
    String successorId
) implements DomainEvent {}

// ============================================================================
// Event Management Events
// ============================================================================

public record EventStatusChangedEvent(
    String eventId,
    EventStatus oldStatus,
    EventStatus newStatus,
    String changedBy
) implements DomainEvent {}

public record EventCancelledEvent(
    String eventId,
    String cancelledBy,
    String reason
) implements DomainEvent {}

// ============================================================================
// Resource Management Events
// ============================================================================

public record ResourceAssignedEvent(
    String resourceId,
    String resourceName,
    String taskId,
    String taskName,
    String eventId,
    Instant startTime,
    Instant endTime
) implements DomainEvent {}

public record ResourceUnassignedEvent(
    String resourceId,
    String taskId
) implements DomainEvent {}

public record ResourceConflictDetectedEvent(
    String resourceId,
    String resourceName,
    String conflictingEventName,
    String conflictingTaskName,
    Instant startTime,
    Instant endTime
) implements DomainEvent {}

// ============================================================================
// Actor Coordination Events
// ============================================================================

public record ActorAddedEvent(
    String actorId,
    String eventId,
    String userId,
    EventRole role
) implements DomainEvent {}

public record ActorRemovedEvent(
    String actorId,
    String eventId,
    String userId
) implements DomainEvent {}

public record TaskAssignedEvent(
    String taskId,
    String taskName,
    String actorId,
    String userId,
    String assignedBy
) implements DomainEvent {}

public record TaskUnassignedEvent(
    String taskId,
    String actorId
) implements DomainEvent {}
```

### Event Subscription (Consumer Example)

```java
@Component
public class NotificationEventConsumer {

    private final NotificationService notificationService;

    @EventListener
    @Async  // Non-blocking — notification delivery doesn't block the transaction
    public void onTaskCompleted(TaskCompletedEvent event) {
        List<Task> successors = taskRepo.findSuccessors(event.taskId());
        for (Task successor : successors) {
            if (allPredecessorsComplete(successor)) {
                notificationService.create(
                    successor.getAssignee(),
                    NotificationType.TASK_READY,
                    "Task ready to start",
                    "Task '%s' is now ready (all dependencies completed)".formatted(successor.getName()),
                    "Task",
                    successor.getId()
                );
            }
        }
    }

    @EventListener
    @Async
    public void onTaskBlocked(TaskBlockedEvent event) {
        notificationService.createForEvent(
            event.eventId(),
            NotificationType.TASK_BLOCKED,
            "Task blocked",
            "Task blocked: %s".formatted(event.reason()),
            "Task",
            event.taskId()
        );
        // Notify downstream assignees about AT_RISK
    }
}
```

---

## 3. RabbitMQ Message Contracts (Async Work Dispatch)

When internal events need async processing that outlives the HTTP request,
they're published to RabbitMQ. These are the same event types, serialized as JSON.

### Exchange & Queue Topology

```java
// Exchange
public static final String DOMAIN_EVENTS_EXCHANGE = "eventorch.domain.events";

// Queues
public static final String EMAIL_QUEUE = "eventorch.email";
public static final String NOTIFICATION_QUEUE = "eventorch.notifications";
public static final String CRITICAL_PATH_QUEUE = "eventorch.critical-path";

// Routing Keys
public static final String RK_TASK_COMPLETED = "task.completed";
public static final String RK_TASK_BLOCKED = "task.blocked";
public static final String RK_EVENT_STATUS = "event.status.changed";
public static final String RK_RESOURCE_CONFLICT = "resource.conflict.detected";
```

### RabbitMQ Message Envelope

```json
{
  "messageId": "msg_01HXYZ...",
  "correlationId": "corr_01ABCD...",
  "timestamp": "2026-05-08T12:00:00Z",
  "type": "TaskCompleted",
  "payload": {
    "taskId": "tsk_01EFGH...",
    "eventId": "evt_01IJKL...",
    "completedBy": "usr_01MNOP...",
    "completedAt": "2026-05-08T11:55:00Z"
  }
}
```

### Idempotency

All queue consumers are idempotent:
- **Email consumer**: Checks if email already sent for this notification ID before sending
- **Notification consumer**: Uses unique constraint on `(user_id, entity_type, entity_id, type)` to prevent duplicate notification creation
- **Critical path consumer**: Recalculation is inherently idempotent (always computes fresh result)

### Retry & Dead Letter

```
Failed message → Retry 3× with exponential backoff (1min, 5min, 15min)
               → Dead Letter Queue (DLQ)
               → Admin alert + manual inspection
```

---

## 4. SSE Fallback Protocol

When WebSocket is unavailable, the client falls back to Server-Sent Events.

```
GET /api/v1/events/{eventId}/stream
Authorization: Bearer <jwt_token>
Accept: text/event-stream
```

### SSE Event Types

```
event: taskStateChanged
data: {"type":"TaskStateChanged","timestamp":"...","eventId":"...","payload":{...}}

event: eventStatusChanged
data: {"type":"EventStatusChanged","timestamp":"...","eventId":"...","payload":{...}}

event: dashboardUpdate
data: {"type":"DashboardUpdate","timestamp":"...","eventId":"...","payload":{...}}

event: heartbeat
data: {"timestamp":"2026-05-08T12:00:00Z"}
```

### Client Implementation Priority

```typescript
// Priority order: WebSocket → SSE → Polling
const transportOrder = [
  { type: 'websocket', url: '/ws', interval: 0 },
  { type: 'sse', url: '/api/v1/events/{id}/stream', interval: 0 },
  { type: 'polling', url: '/api/v1/events/{id}/state', interval: 5000 },
];
```
