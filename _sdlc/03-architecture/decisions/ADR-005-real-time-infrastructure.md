# ADR-005 — Real-Time Infrastructure

**Status**: Deferred / Target Architecture
**Date**: 2026-05-08
**Reviewed**: 2026-05-18

## Context

The product vision still requires low-latency operational updates during active events. Earlier
SDLC versions documented WebSocket/STOMP, Redis Pub/Sub, and polling fallback as accepted current
architecture.

The current codebase does not implement that full runtime:

- `server/build.gradle.kts` does not include Spring WebSocket, Redis, AMQP, Actuator, Prometheus,
  or OpenTelemetry runtime dependencies.
- `server/compose.yaml` starts PostgreSQL only.
- The frontend contains a STOMP helper, but there is no active server `/ws` endpoint in the
  current minimal dev runtime.
- Current planning screens refresh through TanStack Query invalidation after REST mutations.

## Decision

For the current implementation, real-time infrastructure is **deferred**. The active runtime uses
REST + TanStack Query for reads/mutations and PostgreSQL as the only required local service.

When real-time execution becomes an implemented feature, the preferred target remains:

1. WebSocket/STOMP for bidirectional event-dashboard updates.
2. SSE or polling fallback for restrictive networks.
3. Redis Pub/Sub or an equivalent fanout mechanism only when multiple API instances need to push
   to clients connected elsewhere.

## Rationale

1. The current product slice is planning-focused: event creation, Plan Engine generation,
   planning services, dependencies, budget, risks, review, and provider invitation groundwork.
2. Keeping Redis/RabbitMQ/WebSocket out of default dev mode removes startup failures and avoids
   infrastructure pretending to be required before the feature exists.
3. Deferring the broker/fanout decision keeps the system simpler while preserving a documented
   path for execution-mode real-time behavior.

## Reintroduction Checklist

Before marking real-time infrastructure active, implement and verify:

- server WebSocket or SSE endpoint,
- authenticated connection handling,
- frontend subscription hook wired into actual screens,
- cache reconciliation with TanStack Query,
- local compose/deployment services if Redis fanout is required,
- tests or smoke checks for connect, reconnect, and message delivery.

## Consequences

### Positive

- Minimal local dev runtime remains stable: API + PostgreSQL + web app.
- No RabbitMQ/Redis health checks or connection errors in ordinary development.
- SDLC now separates product target from implemented architecture.

### Negative

- Current dashboards are not live-push dashboards.
- Multi-user real-time collaboration remains a future capability.
- The frontend STOMP helper is latent until a server endpoint is reintroduced.

## Related Documents

- `_sdlc/03-architecture/infrastructure.md`
- `_sdlc/03-architecture/data-flow.md`
- `_sdlc/03-architecture/system-design.md`
