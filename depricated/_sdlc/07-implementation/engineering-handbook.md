# Engineering Handbook — Eventorch

---

## Repository Structure

This handbook reflects the current repository shape. Product and architecture SDLC files may still
describe future targets, but implementation work must use the paths and commands below.

```
APP-001/
├── server/                                      # Java 21 + Spring Boot 4 API
│   ├── src/main/java/org/i19n/eventorch/
│   │   ├── EventorchApplication.java
│   │   ├── shared/                              # Security, tenant context, errors, base types
│   │   └── modules/
│   │       ├── organization/                    # org, user, auth, refresh-token persistence
│   │       ├── event/                           # events, planning services, dependencies, Plan Engine
│   │       ├── provider/                        # providers and provider search
│   │       ├── invitation/                      # provider invitation lifecycle
│   │       ├── task/                            # planned context, mostly scaffolded
│   │       ├── resource/                        # planned context, mostly scaffolded
│   │       ├── actor/                           # planned context, mostly scaffolded
│   │       ├── notification/                    # planned context, mostly scaffolded
│   │       └── audit/                           # planned context, mostly scaffolded
│   ├── src/main/resources/
│   │   ├── application.yaml                     # dev defaults + env overrides
│   │   └── db/migration/                        # Flyway migrations
│   ├── build.gradle.kts                         # Gradle Kotlin DSL
│   └── compose.yaml                             # local PostgreSQL only
│
├── client/                                      # pnpm workspace + Turborepo
│   ├── apps/eventorch-app/                      # Next.js 16 App Router application
│   │   ├── app/                                 # route groups, route handlers, providers
│   │   └── src/
│   │       ├── lib/                             # HttpAdapter, React Query, session, tools
│   │       └── modules/                         # auth and events feature modules
│   ├── packages/ui/                             # shared UI primitives and tokens
│   ├── packages/eslint-config/
│   ├── packages/typescript-config/
│   ├── package.json
│   ├── pnpm-lock.yaml
│   └── turbo.json
│
├── _sdlc/                                       # SDLC artifacts
├── .ai/                                        # shared agent memory/state
├── .codex/                                     # local Codex skills/agents
└── .github/workflows/ci.yml                    # currently stale; see known issues
```

---

## Current Runtime

| Area | Current implementation |
|---|---|
| Backend | Spring Boot 4.0.6, Java 21, Spring Web MVC, Security, OAuth2 resource server, JPA, Flyway, Spring Modulith core/JPA |
| Frontend | Next.js 16 App Router, React 19, TypeScript, TanStack Query, Tailwind v4, `@eventorch/ui` |
| Database | PostgreSQL 16 via `server/compose.yaml`, exposed locally on `localhost:5433` |
| Auth | JWT access tokens plus hashed, persisted refresh tokens |
| Planning | Event Plan Engine materializes planning services and dependencies into the event module |
| Async/real-time | Spring application events and Modulith publication table exist; broker-backed AMQP, Redis, Actuator, OpenTelemetry, Prometheus, and server WebSocket are not active runtime dependencies |

---

## Coding Standards

### Java

- Package root is `org.i19n.eventorch`.
- Keep module layering: `domain/`, `application/`, `infrastructure/`, `interfaces/`.
- Controllers own HTTP concerns only; transactions belong at application-service boundaries.
- DTOs live in `interfaces/dto/`, one public type per file.
- Use Jakarta Bean Validation on request DTOs.
- Use typed domain/application exceptions for business failures.
- Use `GlobalExceptionHandler` and `ErrorResponse`; do not return ad-hoc `Map` error bodies.
- Lombok is allowed where already used, but avoid using it to hide domain behavior.

### TypeScript / React

- App code lives under `client/apps/eventorch-app`; shared UI lives under `client/packages/ui`.
- All backend calls go through service wrappers built on `HttpAdapter`; no raw API calls from views.
- Server state uses TanStack Query hooks.
- Styling must use token-backed Tailwind utilities and `@eventorch/ui` primitives.
- Separate substantial components into their own files.
- Do not add packages without explicit approval.

### General

- Comments explain why, not what.
- No committed secrets or `.env` files.
- No dead commented-out code.
- Prefer focused changes over broad refactors.

---

## Verification Commands

### Backend

```bash
cd server
./gradlew compileJava
./gradlew test
```

Use `./gradlew bootRun` for local API smoke checks after starting PostgreSQL.

### Frontend

```bash
cd client
pnpm --filter eventorch typecheck
pnpm --filter eventorch test
pnpm --filter eventorch build
pnpm --filter eventorch lint
```

`pnpm --filter eventorch lint` is currently blocked by known pre-existing warnings in
`apps/eventorch-app/app/api/auth/session/route.ts`. Until that is fixed, run targeted ESLint from
`client/apps/eventorch-app` for changed files:

```bash
pnpm exec eslint src/path/to/changed-file.tsx
```

---

## Local Development

```bash
# PostgreSQL only
cd server
docker compose up -d postgres

# API, port 8080
./gradlew bootRun

# Web app, port 3003
cd ../client
pnpm --filter eventorch dev
```

The active local backend expects:

| Variable | Default |
|---|---|
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://localhost:5433/eventorch` |
| `SPRING_DATASOURCE_USERNAME` | `eventorch` |
| `SPRING_DATASOURCE_PASSWORD` | `eventorch_dev` |
| `JWT_SECRET` | local development secret |
| `EVENTORCH_INVITATIONS_TTL` | `PT72H` |

The active local frontend expects:

| Variable | Default |
|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8080` |
| `SESSION_SECRET` | `dev-secret-change-in-production` fallback in route handlers |

---

## Branching and Commits

- `main`: production-ready code only.
- `feature/<ticket-or-scope>`: feature work.
- `fix/<ticket-or-scope>`: bug fixes.
- Use Conventional Commits: `feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`.
- Keep commits focused. Do not mix SDLC docs, backend runtime changes, and frontend UI changes in one commit unless the change is intentionally full-stack.

---

## Test Strategy

| Layer | Current tool | Gate |
|---|---|---|
| Backend unit/integration | JUnit 5 + Spring Boot Test | `./gradlew test` |
| Frontend unit/component | Vitest | `pnpm --filter eventorch test` |
| Frontend type safety | TypeScript strict mode | `pnpm --filter eventorch typecheck` |
| Frontend lint | ESLint 9 app config | targeted ESLint until the known lint issue is fixed |
| E2E | Not wired as an app script yet | future Playwright gate |

High-risk backend changes should add focused Spring tests. High-risk frontend changes should add
Vitest coverage or at minimum pass typecheck plus targeted ESLint.

---

## CI/CD Reality

The checked-in `.github/workflows/ci.yml` is not aligned with the current repository paths:

- Backend working directory should be `server`, not `server/eventorch`.
- Frontend working directory and lockfile path should be `client`, not `client/eventorch`.

Treat CI workflow repair as a separate implementation task. Until then, local verification commands
above are the source of truth.
