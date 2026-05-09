# System Architecture — Event Orchestrator Platform

_High-level architecture for the Event Orchestrator Platform — a modular monolith with
real-time capabilities._

---

## Architectural Style: Modular Monolith

The platform is deployed as a **single deployable artifact** with strong internal module
boundaries enforced by **Spring Modulith**. This is NOT a microservices architecture.

### Why Modular Monolith (not Microservices)

| Concern | Modular Monolith | Microservices |
|---|---|---|
| **Deployment complexity** | One JAR, one process | N services, N deployments, service mesh |
| **Development velocity** | Fast — in-process calls, shared transaction | Slower — network calls, eventual consistency, distributed debugging |
| **Operational burden** | Low — one process to monitor | High — N processes, distributed tracing required |
| **Team fit** | 2 developers | 8+ developers with dedicated platform team |
| **Refactoring safety** | Compiler-enforced module boundaries | Network contracts, versioning coordination |
| **Extraction path** | Extract module → service when data proves need | Already separated — but expensive upfront |
| **Transaction integrity** | ACID across the entire domain | Sagas, compensation, eventual consistency |
| **Latency** | In-process = nanoseconds | Network = milliseconds |

**Decision**: Modular monolith for MVP and Growth phases. Individual modules may be extracted
into standalone services if data proves the need (e.g., notification service under extreme load).

---

## C4 Level 1 — System Context

```mermaid
C4Context
    title System Context — Event Orchestrator Platform

    Person(event_planner, "Event Planner", "Plans, orchestrates, and executes events")
    Person(vendor, "Vendor/Supplier", "Receives assignments, updates status (post-MVP)")
    Person(event_owner, "Event Owner", "Views dashboards, receives reports")

    System(eop, "Event Orchestrator Platform", "Models events as DAGs, orchestrates execution, provides real-time operational dashboards")

    System_Ext(email, "Email Service", "SendGrid/Mailgun — delivers email notifications")
    System_Ext(calendar, "Google Calendar", "Calendar sync (post-MVP)")
    System_Ext(slack, "Slack", "Notification integration (post-MVP)")

    Rel(event_planner, eop, "Plans events, manages tasks/resources", "HTTPS/WebSocket")
    Rel(vendor, eop, "Views assignments, updates status", "HTTPS (post-MVP)")
    Rel(event_owner, eop, "Views dashboards and reports", "HTTPS")
    Rel(eop, email, "Sends notification emails", "SMTP/API")
    Rel(eop, calendar, "Syncs event timelines", "API (post-MVP)")
    Rel(eop, slack, "Sends channel notifications", "API (post-MVP)")
```

## C4 Level 2 — Container Diagram

```mermaid
C4Container
    title Container Diagram — Event Orchestrator Platform

    Person(planner, "Event Planner", "Browser")

    System_Boundary(eop, "Event Orchestrator Platform") {
        Container(web, "Web Application", "Next.js 14 App Router, React, Tailwind", "Server-rendered UI with client interactivity")
        Container(api, "API Server", "Java 21, Spring Boot 3.x, Spring Modulith", "REST API + WebSocket endpoint")
        ContainerDb(db, "Database", "PostgreSQL 16", "Primary data store — events, tasks, resources, audit log")
        Container(cache, "Cache", "Redis 7", "Session store, rate limiting, query cache, Pub/Sub")
        Container(queue, "Message Queue", "RabbitMQ 3.x", "Async work dispatch — notifications, email, critical path recalc")
        Container(worker, "Background Worker", "Java 21, Spring Boot", "Consumes queue messages — email sending, scheduled tasks")
    }

    System_Ext(email, "Email Service", "SendGrid")

    Rel(planner, web, "Views UI, interacts with DAG editor", "HTTPS")
    Rel(web, api, "REST API calls + WebSocket connection", "HTTPS/WSS")
    Rel(api, db, "Reads/writes domain data", "JDBC")
    Rel(api, cache, "Session lookup, rate limiting, Pub/Sub", "TCP")
    Rel(api, queue, "Publishes async tasks", "AMQP")
    Rel(worker, queue, "Consumes async tasks", "AMQP")
    Rel(worker, email, "Sends email notifications", "HTTPS/API")
    Rel(worker, db, "Records notification delivery status", "JDBC")
```

## C4 Level 3 — Component Diagram (API Server)

```mermaid
C4Component
    title Component Diagram — Spring Boot API Server

    Container_Boundary(api, "API Server") {
        Component(security_filter, "Security Filter Chain", "JWT validation, tenant context resolution")
        Component(auth_module, "Auth Module", "Registration, login, token management")
        Component(event_module, "Event Module", "Event CRUD, lifecycle state machine")
        Component(task_module, "Task Orchestration Module", "DAG engine, dependency resolution, critical path")
        Component(resource_module, "Resource Module", "Resource types, allocation, conflict detection")
        Component(actor_module, "Actor Module", "Event membership, role management, task assignment")
        Component(notification_module, "Notification Module", "In-app notification creation and delivery")
        Component(audit_module, "Audit Module", "Immutable audit record creation and query")
        Component(websocket_broker, "WebSocket/STOMP Broker", "Real-time state push to connected clients")
        Component(openapi_docs, "OpenAPI / Swagger UI", "API documentation and contract")
    }

    Container(web, "Next.js Frontend", "SSR + client components")
    ContainerDb(db, "PostgreSQL", "")
    Container(cache, "Redis", "")
    Container(queue, "RabbitMQ", "")

    Rel(web, security_filter, "JWT in Authorization header", "HTTPS")
    Rel(security_filter, auth_module, "Validates tokens, resolves tenant")
    Rel(web, websocket_broker, "STOMP over WebSocket", "WSS")
    Rel(websocket_broker, cache, "Publishes/subscribes to state change events", "Redis Pub/Sub")

    Rel(event_module, db, "CRUD events", "JDBC")
    Rel(task_module, db, "CRUD tasks, dependencies, schedules", "JDBC")
    Rel(resource_module, db, "CRUD resources, assignments", "JDBC")
    Rel(audit_module, db, "Append-only audit records", "JDBC")

    Rel(task_module, queue, "Publishes TaskCompleted, TaskBlocked events", "AMQP")
    Rel(notification_module, queue, "Consumes events → creates notifications", "AMQP")
    Rel(task_module, websocket_broker, "Pushes state changes to event topic", "Spring Application Events")
    Rel(notification_module, websocket_broker, "Pushes new notifications to user topic", "Spring Application Events")
```

## Architecture Principles

1. **In-process by default, async where needed** — Module-to-module communication is
   synchronous method calls within the monolith. Async messaging (RabbitMQ) used for
   non-critical side effects: email sending, push notifications, external integrations.

2. **Database per module logically, single database physically** — Each module owns its
   tables. No module queries another module's tables directly — all cross-module data
   access goes through the module's service interface. Enforced by convention and code review.

3. **Events as integration points** — Modules publish Spring Application Events for
   significant state changes (`TaskCompleted`, `TaskBlocked`, `ResourceAssigned`).
   Other modules subscribe. In monolith, these are in-process. If a module is extracted
   to a service, the event becomes a RabbitMQ message.

4. **WebSocket for real-time, not polling** — All real-time state changes pushed via
   STOMP/WebSocket. Frontend subscribes to event-specific topics. No polling for state.

5. **API-first design** — Every user-facing operation is accessible via REST API.
   The Next.js frontend is a consumer of the API, not tightly coupled. This enables
   future mobile apps, integrations, and third-party API access.

6. **Transaction boundaries at the service layer** — `@Transactional` on application
   service methods. Controllers never manage transactions. One service method = one
   unit of work.
