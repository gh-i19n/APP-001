# Service Boundaries & Module Design

_Internal module structure for the Spring Boot modular monolith._

---

## Package Structure

```
com.eventorch/
├── EventOrchestratorApplication.java       # Spring Boot entry point
├── shared/                                  # Cross-cutting shared code
│   ├── config/
│   │   ├── TenantContext.java               # Request-scoped tenant holder
│   │   ├── JwtConfig.java                   # JWT signing configuration
│   │   ├── WebSocketConfig.java             # STOMP/WebSocket configuration
│   │   ├── RabbitMQConfig.java              # RabbitMQ queue/exchange definitions
│   │   ├── RedisConfig.java                 # Redis connection + Pub/Sub
│   │   └── OpenApiConfig.java               # SpringDoc OpenAPI configuration
│   ├── domain/
│   │   ├── BaseEntity.java                  # Common fields: id, createdAt, updatedAt
│   │   ├── TenantAwareEntity.java           # Adds organizationId
│   │   └── DomainEvent.java                 # Marker interface for application events
│   ├── error/
│   │   ├── ErrorResponse.java               # RFC 7807 problem detail
│   │   ├── GlobalExceptionHandler.java      # @ControllerAdvice
│   │   ├── InvariantViolationException.java # Business rule violation
│   │   └── TenantNotResolvedException.java  # Missing tenant context
│   └── util/
│       ├── DAGUtils.java                    # Topological sort, cycle detection
│       └── TimeUtils.java                   # Duration calculations, overlap checks
│
├── modules/
│   ├── organization/                        # Organization Context
│   │   ├── domain/
│   │   │   ├── Organization.java
│   │   │   ├── User.java
│   │   │   └── OrgRole.java
│   │   ├── application/
│   │   │   ├── OrganizationService.java
│   │   │   └── UserService.java
│   │   ├── infrastructure/
│   │   │   ├── OrganizationRepository.java
│   │   │   └── UserRepository.java
│   │   └── interfaces/
│   │       ├── OrganizationController.java
│   │       └── dto/
│   │           ├── CreateOrganizationRequest.java
│   │           └── OrganizationResponse.java
│   │
│   ├── event/                               # Event Management Context
│   │   ├── domain/
│   │   │   ├── Event.java
│   │   │   ├── EventStatus.java
│   │   │   ├── EventType.java
│   │   │   └── EventStatusChangedEvent.java  # Spring Application Event
│   │   ├── application/
│   │   │   ├── EventService.java
│   │   │   └── EventLifecycleService.java     # Status transition logic
│   │   ├── infrastructure/
│   │   │   └── EventRepository.java
│   │   └── interfaces/
│   │       ├── EventController.java
│   │       └── dto/
│   │           ├── CreateEventRequest.java
│   │           ├── EventResponse.java
│   │           └── EventStatusChangeRequest.java
│   │
│   ├── task/                                # Task Orchestration Context
│   │   ├── domain/
│   │   │   ├── Task.java
│   │   │   ├── TaskStatus.java
│   │   │   ├── Schedule.java
│   │   │   ├── Dependency.java
│   │   │   ├── DependencyType.java
│   │   │   ├── TaskCompletedEvent.java
│   │   │   ├── TaskBlockedEvent.java
│   │   │   └── DependencyAddedEvent.java
│   │   ├── application/
│   │   │   ├── TaskService.java
│   │   │   ├── WorkflowEngine.java           # Interface
│   │   │   ├── DAGWorkflowEngine.java        # Implementation
│   │   │   ├── CriticalPathCalculator.java
│   │   │   └── CycleDetector.java
│   │   ├── infrastructure/
│   │   │   ├── TaskRepository.java
│   │   │   ├── DependencyRepository.java
│   │   │   └── ScheduleRepository.java
│   │   └── interfaces/
│   │       ├── TaskController.java
│   │       ├── DependencyController.java
│   │       └── dto/
│   │           ├── CreateTaskRequest.java
│   │           ├── TaskResponse.java
│   │           ├── AddDependencyRequest.java
│   │           └── GraphResponse.java
│   │
│   ├── resource/                            # Resource Management Context
│   │   ├── domain/
│   │   │   ├── Resource.java
│   │   │   ├── ResourceType.java
│   │   │   ├── ResourceStatus.java
│   │   │   ├── ResourceAssignment.java
│   │   │   ├── EventResource.java
│   │   │   └── ResourceConflictEvent.java
│   │   ├── application/
│   │   │   ├── ResourceService.java
│   │   │   └── ConflictDetector.java
│   │   ├── infrastructure/
│   │   │   ├── ResourceRepository.java
│   │   │   ├── ResourceTypeRepository.java
│   │   │   └── ResourceAssignmentRepository.java
│   │   └── interfaces/
│   │       ├── ResourceController.java
│   │       └── dto/
│   │           ├── CreateResourceRequest.java
│   │           ├── AssignResourceRequest.java
│   │           └── ResourceResponse.java
│   │
│   ├── actor/                               # Actor Coordination Context
│   │   ├── domain/
│   │   │   ├── Actor.java
│   │   │   ├── EventRole.java
│   │   │   ├── TaskAssignment.java
│   │   │   └── TaskAssignedEvent.java
│   │   ├── application/
│   │   │   └── ActorService.java
│   │   ├── infrastructure/
│   │   │   ├── ActorRepository.java
│   │   │   └── TaskAssignmentRepository.java
│   │   └── interfaces/
│   │       ├── ActorController.java
│   │       └── dto/
│   │           ├── AddActorRequest.java
│   │           └── ActorResponse.java
│   │
│   ├── notification/                        # Notification Context
│   │   ├── domain/
│   │   │   ├── Notification.java
│   │   │   ├── NotificationType.java
│   │   │   └── NotificationPreference.java
│   │   ├── application/
│   │   │   ├── NotificationService.java
│   │   │   └── EmailService.java
│   │   ├── infrastructure/
│   │   │   ├── NotificationRepository.java
│   │   │   └── SendGridClient.java
│   │   └── interfaces/
│   │       └── NotificationController.java
│   │
│   ├── audit/                               # Audit Context
│   │   ├── domain/
│   │   │   ├── AuditRecord.java
│   │   │   └── AuditAction.java
│   │   ├── application/
│   │   │   └── AuditService.java
│   │   ├── infrastructure/
│   │   │   └── AuditRepository.java
│   │   └── interfaces/
│   │       └── AuditController.java
│   │
│   └── auth/                                # Authentication & Authorization
│       ├── domain/
│       │   └── RefreshToken.java
│       ├── application/
│       │   ├── AuthService.java
│       │   └── JwtService.java
│       ├── infrastructure/
│       │   ├── SecurityConfig.java
│       │   ├── JwtAuthenticationFilter.java
│       │   ├── TenantFilter.java
│       │   └── RefreshTokenRepository.java
│       └── interfaces/
│           ├── AuthController.java
│           └── dto/
│               ├── RegisterRequest.java
│               ├── LoginRequest.java
│               └── AuthResponse.java
```

## Module Dependency Rules (Enforced by Spring Modulith)

```java
// Modulithic test: verifies no illegal dependencies between modules
@Modulithic
class ModularityTest {
    @Test
    void verifyModuleStructure() {
        // Verifies:
        // - task module does not directly depend on notification module
        // - domain packages have no framework dependencies
        // - no circular dependencies between modules
    }
}
```

**Rules**:
1. Modules communicate via Spring Application Events, not direct method calls
2. `domain/` packages contain NO framework annotations (pure Java)
3. `application/` packages contain use cases and service interfaces
4. `infrastructure/` packages contain JPA repositories, external API clients
5. `interfaces/` packages contain controllers, DTOs, and REST adapters

## Cross-Module Communication

```java
// In TaskService.java (task module)
@Transactional
public void completeTask(String taskId) {
    Task task = taskRepository.findById(taskId).orElseThrow();
    task.complete(); // Domain method — enforces invariant
    taskRepository.save(task);

    // Publish domain event — other modules subscribe
    applicationEventPublisher.publishEvent(
        new TaskCompletedEvent(taskId, task.getEventId())
    );
}

// In AuditService.java (audit module)
@EventListener
public void onTaskCompleted(TaskCompletedEvent event) {
    auditService.record(
        AuditAction.TASK_STATUS_CHANGED,
        "Task",
        event.getTaskId(),
        Map.of("oldStatus", "IN_PROGRESS", "newStatus", "COMPLETED")
    );
}

// In NotificationService.java (notification module)
@EventListener
@Async // Non-blocking — notification doesn't block task completion
public void onTaskCompleted(TaskCompletedEvent event) {
    // Find successor assignees and notify them
    notificationService.notifySuccessorAssignees(event.getTaskId());
}
```

## Frontend Module Structure

```
client/src/
├── app/                                    # Next.js App Router (routing only)
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx                      # Authenticated layout
│   │   ├── page.tsx                        # Event list
│   │   ├── events/[eventId]/
│   │   │   ├── page.tsx                    # Event dashboard
│   │   │   ├── tasks/page.tsx              # Task list
│   │   │   ├── tasks/[taskId]/page.tsx     # Task detail
│   │   │   ├── graph/page.tsx              # DAG visual editor
│   │   │   ├── timeline/page.tsx           # Timeline/Gantt view
│   │   │   ├── resources/page.tsx          # Resource management
│   │   │   ├── actors/page.tsx             # Actor/team management
│   │   │   └── audit/page.tsx              # Audit log
│   │   └── settings/page.tsx               # Org settings
│   └── layout.tsx                          # Root layout
│
├── modules/                                # Feature modules
│   └── event/
│       ├── _views/
│       │   ├── EventDashboard.tsx
│       │   ├── TaskListView.tsx
│       │   └── DAGEditorView.tsx
│       ├── components/
│       │   ├── TaskNode.tsx                # DAG node component
│       │   ├── DependencyEdge.tsx          # DAG edge component
│       │   ├── TaskStatusBadge.tsx
│       │   ├── TaskForm.tsx
│       │   └── CriticalPathOverlay.tsx
│       ├── hooks/
│       │   ├── useEvent.ts
│       │   ├── useTasks.ts
│       │   ├── useGraph.ts
│       │   ├── useWebSocket.ts
│       │   └── useTaskMutation.ts
│       ├── services/
│       │   ├── eventApi.ts
│       │   ├── taskApi.ts
│       │   └── dependencyApi.ts
│       ├── types/
│       │   ├── event.ts
│       │   ├── task.ts
│       │   └── graph.ts
│       └── index.ts                        # Barrel export
│
├── components/
│   ├── ui/                                 # shadcn/ui primitives
│   └── common/
│       ├── NotificationBell.tsx
│       ├── RealTimeStatusIndicator.tsx
│       └── TenantSwitcher.tsx
│
├── lib/
│   ├── http/
│   │   ├── http-adapter.ts                 # fetch wrapper with JWT
│   │   └── query-keys.ts                   # TanStack Query key registry
│   ├── websocket/
│   │   ├── stomp-client.ts                 # STOMP client setup
│   │   └── topic-subscriptions.ts          # Topic subscription hooks
│   └── auth/
│       └── auth-store.ts                   # Zustand auth state
│
└── types/
    └── api-response.ts                     # Standard API envelope type
```
