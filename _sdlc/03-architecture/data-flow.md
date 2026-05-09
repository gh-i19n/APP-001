# Data Flow & Event Flow

## Data Flow Diagram — Read Path

```mermaid
sequenceDiagram
    actor User
    participant Browser as Next.js (Browser)
    participant NextServer as Next.js (Server)
    participant API as Spring Boot API
    participant DB as PostgreSQL
    participant Redis as Redis Cache

    User->>Browser: Navigate to event dashboard
    Browser->>NextServer: GET /events/:id (SSR)
    NextServer->>API: GET /api/v1/events/:id
    API->>Redis: Check cache (event:{id})
    alt cache hit
        Redis-->>API: Cached event DTO
    else cache miss
        API->>DB: SELECT event + denormalized counters
        DB-->>API: Event row
        API->>Redis: SET event:{id} (TTL: 5min)
    end
    API-->>NextServer: Event DTO (JSON)
    NextServer-->>Browser: Server-rendered HTML
    Browser->>API: GET /api/v1/events/:id/tasks (client-side)
    API->>DB: SELECT tasks WHERE event_id = ? ORDER BY status
    DB-->>API: Task list
    API-->>Browser: Task list (JSON)
    Browser->>Browser: Render DAG editor + dashboard
```

## Data Flow Diagram — Write Path (Task Status Change)

```mermaid
sequenceDiagram
    actor User
    participant Browser as Next.js (Browser)
    participant API as Spring Boot API
    participant DB as PostgreSQL
    participant WS as WebSocket Broker
    participant MQ as RabbitMQ
    participant Worker as Background Worker
    participant Email as SendGrid

    User->>Browser: Click "Mark Complete" on task
    Browser->>API: PATCH /api/v1/events/:eid/tasks/:tid/status
    Note over Browser: Optimistic update: set task status=COMPLETED in React Query cache

    API->>API: Validate state transition (IN_PROGRESS → COMPLETED)
    API->>API: Guard: assignee must confirm
    Note over API: @Transactional boundary starts

    API->>DB: UPDATE tasks SET status='COMPLETED', actual_end=NOW()
    API->>DB: UPDATE schedules SET actual_duration = actual_end - actual_start
    API->>DB: UPDATE events SET completed_tasks = completed_tasks + 1
    API->>DB: INSERT INTO audit_records (action=TASK_STATUS_CHANGED, ...)
    API->>DB: SELECT successors FROM dependencies WHERE predecessor_id = :taskId
    loop For each successor
        API->>DB: Check if ALL predecessors complete
        alt All predecessors completed
            API->>DB: UPDATE tasks SET status='READY'
            API->>DB: INSERT INTO audit_records (action=TASK_STATUS_CHANGED)
        end
    end
    Note over API: @Transactional boundary ends — COMMIT

    API->>MQ: Publish TaskCompleted(taskId, eventId)
    API->>WS: Publish to /topic/events/{eventId}/tasks/{taskId}
    Note over WS: All connected clients receive update
    Browser->>Browser: WebSocket message confirms status change
    Note over Browser: If optimistic update was premature, reconcile

    MQ->>Worker: Consume TaskCompleted
    Worker->>Worker: Create Notification record
    Worker->>DB: INSERT INTO notifications (type=TASK_READY, ...)
    Worker->>Email: Send email to successor assignees
    Worker->>WS: Publish to /topic/notifications/{userId}
```

## Event Flow — Internal Module Communication

```mermaid
flowchart LR
    subgraph "Spring Application Events (In-Process)"
        direction TB
        TM[Task Module]
        AM[Actor Module]
        RM[Resource Module]
        EM[Event Module]
        NM[Notification Module]
        AU[Audit Module]
    end

    TM -- "TaskCompleted" --> NM
    TM -- "TaskBlocked" --> NM
    TM -- "DeadlineApproaching" --> NM
    TM -- "TaskStateChanged" --> AU
    TM -- "TaskStateChanged" --> WS{WebSocket Broker}

    EM -- "EventStatusChanged" --> NM
    EM -- "EventStatusChanged" --> AU
    EM -- "EventStatusChanged" --> WS

    RM -- "ResourceAssigned" --> AU
    RM -- "ResourceConflictDetected" --> NM
    RM -- "ResourceAssigned" --> WS

    AM -- "ActorAdded" --> NM
    AM -- "TaskAssigned" --> NM
    AM -- "TaskAssigned" --> WS

    NM -- "NotificationCreated" --> WS
```

## WebSocket Messaging Protocol

### Connection

```
Client connects: wss://api.eventorch.com/ws
Authentication: STOMP CONNECT frame with JWT token in header
```

### Topics

| Topic | Direction | Payload | Frequency |
|---|---|---|---|
| `/topic/events/{eventId}/state` | Server → Client | `EventStateChanged { eventId, status, updatedAt }` | On event status change |
| `/topic/events/{eventId}/tasks/{taskId}` | Server → Client | `TaskStateChanged { taskId, oldStatus, newStatus, updatedBy, timestamp }` | On task state change |
| `/topic/events/{eventId}/dashboard` | Server → Client | `DashboardUpdate { totalTasks, completedTasks, blockedTasks, criticalPathDuration }` | On any task count change |
| `/topic/events/{eventId}/graph` | Server → Client | `GraphChanged { addedEdges, removedEdges, addedNodes, removedNodes }` | On DAG mutation |
| `/topic/notifications/{userId}` | Server → Client | `NewNotification { id, type, title, body }` | On notification created |
| `/user/queue/errors` | Server → Client | `Error { code, message }` | On server-side error affecting user |

### Message Format

All WebSocket messages use a standard envelope:

```json
{
  "type": "TaskStateChanged",
  "timestamp": "2026-05-08T12:00:00Z",
  "eventId": "evt_01HXYZ...",
  "payload": {
    "taskId": "tsk_01ABCD...",
    "oldStatus": "IN_PROGRESS",
    "newStatus": "COMPLETED",
    "updatedBy": "usr_01EFGH...",
    "updatedByName": "Marcus Johnson"
  }
}
```

### Reconnection Strategy

Frontend WebSocket reconnection policy:
1. Exponential backoff: 1s, 2s, 4s, 8s, 16s, max 30s
2. On reconnect: re-subscribe to active event topics
3. On disconnect > 30s: fetch full state via REST API (reconciliation)
4. Heartbeat: STOMP heart-beat (10s client, 10s server)
