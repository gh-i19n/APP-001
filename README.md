# Eventorch

Eventorch is a multi-tenant SaaS platform for planning and running corporate events — from an initial brief through client approval, vendor coordination, live event-day execution, and financial closeout. It's designed around the real actors involved in event planning: internal planners, client stakeholders, and external vendors, each with their own scoped view of the same underlying event.

The application is organized around a single lifecycle model — the **5C framework**:

```
Concept → Coordination → Control → Culmination → Closeout
```

Every business capability (budget, workstreams, vendor services, risk, approvals) has one home stage in that lifecycle and projects into the others rather than being duplicated per stage. The full model is specified in [`docs/product/event-lifecycle-workspace.md`](docs/product/event-lifecycle-workspace.md).

## Tech stack

**Backend** — Java 21, Spring Boot, Hibernate/JPA, PostgreSQL, Flyway, Gradle (Kotlin DSL). Hexagonal/DDD architecture: `interfaces/` → `application/` → `domain/` → `infrastructure/` per bounded context.

**Frontend** — Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, React Query. Managed as a pnpm/Turborepo monorepo (`client/apps/eventorch-app`, shared UI in `client/packages/ui`).

## Repository layout

```
server/                 Spring Boot backend (Java 21, hexagonal/DDD)
client/
  apps/eventorch-app/    Next.js frontend
  packages/ui/            Shared @eventorch/ui component library
docs/
  product/                 Canonical product strategy (5C lifecycle model)
  engineering/              Engineering documentation (see below)
depricated/               Quarantined, superseded code — not a source of truth
```

## Local setup

**Backend**
```bash
docker compose up -d postgres # Postgres on localhost:5433 (see compose.yaml)
cd server
./gradlew bootRun             # Spring Boot on its configured port
```

**Frontend**
```bash
cd client
pnpm install
pnpm dev                      # Turbo dev across apps/eventorch-app and packages/ui
```

Requires Node ≥20 and pnpm 10.4.1 (pinned via `packageManager` in `client/package.json`).

### Seed a complete local planning flow

With the local database running, start a development backend with outbound
email disabled, then create a detailed event from Concept through Coordination:

```bash
cd server
./gradlew bootRun --args='--server.port=18081 --eventorch.email.provider=noop'
# In another terminal, from the repository root:
API_BASE=http://localhost:18081 ./server/scripts/seed-concept-ready-event.sh "Development Demo Event"
```

The script creates demo planner accounts, a complete brief and approved
Concept, advances the event into Coordination, and seeds delivery packages,
budgets, service engagements, deliverables, and assigned package tasks. It also
ensures there are at least ten registered supplier profiles in each supported
category, then prepares a draft AV RFP with one supplier shortlisted. The RFP
is not issued, so the script does not invite vendors or send supplier emails.
All ten package plans are submitted for Lead Planner review; supplier terms
remain in the service procurement workflow and do not block plan submission.
The client approval step uses a reserved `example.com` address by default;
set `CLIENT_APPROVER_EMAIL` only when you intentionally want a real recipient.
If a run stops partway through, set `SEED_EVENT_ID` to the ID it printed and
run the same command again to finish that event.

This does not flush the database or remove unrelated records. It creates a new
event unless `SEED_EVENT_ID` is set. Demo planner and supplier accounts use the
local password `0000000000` by default. Override it with `DEFAULT_PASSWORD` and
`SUPPLIER_PASSWORD` when needed. The script requires `curl`, `jq`, `docker` or
host `psql`, plus the local API and database to be available.

## Live supplier discovery

Eventorch can search live Geoapify Places listings without
creating provider records. Copy `server/.env.example` to `server/.env` (or set
the same deployment environment variables) and configure:

- `GEOAPIFY_API_KEY` — create a Geoapify project and use a restricted
  server-side Places API key.
- `VENDOR_DISCOVERY_TIMEOUT_SECONDS` — defaults to `5`.

The endpoint is `GET /api/vendors/search`. It accepts a supplier category,
location text (or `lat` and `lng`), radius, and optional keyword. External
results are attributed and remain discovery-only; they are not saved as
Eventorch providers.

Text locations are resolved to a Geoapify `place_id`, then searched inside that
administrative boundary. Coordinate searches use the requested circular radius.

## Running the full stack in Docker

`./gradlew bootRun` and `pnpm dev` above remain the fastest way to develop day-to-day (hot reload, debugger attachment). `compose.yaml` at the repo root also builds and runs the backend and frontend as containers, alongside Postgres, from `server/Dockerfile` and `client/apps/eventorch-app/Dockerfile` — useful for confirming the containerized, production-shaped build actually works before pushing:

```bash
docker compose up --build      # backend on :8080, frontend on :3003, Postgres on :5433
```

See the comments in `compose.yaml` and each `Dockerfile` for how the build is structured and why.

## Documentation

- [`docs/product/event-lifecycle-workspace.md`](docs/product/event-lifecycle-workspace.md) — the canonical product strategy and 5C lifecycle model
- [`docs/engineering/`](docs/engineering/README.md) — architecture deep-dives, a workflow catalog, a curated ADR history, engineering narratives, and a prioritized improvement backlog

## Project conventions

`CLAUDE.md` / `AGENTS.md` at the repo root define the binding engineering rules for this codebase — layering contracts, component architecture, styling discipline, and the quarantine policy for superseded code under `depricated/`. Read them before contributing.
