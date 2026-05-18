# Service Boundaries & Module Design

_Internal module structure for the Spring Boot modular monolith._

---

## Package Structure

```
org.i19n.eventorch/
├── EventorchApplication.java                # Spring Boot entry point
├── shared/                                  # Cross-cutting shared code
│   ├── config/                              # ApiResponse, TenantContext
│   ├── domain/                              # BaseEntity and shared domain support
│   ├── error/                               # ErrorResponse, GlobalExceptionHandler
│   └── infrastructure/                      # Security, CORS, JWT, tenant filter
│
├── modules/
│   ├── organization/                        # orgs, users, refresh tokens, auth use cases
│   ├── event/                               # events, planning services, dependencies, Plan Engine
│   ├── provider/                            # provider catalog/search
│   ├── invitation/                          # provider invitations
│   ├── task/                                # planned/scaffolded context
│   ├── resource/                            # planned/scaffolded context
│   ├── actor/                               # planned/scaffolded context
│   ├── notification/                        # planned/scaffolded context
│   └── audit/                               # planned/scaffolded context
```

Each non-empty bounded context follows the same four-layer shape:

```
domain/          # entities, value objects, state machines, domain exceptions
application/     # use cases and transaction boundaries
infrastructure/  # JPA repositories and external adapters
interfaces/      # REST controllers and DTOs
```

RabbitMQ, Redis, and WebSocket config classes are not part of the current active runtime.

## Module Dependency Rules

```java
// Target modulithic test: verifies no illegal dependencies between modules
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
1. Prefer application-service contracts and Spring application events over reaching into another
   module's repositories.
2. `domain/` packages contain entity/persistence annotations where needed, but no HTTP/controller
   concerns.
3. `application/` packages contain use cases and service interfaces
4. `infrastructure/` packages contain JPA repositories, external API clients
5. `interfaces/` packages contain controllers, DTOs, and REST adapters

## Cross-Module Communication

- Current implemented cross-module behavior is mostly application-service calls inside one
  transaction boundary.
- Provider assignment can create provider invitations through the invitation application service.
- Spring application events and Modulith publication persistence are available, but RabbitMQ is
  not active.
- If an event listener writes after commit on Spring 7, use
  `@Transactional(propagation = Propagation.REQUIRES_NEW)` per project memory.

## Frontend Module Structure

```
client/
├── apps/eventorch-app/
│   ├── app/                                # Next.js App Router
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   ├── (dashboard)/
│   │   ├── layout.tsx                      # Authenticated layout
│   │   └── events/                         # event list and planning routes
│   ├── api/auth/                           # Next route handlers for session/token bridge
│   └── src/
│       ├── lib/
│       │   ├── http/                       # HttpAdapter, query keys, service hooks
│       │   ├── session/                    # frontend session context
│       │   ├── sse/                        # latent progress-notification helper
│       │   ├── tools/                      # dependency injection container
│       │   └── websocket/                  # latent STOMP client helper
│       └── modules/
│           ├── auth/
│           └── events/
│               ├── _views/                 # event list, dashboards, planning views
│               ├── components/
│               ├── hooks/
│               ├── services/               # HttpAdapter-backed services
│               ├── lib/
│               └── types/
├── packages/ui/                            # shared UI primitives, icons, tokens
├── packages/eslint-config/
└── packages/typescript-config/
```
