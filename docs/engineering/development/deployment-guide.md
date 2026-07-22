# Deployment Guide

## Current status: local development only

Being direct about this rather than inventing infrastructure that doesn't exist: **Eventorch currently has no defined deployment path.** There is no `Dockerfile` for the backend or frontend, no cloud/infra configuration (Terraform, Helm, Kubernetes manifests, or a PaaS config), and no environment-specific configuration beyond local development. The only container definition in the repo is `server/compose.yaml`, which runs a local PostgreSQL instance for development — it is not a production deployment artifact.

CI is also currently disabled (`.github/workflows/ci.yml` exists but every line is commented out), so there is no automated build/test/deploy pipeline of any kind at present. See [`../recommendations.md`](../recommendations.md).

## What exists today

**Backend** — a standard Spring Boot 4 application (`server/`, Gradle Kotlin DSL, Java 21 toolchain), runnable via `./gradlew bootRun`. Configuration is externalized through Spring's standard `application.yaml` + environment-variable override pattern (e.g. `SPRING_DATASOURCE_URL`), which means it's already shaped correctly for containerization — it just hasn't been containerized yet.

**Frontend** — a Next.js application (`client/apps/eventorch-app/`) in a pnpm/Turborepo monorepo, runnable via `pnpm dev` (or `pnpm build && pnpm start` for a production build). Next.js apps are commonly deployed to Vercel or as a standalone Node server; neither path is currently configured in this repo.

**Database** — PostgreSQL 16, with a fully migration-driven schema (109 Flyway migrations). This is genuinely deployment-ready in spirit — Flyway migrations run automatically against any target database on boot, so promoting the schema to a new environment is a solved problem even though the surrounding deployment tooling isn't built yet.

## What a first production deployment would need

This is a recommendation, not a description of anything implemented:

1. **Containerize both apps.** A multi-stage `Dockerfile` for the Spring Boot backend (Gradle build stage → JRE runtime stage) and one for the Next.js frontend (standard `next build` → `next start`, or a static/edge deployment if the app's SSR needs allow it).
2. **Re-enable CI first**, before building deployment automation on top of a pipeline that doesn't run — see [`../recommendations.md`](../recommendations.md) for the highest-priority item on this list.
3. **Externalize secrets properly.** JWT signing secret, AI provider API keys (`eventorch.plan-agent.*`), and the database connection string are already read from environment/config properties in the backend — this just needs a real secrets-management story (e.g. a cloud provider's secret manager) once there's a real target environment.
4. **Decide a hosting target** (e.g. a managed container platform for the backend + Postgres, Vercel or a Node host for the frontend) — deliberately left as an open decision here rather than presumed, since it depends on constraints (cost, team familiarity, existing cloud relationships) not visible from the codebase alone.
5. **Add the missing production-hardening items** flagged in [`../recommendations.md`](../recommendations.md) before going live with real user data — notably server-side auth middleware on the Next.js dashboard and a hardened CORS policy, both currently dev-appropriate but not production-appropriate.

## Why this section is written this way

A deployment guide that describes infrastructure the project doesn't have would be misleading in a portfolio context. The honest state — a well-structured, config-externalized, migration-driven application that hasn't yet been wired to any deployment target — is itself a reasonable thing to say plainly in an interview: the application layer is production-shaped, the deployment layer is the next investment.
