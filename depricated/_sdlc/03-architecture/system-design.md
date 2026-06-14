# System Architecture — Eventorch

_Current architecture for the implemented application, with future targets called out explicitly._

---

## Architectural Style: Modular Monolith

The platform is implemented as a Spring Boot modular monolith with strong package boundaries.
Spring Modulith core/JPA is present for module structure and durable event-publication support,
but the current dev runtime is still one API process backed by PostgreSQL.

### Why Modular Monolith

| Concern | Current choice |
|---|---|
| Deployment | One Spring Boot API process plus one Next.js app |
| Module boundaries | Java packages under `org.i19n.eventorch.modules/*` |
| Persistence | Single PostgreSQL database with Flyway-managed schema |
| Communication | In-process service calls and Spring application events |
| Extraction path | Extract modules only after real load or team size justifies it |

---

## Current Container View

```mermaid
flowchart LR
    Planner["Event planner / operator"]
    Web["Next.js app\nclient/apps/eventorch-app\nport 3003"]
    API["Spring Boot API\nserver\nport 8080"]
    DB[("PostgreSQL 16\nlocalhost:5433")]

    Planner -->|"HTTPS/HTTP"| Web
    Web -->|"REST via HttpAdapter"| API
    API -->|"JDBC/JPA"| DB
```

### Active Runtime Components

| Component | Implementation |
|---|---|
| Web application | Next.js 16 App Router, React 19, TypeScript, TanStack Query |
| Shared UI | `client/packages/ui` |
| API server | Java 21, Spring Boot 4.0.6, Spring Web MVC |
| Auth/security | Spring Security OAuth2 resource server, JWT, hashed refresh tokens |
| Persistence | Spring Data JPA, PostgreSQL, Flyway |
| API docs | springdoc OpenAPI UI dependency is active |
| Plan Engine | Implemented inside `modules/event/application` and materializes planning services/dependencies |
| Provider invitations | Implemented as `modules/invitation` with a logging dev messaging gateway |

### Deferred Components

| Component | Current status |
|---|---|
| Redis | Not an active runtime dependency |
| RabbitMQ/AMQP | Not an active runtime dependency |
| Background worker | Not implemented as a separate process |
| Server WebSocket/STOMP | Not active in the server dependency graph |
| Actuator/Prometheus/OpenTelemetry | Removed from minimal dev runtime |

---

## API Server Module View

```mermaid
flowchart TB
    subgraph API["Spring Boot API"]
        Shared["shared\nsecurity, tenant context, errors, base entities"]
        Org["organization\norgs, users, refresh tokens"]
        Event["event\nevents, planning services, dependencies,\nbudget, risks, review, Plan Engine"]
        Provider["provider\nprovider catalog/search"]
        Invitation["invitation\nprovider invitation lifecycle"]
        Task["task\nplanned/scaffolded context"]
        Resource["resource\nplanned/scaffolded context"]
        Actor["actor\nplanned/scaffolded context"]
        Notification["notification\nplanned/scaffolded context"]
        Audit["audit\nplanned/scaffolded context"]
    end

    Shared --> Org
    Shared --> Event
    Shared --> Provider
    Shared --> Invitation
    Event --> Invitation
    Event --> Provider
```

Current implementation center of gravity is `organization`, `event`, `provider`, and `invitation`.
The `task`, `resource`, `actor`, `notification`, and `audit` contexts exist as planned module
boundaries but are not the primary implemented product flow yet.

---

## Architecture Principles

1. **Keep the runtime minimal until features justify infrastructure** — PostgreSQL is the only
   required local service. Redis, AMQP, workers, WebSocket fanout, and observability exporters are
   future additions, not default dev requirements.

2. **Use the event module for current planning behavior** — Planning services, dependencies,
   budget, risks, blueprint review, and Plan Engine generation currently live in the event bounded
   context. Split a planning module only when the model proves it needs separate ownership.

3. **Preserve module layering** — Domain logic belongs in `domain/`; use cases in
   `application/`; JPA and adapters in `infrastructure/`; controllers and DTOs in `interfaces/`.

4. **Use typed contracts** — Controllers and services use explicit request/response DTOs and
   typed exceptions. Error responses should route through the shared error model.

5. **Frontend consumes APIs through service wrappers** — Views/components should use feature hooks
   and services built on `HttpAdapter`, not direct backend calls.

6. **Document future infra as future infra** — Any SDLC mention of Redis, RabbitMQ, WebSocket,
   Actuator, OpenTelemetry, Prometheus, workers, or object storage must identify whether it is
   current, deferred, or target-state.
