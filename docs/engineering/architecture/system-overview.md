# System Overview

Eventorch is a multi-tenant SaaS platform for planning and running real-world corporate events, built as a hexagonal/DDD Spring Boot backend paired with a Next.js App Router frontend. This document is the system-level entry point; see [`backend-architecture.md`](./backend-architecture.md) and [`frontend-architecture.md`](./frontend-architecture.md) for the layer-by-layer detail.

The canonical product model — the "5C" event lifecycle (`Concept → Coordination → Control → Culmination → Closeout`) — is specified in [`docs/product/event-lifecycle-workspace.md`](../../product/event-lifecycle-workspace.md) ([ADR-014](../decisions/ADR-014-5c-lifecycle-application-model.md)). This document covers the *engineering* architecture that implements it.

## The shape of the system

```
┌─────────────────────────────┐        ┌──────────────────────────────────┐
│  Next.js App Router          │        │  Spring Boot (hexagonal/DDD)      │
│  client/apps/eventorch-app   │  REST  │  server/.../modules/              │
│                               │◄──────►│                                    │
│  app/**/page.tsx (thin)      │  JWT   │  event/planning   (core, 359 files)│
│  → _views/ (page bodies)     │        │  event/intake      (AI ingestion)  │
│  → services/ (HttpAdapter)   │        │  identity           (org/users)    │
│  → hooks (React Query)       │        │  invitation      (client/vendor)   │
│                               │        │  providermgmt        (vendors)     │
│  @eventorch/ui (shared)      │        │                                    │
└─────────────────────────────┘        └──────────────┬─────────────────────┘
                                                        │
                                              ┌─────────▼─────────┐
                                              │  PostgreSQL         │
                                              │  109 Flyway         │
                                              │  migrations          │
                                              └───────────────────┘
```

## Why this architecture is worth discussing in an interview

- **The layering rules are enforced with concrete, checkable thresholds** (15-line handlers, 300-line controllers, zero repository injection in engines — see [ADR-013-backend](../decisions/ADR-013-backend-layer-discipline.md)) rather than vague guidance — and the project tracks its own violations as named debt instead of pretending they don't exist.
- **The AI integration is a textbook port/adapter**, not a special case bolted onto a service — swapping or removing an LLM vendor never touches domain code. See [ADR-006](../decisions/ADR-006-ai-as-interpreter-not-authority.md) for the policy this enforces.
- **The 5C migration is a real "change the model without breaking existing consumers" story**, complete with an explicit derived-and-synced compatibility layer — a pattern senior engineers are expected to have opinions about.
- **The frontend's data layer has zero raw `fetch()` calls outside its two legitimate BFF boundary points**, and a centralized, typed query-key registry — discipline that's easy to state as a principle and hard to actually hold across a large app.
- **The product model itself went through three documented rewrites** ([ADR-007](../decisions/ADR-007-phase-context-split-superseded.md) → [ADR-012](../decisions/ADR-012-lifecycle-plugin-team-superseded.md) → [ADR-013-product](../decisions/ADR-013-product-event-operating-workspace-superseded.md) → [ADR-014](../decisions/ADR-014-5c-lifecycle-application-model.md)) before landing on the current one, and every one of those decisions is preserved, not silently overwritten. See the full [decisions index](../decisions/README.md).

## Where to go next

- [`backend-architecture.md`](./backend-architecture.md) — bounded contexts, layering rules, subsystem engines, ports & adapters, authorization, migrations.
- [`frontend-architecture.md`](./frontend-architecture.md) — App Router structure, the service/hook/query-key data pipeline, `@eventorch/ui` discipline.
- [`../decisions/README.md`](../decisions/README.md) — the real ADR history behind these decisions.
- [`../workflows/`](../workflows/) — workflow-by-workflow breakdown of what's actually built.
- [`../engineering-stories.md`](../engineering-stories.md) — narrative writeups suitable for a portfolio or interview.
