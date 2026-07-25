# Deployment Guide

## Current status: containerized, deployed to Railway; CI does not yet build/push images

Both apps are now containerized: `server/Dockerfile` (multi-stage Gradle build → JRE runtime) and `client/apps/eventorch-app/Dockerfile` (multi-stage `turbo prune` → `next build` with standalone output → slim Node runtime). `compose.yaml` at the repo root runs Postgres, backend, and frontend together on one Docker network for local verification of the containerized build — see the comments in each file for how and why they're structured the way they are.

The backend is deployed to Railway today, currently via Railway's own Nixpacks auto-build rather than `server/Dockerfile` — see "Next step" below.

CI (`.github/workflows/ci.yml`) runs lint/typecheck/test/build on every push and PR to `main`, but does not build or push either Docker image — it verifies the source is correct, not that the containers built from it work. See [`../recommendations.md`](../recommendations.md).

## What exists today

**Backend** — Spring Boot 4 (`server/`, Gradle Kotlin DSL, Java 21 toolchain). Runnable locally via `./gradlew bootRun`, or containerized via `server/Dockerfile`. Configuration is externalized through Spring's standard `application.yaml` + environment-variable override pattern (e.g. `SPRING_DATASOURCE_URL`), which is what makes it possible to run the same image against any environment without rebuilding it.

**Frontend** — Next.js (`client/apps/eventorch-app/`) in a pnpm/Turborepo monorepo. Runnable locally via `pnpm dev`, or containerized via its own `Dockerfile`, which uses `turbo prune` to extract just this app and its internal workspace dependencies (`@eventorch/ui`, etc.) before installing and building — necessary because the app lives in a monorepo, not a standalone repo. `next.config.ts` sets `output: 'standalone'` so the built image ships only the traced runtime dependency graph, not the whole workspace's `node_modules`.

**Database** — PostgreSQL 16, fully migration-driven (111 Flyway migrations as of this writing). Flyway migrations run automatically against any target database on boot, so promoting the schema to a new environment is a solved problem.

## What a first production deployment still needs

1. **Point Railway (or CI) at the Dockerfiles instead of Nixpacks auto-build**, so what's deployed is exactly the image tested via `docker compose up --build` locally — currently Railway builds the backend its own way, which means the Dockerfile isn't yet the actual deployment artifact, just a locally-verified one.
2. **Build and push images from CI**, rather than only lint/typecheck/test/build — a `docker build` + registry push step (or Railway's own git-triggered build) closes the gap between "CI passed" and "the deployable artifact was actually produced."
3. **Externalize secrets properly.** JWT signing secret, AI provider API keys (`eventorch.plan-agent.*`), and the database connection string are already read from environment/config properties in the backend — this just needs a real secrets-management story (e.g. a cloud provider's secret manager) as the deployment target matures past a single Railway project.
4. **Add the missing production-hardening items** flagged in [`../recommendations.md`](../recommendations.md) before going live with real user data — notably server-side auth middleware on the Next.js dashboard and a hardened CORS policy, both currently dev-appropriate but not production-appropriate.

## Why this section is written this way

A deployment guide that describes infrastructure the project doesn't have would be misleading in a portfolio context. This section is updated as containerization and deployment actually progress, rather than describing either an aspirational end state or a stale earlier one.
