# Service Contracts — Internal Module Interfaces

_Key interfaces defining the contract between modules in the modular monolith._
_These interfaces are the extension points for future microservice extraction._

> Current implementation note (2026-05-18): this document still describes several target-state
> task-DAG contracts. The current implemented planning flow is centered on the event module's
> Plan Engine, planning services, dependencies, budget, risks, provider catalog, and invitations.
> Current Java package root is `org.i19n.eventorch`, not `com.eventorch`.

---

## 1. WorkflowEngine (Task Orchestration Core)

The central interface for DAG execution. This is the most critical contract in the system.

```java
package com.eventorch.modules.task.application;

/**
 * Core DAG execution engine.
 * Implementation: DAGWorkflowEngine (MVP), TemporalWorkflowEngine (post-MVP).
 */
public interface WorkflowEngine {

    /**
     * Called when a task transitions to COMPLETED.
     * Evaluates all successors: if all predecessor conditions are met,
     * transitions them PENDING → READY.
     *
     * @param taskId the completed task
     * @return list of task IDs that became READY
     */
    List<TaskId> onTaskCompleted(TaskId taskId);

    /**
     * Called when a task transitions to BLOCKED.
     * Behavior depends on Event.blockPropagation setting.
     *
     * @param taskId the blocked task
     * @param reason human-readable reason for the block
     * @return list of task IDs affected (AT_RISK or BLOCKED depending on mode)
     */
    List<TaskId> onTaskBlocked(TaskId taskId, String reason);

    /**
     * Called when a blocked task is resolved.
     * Reverses the effects of onTaskBlocked.
     *
     * @param taskId the unblocked task
     * @return list of task IDs restored
     */
    List<TaskId> onTaskUnblocked(TaskId taskId);

    /**
     * Returns all tasks that are currently ready to start
     * (all predecessor conditions met).
     */
    List<TaskId> getReadyTasks(EventId eventId);

    /**
     * Returns all tasks downstream of the given task
     * (transitive closure via the dependency graph).
     */
    List<TaskId> getDownstreamTasks(TaskId taskId);

    /**
     * Calculates the critical path for the entire event graph.
     *
     * @return ordered list of task IDs on the critical path, from root to leaf
     */
    CriticalPath calculateCriticalPath(EventId eventId);

    /**
     * Validates that adding an edge from predecessor to successor
     * does not create a cycle.
     *
     * @throws CycleDetectedException if a cycle would be created
     * @throws SelfLoopException if predecessor == successor
     */
    void validateNoCycle(TaskId predecessorId, TaskId successorId);

    /**
     * Evaluates whether a task can transition to READY
     * given the current state of all its predecessors.
     */
    boolean canTransitionToReady(TaskId taskId);
}
```

### CriticalPath Value Object

```java
public record CriticalPath(
    List<TaskId> taskIds,       // Ordered from root to leaf
    Duration totalDuration,      // Sum of estimated durations on critical path
    Instant earliestStart,       // Earliest possible start (now or first scheduled start)
    Instant latestFinish         // Latest possible finish
) {}
```

---

## 2. ConflictDetector (Resource Management)

```java
package com.eventorch.modules.resource.application;

/**
 * Detects temporal conflicts for resource assignments.
 * Checks across all events in the organization (cross-event detection).
 */
public interface ConflictDetector {

    /**
     * Checks if assigning a resource to a task in the given time range
     * would create a conflict with any existing assignment.
     *
     * @return list of conflicting assignments (empty if no conflict)
     */
    List<ResourceConflict> checkConflicts(
        ResourceId resourceId,
        TaskId taskId,
        Instant startTime,
        Instant endTime
    );

    /**
     * Returns all active conflicts for a given event.
     */
    List<ResourceConflict> getEventConflicts(EventId eventId);

    /**
     * Returns all conflicts for a given resource across all events.
     */
    List<ResourceConflict> getResourceConflicts(ResourceId resourceId);
}

public record ResourceConflict(
    ResourceId resourceId,
    String resourceName,
    String conflictingEventName,
    String conflictingTaskName,
    Instant startTime,
    Instant endTime
) {}
```

---

## 3. AuditService (Cross-Cutting)

```java
package com.eventorch.modules.audit.application;

/**
 * Immutable audit log service.
 * Every state change in the system flows through this interface.
 */
public interface AuditService {

    /**
     * Records a domain state change.
     *
     * @param action     what happened (e.g., TASK_STATUS_CHANGED)
     * @param entityType type of the changed entity (e.g., "Task")
     * @param entityId   ID of the changed entity
     * @param changes    before/after diff as a Map
     * @param metadata   optional context (e.g., reason for block)
     */
    void record(
        AuditAction action,
        String entityType,
        UUID entityId,
        Map<String, Object> changes,
        Map<String, Object> metadata
    );

    /**
     * Returns the audit trail for an event, paginated.
     */
    Page<AuditRecord> getEventAudit(EventId eventId, Pageable pageable);

    /**
     * Returns the audit trail for an event, filtered by action.
     */
    Page<AuditRecord> getEventAuditFiltered(
        EventId eventId,
        AuditAction action,
        Pageable pageable
    );
}
```

---

## 4. NotificationService (Cross-Cutting)

```java
package com.eventorch.modules.notification.application;

/**
 * Creates and delivers notifications to users.
 * Implementation is async where possible (email delivery).
 */
public interface NotificationService {

    /**
     * Creates an in-app notification for a specific user.
     */
    void notifyUser(
        UserId userId,
        EventId eventId,
        NotificationType type,
        String title,
        String body,
        String entityType,
        UUID entityId
    );

    /**
     * Creates notifications for all actors in an event.
     */
    void notifyEventActors(
        EventId eventId,
        NotificationType type,
        String title,
        String body,
        String entityType,
        UUID entityId
    );

    /**
     * Sends an email notification (async via RabbitMQ).
     */
    void sendEmail(
        UserId userId,
        String subject,
        String body
    );

    /**
     * Returns unread notification count for a user.
     */
    int getUnreadCount(UserId userId);
}
```

---

## 5. EventLifecycleService (Event Management)

```java
package com.eventorch.modules.event.application;

/**
 * Manages event status transitions with guard conditions.
 */
public interface EventLifecycleService {

    /**
     * Transitions an event to a new status.
     *
     * @throws InvalidTransitionException if the transition is not allowed
     * @throws IllegalStateException if guard conditions are not met
     */
    void transition(EventId eventId, EventStatus newStatus, String reason);

    /**
     * Cancels an event and all its active tasks.
     */
    void cancel(EventId eventId, String reason);

    /**
     * Returns the list of valid next states from the current state.
     */
    List<EventStatus> getValidTransitions(EventStatus currentStatus);
}
```

---

## 6. AuthService (Authentication & Authorization)

```java
package com.eventorch.modules.auth.application;

public interface AuthService {

    AuthResponse register(RegisterRequest request);

    AuthResponse login(String email, String password);

    AuthResponse refresh(String refreshToken);

    void logout(String refreshToken);

    /**
     * Returns the current user context from the security context holder.
     */
    AuthenticatedUser getCurrentUser();
}

public record AuthenticatedUser(
    UUID userId,
    UUID organizationId,
    String email,
    OrgRole role
) {}
```

---

## 7. Frontend Service Layer (TypeScript Contracts)

### HTTP Adapter

```typescript
// lib/http/http-adapter.ts

interface HttpAdapter {
  get<T>(url: string, params?: Record<string, string>): Promise<ApiResponse<T>>;
  post<T>(url: string, body: unknown): Promise<ApiResponse<T>>;
  put<T>(url: string, body: unknown): Promise<ApiResponse<T>>;
  patch<T>(url: string, body: unknown): Promise<ApiResponse<T>>;
  delete(url: string): Promise<void>;
}
```

### API Service Contracts

```typescript
// modules/event/services/eventApi.ts

const eventApi = {
  list: (params: { page?: number; size?: number; status?: EventStatus; search?: string }) =>
    http.get<PaginatedResponse<EventResponse>>('/events', params),

  getById: (eventId: string) =>
    http.get<EventResponse>(`/events/${eventId}`),

  create: (data: CreateEventRequest) =>
    http.post<EventResponse>('/events', data),

  update: (eventId: string, data: UpdateEventRequest) =>
    http.put<EventResponse>(`/events/${eventId}`, data),

  changeStatus: (eventId: string, status: EventStatus, reason?: string) =>
    http.patch<EventResponse>(`/events/${eventId}/status`, { status, reason }),
};

// modules/event/services/taskApi.ts

const taskApi = {
  list: (eventId: string, params?: { status?: TaskStatus; assigneeId?: string }) =>
    http.get<TaskResponse[]>(`/events/${eventId}/tasks`, params),

  getById: (eventId: string, taskId: string) =>
    http.get<TaskResponse>(`/events/${eventId}/tasks/${taskId}`),

  create: (eventId: string, data: CreateTaskRequest) =>
    http.post<TaskResponse>(`/events/${eventId}/tasks`, data),

  changeStatus: (eventId: string, taskId: string, status: TaskStatus, reason?: string) =>
    http.patch<TaskResponse>(`/events/${eventId}/tasks/${taskId}/status`, { status, reason }),
};

// modules/event/services/dependencyApi.ts

const dependencyApi = {
  getGraph: (eventId: string) =>
    http.get<GraphResponse>(`/events/${eventId}/graph`),

  addDependency: (eventId: string, data: AddDependencyRequest) =>
    http.post<DependencyResponse>(`/events/${eventId}/dependencies`, data),

  removeDependency: (eventId: string, depId: string) =>
    http.delete(`/events/${eventId}/dependencies/${depId}`),

  getCriticalPath: (eventId: string) =>
    http.get<CriticalPathResponse>(`/events/${eventId}/graph/critical-path`),
};
```

### WebSocket Client

```typescript
// lib/websocket/stomp-client.ts

interface StompClient {
  connect(token: string): Promise<void>;
  disconnect(): void;
  subscribe<T>(destination: string, callback: (msg: WebSocketMessage<T>) => void): Subscription;
  unsubscribe(subscription: Subscription): void;
  isConnected(): boolean;
}

// Usage in component:
function useEventTaskWebSocket(eventId: string, taskId: string) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const sub = stompClient.subscribe<TaskStateChangedPayload>(
      `/topic/events/${eventId}/tasks/${taskId}`,
      (msg) => {
        // Update React Query cache optimistically
        queryClient.setQueryData(['task', taskId], (old) => ({
          ...old,
          status: msg.payload.newStatus,
          atRisk: msg.payload.atRisk,
        }));
        // Invalidate related queries
        queryClient.invalidateQueries({ queryKey: ['event', eventId, 'dashboard'] });
      }
    );
    return () => sub.unsubscribe();
  }, [eventId, taskId]);
}
```
