# Infrastructure Blueprint

_Infrastructure documentation aligned with the current codebase. Future production targets are
listed separately from the active local/dev runtime._

---

## Current Local Runtime

The current runnable development stack is intentionally small:

```
┌──────────────┐       HTTPS/HTTP        ┌──────────────────────┐
│ Next.js app  │ ──────────────────────▶ │ Spring Boot API       │
│ :3003        │                         │ :8080                 │
└──────────────┘                         └──────────┬───────────┘
                                                     │ JDBC
                                                     ▼
                                          ┌──────────────────────┐
                                          │ PostgreSQL 16         │
                                          │ localhost:5433        │
                                          └──────────────────────┘
```

| Component | Current implementation |
|---|---|
| Web frontend | `client/apps/eventorch-app`, Next.js 16, React 19, pnpm dev server on port `3003` |
| API server | `server`, Java 21, Spring Boot 4.0.6, Spring Web MVC on port `8080` |
| Database | PostgreSQL 16 from `server/compose.yaml`, mapped to host port `5433` |
| Migrations | Flyway in `server/src/main/resources/db/migration` |
| Runtime dependencies intentionally absent | Redis, RabbitMQ, Actuator, OpenTelemetry exporter, Prometheus registry, server WebSocket/STOMP |

### Local Compose

The active compose file is `server/compose.yaml`:

```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: eventorch
      POSTGRES_USER: eventorch
      POSTGRES_PASSWORD: eventorch_dev
    ports:
      - "5433:5432"
```

Run it with:

```bash
cd server
docker compose up -d postgres
```

---

## Current Environment Variables

### Backend

| Variable | Scope | Default |
|---|---|---|
| `SPRING_DATASOURCE_URL` | API | `jdbc:postgresql://localhost:5433/eventorch` |
| `SPRING_DATASOURCE_USERNAME` | API | `eventorch` |
| `SPRING_DATASOURCE_PASSWORD` | API | `eventorch_dev` |
| `JWT_SECRET` | API | local development secret |
| `EVENTORCH_INVITATIONS_TTL` | API | `PT72H` |

### Frontend

| Variable | Scope | Default |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Browser/client services and auth route handlers | `http://localhost:8080` |
| `SESSION_SECRET` | Next.js auth route handlers | development fallback in code |
| `NEXT_PUBLIC_WS_URL` | Existing client STOMP helper only | `ws://localhost:8080/ws`, but no active server endpoint currently |

---

## Deferred Infrastructure Targets

The following items are product/scale targets, not current dev requirements:

| Target | Status | Reintroduction trigger |
|---|---|---|
| Redis | Deferred | Shared cache, rate limiting, WebSocket fanout, or server-side session storage is implemented |
| RabbitMQ or another broker | Deferred | Background workers or durable async integration events become active product requirements |
| Dedicated worker process | Deferred | Email/notification delivery, heavy graph computation, or scheduled jobs outgrow request-time execution |
| Server WebSocket/STOMP | Deferred | Real-time dashboard updates are implemented end-to-end on the server |
| Actuator health endpoint | Deferred | Deployment needs platform health/readiness probes |
| OpenTelemetry/Prometheus | Deferred | Production observability stack is introduced |
| Object storage | Deferred | Event artifacts/documents become an implemented feature |

---

## Production Direction

When the app moves beyond local/dev mode, keep the first production topology conservative:

```
Internet ── TLS reverse proxy ──┬── Next.js web container
                                └── Spring Boot API container ── PostgreSQL
```

Add Redis, broker, workers, WebSocket fanout, and observability only when the corresponding
implemented feature requires them. Each addition needs:

- a dependency in `server/build.gradle.kts` or `client/package.json`,
- config in `application.yaml` or environment-specific deployment config,
- compose/deployment wiring,
- health/operational documentation,
- tests or smoke checks proving startup without the service when it is optional.

---

## Kubernetes Readiness

Kubernetes is a future deployment target, not a current implementation baseline. Before using this
SDLC document as a Kubernetes checklist, add:

- container build definitions for the current `server/` and `client/` paths,
- liveness/readiness endpoints or a documented alternative,
- externalized secrets for database and JWT values,
- resource requests/limits,
- a production logging and metrics plan.
