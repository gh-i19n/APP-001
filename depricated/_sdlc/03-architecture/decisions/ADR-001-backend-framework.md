# ADR-001 — Backend Framework Selection

**Status**: Accepted
**Date**: 2026-05-08
**Reviewed**: 2026-05-18

> Current implementation note: the accepted framework choice remains Java 21 + Spring Boot, and
> the codebase is currently on Spring Boot 4.0.6. Mentions of Spring Boot 3.x below are historical
> option labels from the original ADR, not the active version pin.

## Context

The Event Orchestrator Platform backend requires a framework that supports:
- Complex domain modeling with rich business logic
- DAG/graph-based workflow execution
- Real-time WebSocket communication
- Multi-tenancy with data isolation
- Horizontal scalability
- Long-running workflow durability
- Enterprise-grade security and observability

Two ecosystems were evaluated: **Java/Spring Boot** and **TypeScript/NestJS**.

## Options Considered

### Option A — Java 21 + Spring Boot

- Mature ecosystem with 20+ years of enterprise deployment
- Spring ecosystem: Spring Data JPA, Spring Security, Spring WebSocket, Spring Modulith
- Strong typing, excellent refactoring support
- Superior JVM observability (JMX, Micrometer, JFR)
- Virtual threads (Project Loom) in Java 21 for high-concurrency I/O
- Rich workflow engine integrations (Camunda, Temporal Java SDK)
- Proven at scale in financial, logistics, and enterprise systems

### Option B — TypeScript + NestJS

- Already referenced in project's `.ai/` configuration files
- Same language as frontend (Next.js) — shared types, shared validation schemas
- Faster initial development velocity (dynamic language, less boilerplate)
- Large npm ecosystem
- Built-in OpenAPI generation, WebSocket support, GraphQL

## Decision

**Option A — Java 21 + Spring Boot**

## Rationale

1. **Domain complexity favors strong typing** — The event orchestration domain involves intricate
   business rules, state machines, and DAG algorithms. Java's type system catches more errors at
   compile time. TypeScript's structural typing and `any` escape hatches create risk in a
   business-logic-heavy application.

2. **Long-running workflow suitability** — The platform will eventually handle workflows spanning
   days or months. Java's thread model, memory management, and mature scheduling libraries
   (Quartz, JobRunr) are better suited for durable workflow execution than Node.js's event loop.

3. **DAG/graph computation** — Critical path analysis, dependency resolution, and graph traversal
   are CPU-bound operations that benefit from Java's multi-threading and JIT compilation. Heavy
   computation in Node.js blocks the event loop.

4. **Ecosystem for orchestration** — Camunda (BPMN workflow engine), Temporal Java SDK, and
   graph libraries (JGraphT) are Java-native. Node.js equivalents are less mature.

5. **Virtual threads (Project Loom)** — Java 21's virtual threads allow writing synchronous-looking
   code that scales to millions of concurrent operations — ideal for handling many simultaneous
   event executions and WebSocket connections without callback hell or async/await overhead.

6. **Enterprise procurement** — Corporate customers' IT departments are more comfortable with
   Java backends. This matters for B2B SaaS sales.

## Consequences

### Positive
- Strong type safety and compile-time error detection in business logic layer
- Superior performance for CPU-bound DAG computation
- Rich integration with workflow engines (Temporal, Camunda)
- Enterprise credibility for B2B sales
- Virtual threads simplify high-concurrency code

### Negative
- Two languages in the codebase (Java backend + TypeScript frontend) — no shared validation
  schemas between client and server
- More boilerplate than NestJS — slower initial development velocity
- Smaller talent pool for full-stack development (we are a 2-person team)
- Need to maintain OpenAPI spec as the source of truth for API contracts (instead of sharing
  TypeScript types)

### Mitigations
- OpenAPI spec generated from Spring controllers serves as the single source of truth for API types
- TypeScript types generated from OpenAPI spec for the frontend (via `openapi-typescript` or
  `orval`) — no manual type synchronization
- Spring Boot autoconfiguration and Lombok reduce boilerplate
- Spring Modulith for enforcing module boundaries within the monolith

## Frontend Decision

The frontend remains **TypeScript + Next.js (App Router)** as configured in the project's `.ai/`
setup. This is not revisited in this ADR — the Java decision applies to the backend only.

## Related Decisions

- ADR-002 — Database Selection (upcoming)
- ADR-003 — Workflow Execution Engine (upcoming)
- ADR-004 — Multi-Tenancy Strategy (upcoming)
