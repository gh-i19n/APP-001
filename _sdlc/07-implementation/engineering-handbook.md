# Engineering Handbook — Event Orchestrator Platform

---

## Repository Structure (Monorepo)

```
event-orchestrator/
├── server/                          # Java 21 + Spring Boot 3.x
│   ├── src/main/java/com/eventorch/
│   │   ├── EventOrchestratorApplication.java
│   │   ├── shared/                  # Cross-cutting: TenantContext, BaseEntity, errors
│   │   └── modules/
│   │       ├── organization/        # domain/ application/ infrastructure/ interfaces/
│   │       ├── event/
│   │       ├── task/
│   │       ├── resource/
│   │       ├── actor/
│   │       ├── notification/
│   │       ├── audit/
│   │       └── auth/
│   ├── src/main/resources/
│   │   ├── application.yml
│   │   ├── application-dev.yml
│   │   └── db/migration/            # Flyway migrations
│   ├── src/test/java/               # Mirrors main structure
│   ├── build.gradle                 # Gradle (Kotlin DSL)
│   ├── Dockerfile
│   └── docker-compose.yml           # Dev dependencies only (PG, Redis, RMQ)
│
├── client/                          # TypeScript + Next.js 14
│   ├── src/
│   │   ├── app/                     # App Router (routing only)
│   │   │   ├── (auth)/              # Login, register
│   │   │   ├── (dashboard)/         # Authenticated routes
│   │   │   │   ├── page.tsx         # Event list
│   │   │   │   └── events/[id]/    # Event detail
│   │   │   └── layout.tsx
│   │   ├── modules/                 # Feature modules
│   │   │   └── event/               # _views/ components/ hooks/ services/ types/ index.ts
│   │   ├── components/
│   │   │   ├── ui/                  # shadcn/ui primitives
│   │   │   └── common/             # Shared components
│   │   └── lib/
│   │       ├── http/                # HttpAdapter, query-keys.ts
│   │       ├── websocket/           # StompClient, topic subscriptions
│   │       └── auth/                # Zustand auth store
│   ├── public/
│   ├── next.config.js
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   ├── Dockerfile
│   └── package.json
│
├── _sdlc/                           # SDLC artifacts (this folder)
├── docker-compose.yml               # Production-like full stack
├── .github/
│   └── workflows/
│       ├── ci.yml                   # Lint, test, build
│       └── deploy.yml               # Deploy to staging/production
├── .gitignore
└── README.md
```

---

## Coding Standards

### Java (Backend)

- **Style**: Google Java Style Guide
- **Formatting**: Spotless (Gradle plugin) — enforced in CI
- **Naming**: classes PascalCase, methods camelCase, constants SCREAMING_SNAKE_CASE
- **Immutability**: Prefer `record` types. Use `final` on method parameters and local variables
- **Null safety**: `@NonNull` / `@Nullable` annotations. Avoid returning null — use `Optional`
- **Lombok**: Allowed for boilerplate reduction (`@RequiredArgsConstructor`, `@Slf4j`, `@Builder`) but NOT for domain entities (use records)
- **Transactions**: `@Transactional` on application service methods only, never on controllers
- **Testing**: JUnit 5 + AssertJ + Mockito. Test class naming: `<Class>Test.java`

### TypeScript (Frontend)

- **Strict mode**: `strict: true` in tsconfig
- **No `any`**: Use `unknown` + type guards
- **Exports**: Barrel exports via `index.ts` — import only from module root
- **Components**: Functional components + hooks. Server Components by default. `"use client"` only when needed
- **Styling**: Tailwind CSS. No inline styles. Use design tokens.
- **Forms**: React Hook Form + Zod (share schemas where backend types overlap)
- **Testing**: Vitest for unit/integration. Playwright for E2E.

### General

- **Comments**: Explain WHY, not WHAT. No TODO without ticket reference: `// TODO(PROJ-123): ...`
- **Line length**: < 120 characters
- **File length**: < 300 lines. Split when exceeded.
- **No console.log**: Use structured logging (SLF4J on backend, Pino on frontend SSR)
- **No commented-out code**: Delete it. Git history preserves it.

---

## Branching Strategy

```
main          ─────●──────●──────────●────────────●──────
                    │      │          │            │
feature/           ├──────┤          │            │
  epic-1-dag       │      │          │            │
                    │      └──────────┤            │
                    │      epic-2-    │            │
                    │      realtime   │            │
                    │                 └────────────┤
                    │                 epic-3-      │
                    │                 resources    │
                    │                              │
release/           │                              │
  v1.0.0           └──────────────────────────────┘
```

- **`main`**: Production-ready code. Protected branch. Requires PR + review.
- **`feature/<epic>-<description>`**: Feature branches. Merged via PR to `main`.
- **`fix/<ticket>-<description>`**: Bug fix branches.
- **`release/v<version>`**: Release preparation. Version bump, changelog, final testing.
- **No direct commits to `main`**.
- **Squash merge** for feature branches (clean history).

---

## Commit Convention

```
feat: add task dependency graph editor
fix: prevent cycle in dependency graph on rapid edge creation
refactor: extract Schedule entity from Task
chore: upgrade Spring Boot to 3.3
docs: add API documentation for event endpoints
test: add integration tests for workflow engine
```

---

## Testing Strategy

### Test Pyramid

```
       ┌─────┐
       │ E2E │  Playwright — critical user journeys
       ├─────┤
       │ INT │  Spring Boot @SpringBootTest + Testcontainers
       ├─────┤  Vitest with MSW for frontend
       │UNIT │  JUnit 5 + Mockito / Vitest
       └─────┘
```

| Layer | Coverage Target | Tool |
|---|---|---|
| Unit (domain logic) | > 85% | JUnit 5 + AssertJ / Vitest |
| Integration (API + DB) | > 70% | Spring Boot Test + Testcontainers (PostgreSQL) |
| E2E (user journeys) | Critical paths | Playwright |
| Tenant isolation | 100% of query paths | Dedicated test suite |

### Key Test Scenarios

1. **DAG engine**: Create graph, complete tasks, verify dependency propagation
2. **Cycle detection**: Attempt to create cycle, verify rejection
3. **Critical path**: Known graph, verify calculated path matches expected
4. **Resource conflict**: Create overlapping assignments, verify detection
5. **Multi-tenancy**: Attempt cross-tenant access, verify rejection
6. **WebSocket**: Connect, subscribe, mutate via REST, verify message received
7. **State machines**: Attempt invalid transitions, verify rejection

---

## CI/CD Pipeline

```yaml
# .github/workflows/ci.yml
name: CI
on: [push, pull_request]
jobs:
  backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with: { java-version: '21' }
      - run: ./gradlew spotlessCheck    # Formatting
      - run: ./gradlew check            # Compile + tests
      - run: ./gradlew bootBuildImage   # Build Docker image

  frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test
      - run: npm run build

  e2e:
    needs: [backend, frontend]
    runs-on: ubuntu-latest
    steps:
      - run: docker compose up -d
      - run: npx playwright test
```

---

## Local Development

```bash
# Start infrastructure dependencies
docker compose up -d postgres redis rabbitmq

# Backend (port 8080)
cd server
./gradlew bootRun

# Frontend (port 3000)
cd client
npm run dev

# Full stack (Docker)
docker compose up
```

### Required Tools
- Java 21 (Temurin)
- Node.js 20 LTS
- Docker + Docker Compose
- Gradle 8.x (via wrapper)
- npm 10+
