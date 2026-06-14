# Data Flow & Event Flow

This document reflects the current implemented runtime. Broker-backed push flows are deferred
until the server runtime reintroduces WebSocket/STOMP and/or a message broker.

---

## Read Path — Planning Overview

```mermaid
sequenceDiagram
    actor User
    participant Browser as Next.js Client Component
    participant Query as TanStack Query
    participant API as Spring Boot API
    participant DB as PostgreSQL

    User->>Browser: Open /events/{eventId}/planning
    Browser->>Query: Request event blueprint/planning data
    Query->>API: GET /api/v1/events/{eventId}
    Query->>API: GET /api/v1/events/{eventId}/services
    Query->>API: GET /api/v1/events/{eventId}/dependencies
    Query->>API: GET /api/v1/events/{eventId}/budget
    Query->>API: GET /api/v1/events/{eventId}/risks
    Query->>API: GET /api/v1/events/{eventId}/review
    API->>DB: JPA queries scoped by tenant/event
    DB-->>API: Rows
    API-->>Query: Typed API responses
    Query-->>Browser: Cached server state
    Browser->>Browser: Render planning overview and dynamic setup checklist
```

Current frontend server-state reads are client-side TanStack Query calls through feature services
built on `HttpAdapter`. Redis caching is not currently implemented.

---

## Write Path — Plan Engine Generation

```mermaid
sequenceDiagram
    actor User
    participant Browser as Planning Overview
    participant Query as TanStack Query Mutation
    participant API as PlanEngineController
    participant Service as PlanEngineService
    participant DB as PostgreSQL

    User->>Browser: Generate plan from event intent
    Browser->>Query: useGeneratePlan()
    Query->>API: POST /api/v1/events/{eventId}/plan-engine/generate
    API->>Service: generate(command)
    Service->>DB: Load event and existing services/dependencies
    Service->>Service: Select deterministic templates
    Service->>DB: Insert missing planning services
    Service->>DB: Insert missing service dependencies
    DB-->>Service: Persisted plan state
    Service-->>API: PlanGenerationResult
    API-->>Query: Created/skipped summary
    Query->>Query: Invalidate event planning queries
    Browser->>Browser: Refresh planning overview state
```

The current write model is synchronous request/response with transaction boundaries in the
application layer. There is no RabbitMQ worker in the active path.

---

## Provider Invitation Flow

```mermaid
sequenceDiagram
    actor Operator
    participant API as Service API
    participant EventService as Event/Service Application Service
    participant Invitation as ProviderInvitationService
    participant Gateway as LoggingMessagingGateway
    participant DB as PostgreSQL

    Operator->>API: Create/update service with provider
    API->>EventService: Persist service assignment
    EventService->>Invitation: invite(service, provider)
    Invitation->>DB: Save PENDING provider invitation
    Invitation->>Gateway: Log development invitation message
    Gateway-->>Operator: JSONL/logged curl for manual response
```

The current messaging gateway is a development adapter. WhatsApp/email/broker-backed delivery is
deferred.

---

## Internal Event Flow

```mermaid
flowchart LR
    EventModule["Event module"]
    InvitationModule["Invitation module"]
    ProviderModule["Provider module"]
    ModulithRegistry[("Spring Modulith event publication table")]
    Database[("PostgreSQL")]

    EventModule -->|"application service calls"| ProviderModule
    EventModule -->|"invitation use case"| InvitationModule
    InvitationModule -->|"domain/application events where needed"| ModulithRegistry
    EventModule --> Database
    ProviderModule --> Database
    InvitationModule --> Database
```

Spring application events and the Modulith publication registry can support durable internal
events. External AMQP publication is not part of the current runtime.

---

## Deferred Real-Time Flow

The SDLC keeps real-time dashboard updates as a product target, but it is not active today.
Before treating WebSocket/SSE/polling as implemented, the codebase needs:

- server-side WebSocket or SSE endpoints,
- security rules for connection authentication,
- query invalidation/reconciliation behavior in the frontend,
- deployment wiring for fanout if more than one API instance is used,
- tests or smoke checks for connect/reconnect behavior.
