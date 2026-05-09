# DDD Layering Guide — Event Orchestrator Platform

_How to decide where every file goes._

---

## The Four Layers

```
interfaces/     ←  HTTP, WebSocket, DTOs. Talks to the outside.
application/    ←  Use cases, orchestration. No business rules.
domain/         ←  Business rules, entities, pure logic. No frameworks.
infrastructure/ ←  Database, messaging, email. Implements domain ports.
```

---

## Domain (`domain/`)

**Question:** Does this describe WHAT the business IS?

**Contains:** Entities, value objects, domain events, domain exceptions, repository **interfaces**, algorithms

**Rules:**
- Zero framework imports. No `@Service`, no `@RestController`
- If it mentions "database", "HTTP", "JSON", or "Spring" — it does NOT belong here
- JPA annotations (`@Entity`, `@Column`) accepted as pragmatic compromise
- Testable without Spring, without a database
- Repository interfaces go here — NOT JPA interfaces

**Check: Can I unit-test this file with just JUnit, no Spring, no database?** If yes, it belongs here.

```java
// ✅ Domain — pure business rule
public class Organization {
    public void changeName(String name) {
        if (name.length() < 3) throw new InvalidNameException();
        this.name = name;
    }
}

// ✅ Domain — repository INTERFACE (not implementation)
public interface OrganizationRepositoryPort {
    Organization save(Organization organization);
    boolean existsByEmail(String email);
}

// ❌ NOT domain — JPA is infrastructure
public interface OrganizationRepository extends JpaRepository<Organization, UUID> { }
```

---

## Application (`application/`)

**Question:** Does this describe WHAT the system DOES?

**Contains:** Use cases, application services, ports (interfaces for infrastructure), application exceptions

**Rules:**
- Orchestrates domain objects but contains NO business rules itself
- Calls repositories, sends domain events, manages transactions
- May import `@Service`, `@Transactional`
- The "thin service layer" — if the method is longer than 30 lines, business logic leaked in
- Validates input, delegates to domain, handles the happy path and error paths

```java
// ✅ Application — orchestrates, no business rules
@Service
public class OrganizationRegistrationService {
    public RegistrationResponse register(RegisterRequest request) {
        if (userPort.existsByEmail(request.email())) {
            throw new DuplicateEmailException(request.email());
        }
        Organization organization = Organization.create(request.organizationName());
        User user = User.create(request.email(), request.password(), organization.getId());
        organizationPort.save(organization);
        userPort.save(user);
        String token = tokenPort.generateAccessToken(user);
        return new RegistrationResponse(token, ...);
    }
}

// ❌ NOT application — this goes in domain
// if (password.length() < 8) throw ...   ← domain rule, should be in User entity
```

---

## Infrastructure (`infrastructure/`)

**Question:** Does this communicate with something OUTSIDE the application?

**Contains:** JPA repositories, REST clients, message queue producers/consumers, email senders, file storage

**Rules:**
- Implements interfaces defined in `domain/` or `application/`
- Knows about concrete technologies: PostgreSQL, RabbitMQ, SendGrid, S3
- The ONLY layer that imports `JpaRepository`, `RestTemplate`, `AmqpTemplate`, `@Repository`
- If you swap PostgreSQL for MongoDB, only files in this layer change

```java
// ✅ Infrastructure — JPA implementation of domain port
@Repository
public interface OrganizationJpaRepository
    extends JpaRepository<OrganizationEntity, UUID>, OrganizationRepositoryPort {
    boolean existsByEmail(String email);
}

// ✅ Infrastructure — email sender
@Service
public class SendGridEmailSender implements EmailPort { ... }
```

---

## Interfaces (`interfaces/`)

**Question:** Does this translate between the OUTSIDE WORLD and our application?

**Contains:** REST controllers, WebSocket handlers, DTOs, request/response wrappers

**Rules:**
- No business logic. Converts HTTP/JSON → service call → HTTP/JSON
- Imports `@RestController`, `@RequestBody`, `@Valid`, `@RequestMapping`
- One-liner methods preferred: validate → delegate → return
- DTOs are data bags with validation annotations — zero logic

```java
// ✅ Interfaces — translation layer, zero logic
@RestController
@RequestMapping("/api/v1")
public class RegistrationController {
    private final OrganizationRegistrationService service;

    @PostMapping("/authentication/register")
    public ResponseEntity<Map<String, Object>> register(@Valid @RequestBody RegisterRequest request) {
        RegistrationResponse response = service.register(request);
        return ResponseEntity.created(uri).body(wrap(response));
    }
}
```

---

## Quick Classification Table

| Class | What it does | Goes in |
|---|---|---|
| `Task.java` | Task entity with `complete()`, `block()` methods | `domain/` |
| `Dependency.java` | Edge entity, cycle validation | `domain/` |
| `TaskStatus.java` | Enum with transition validation | `domain/` |
| `WorkflowEngine.java` | Interface: `onTaskCompleted()`, `calculateCriticalPath()` | `domain/` |
| `CriticalPathCalculator.java` | Pure algorithm — topological sort + DP | `domain/` |
| `ConflictDetector.java` | Interface: `checkConflicts()` | `domain/` |
| `TaskRepositoryPort.java` | Interface for task persistence | `domain/` |
| `DAGWorkflowEngine.java` | Implementation of WorkflowEngine | `application/` |
| `TaskService.java` | Orchestration: validate, call engine, save, emit events | `application/` |
| `OrganizationRegistrationService.java` | Use case: create org + user, return tokens | `application/` |
| `DuplicateEmailException.java` | Domain exception thrown by application | `application/` |
| `TaskJpaRepository.java` | Spring Data JPA repository | `infrastructure/` |
| `PostgresConflictDetector.java` | SQL implementation of ConflictDetector | `infrastructure/` |
| `SendGridEmailSender.java` | Email delivery | `infrastructure/` |
| `TaskController.java` | REST: `POST /tasks`, `PATCH /tasks/{id}/status` | `interfaces/` |
| `CreateTaskRequest.java` | DTO with `@Valid` annotations | `interfaces/dto/` |
| `TaskResponse.java` | Response DTO | `interfaces/dto/` |
| `SecurityConfiguration.java` | Spring Security filter chain | `shared/infrastructure/` |
| `JsonWebTokenService.java` | JWT token generation/validation | `shared/infrastructure/` |
| `TenantContext.java` | Request-scoped tenant holder | `shared/config/` |
| `GlobalExceptionHandler.java` | `@RestControllerAdvice` | `shared/error/` |
| `BaseEntity.java` | JPA `@MappedSuperclass` | `shared/domain/` |

---

## Litmus Test

For any new file, ask these three questions in order:

1. **Does it talk to something outside the JVM?** (database, HTTP client, message queue, email, file system) → `infrastructure/`

2. **Does it handle HTTP requests, WebSocket frames, or serialize JSON?** → `interfaces/`

3. **Can I unit-test this with zero Spring, zero database, zero network?**
   - Yes → `domain/`
   - No, it needs Spring context → `application/`
