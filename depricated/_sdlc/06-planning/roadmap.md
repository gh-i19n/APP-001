# Roadmap & Release Plan — Event Orchestrator Platform

---

## Current Implementation Snapshot — 2026-05-18

The codebase has moved from the original task-DAG-first plan toward a planning-first service
blueprint workflow:

| Area | Current state |
|---|---|
| Foundation | Spring Boot 4 API, Next.js 16 app, PostgreSQL/Flyway, JWT auth, tenant context |
| Event planning | Event CRUD, lifecycle state machine, planning services, dependencies, budget, risks, blueprint review |
| Plan Engine | Deterministic generator that materializes missing planning services/dependencies |
| Providers | Provider catalog plus provider assignment foundations |
| Invitations | Provider invitation aggregate and logging dev gateway |
| Frontend | Prompt-first event creation, planning overview, Plan Engine generator, planning subviews |
| Local infrastructure | PostgreSQL only; Redis/RabbitMQ/WebSocket/Actuator/OTel are deferred |

The original roadmap below remains useful as product direction, but implementation planning should
prioritize the current Event → Plan Engine → Planning Services workflow before reintroducing task
DAG, real-time, or broker infrastructure.

## Plan Engine Phase Roadmap — Current Track

The active Plan Engine roadmap is scoped around making event planning assumptions durable first,
then progressively moving template and recommendation logic out of code.

| Phase | Goal | Backend scope | Frontend scope | Done when |
|---|---|---|---|---|
| Phase 1 — Event assumptions as truth | Store the planning facts the engine uses. | Persist attendee count and planning budget on `events`; expose them in event APIs and Planning Snapshot; use them when generating services. | Replace transient budget-estimate toggle with numeric planning budget; display attendee/budget from snapshot where available. | Re-running or refreshing the planner keeps the same attendee and budget assumptions. |
| Phase 2 — Event type definitions | Wrap current templates in a domain abstraction. | Introduce `EventTypeDefinition` around required services, default dependencies, readiness requirements, and default assumptions. | Show planner-facing type expectations without exposing template internals. | Event type definitions can be tested independently from plan generation. |
| Phase 3 — Service requirements and readiness rules | Make service readiness explicit per event type. | Add requirement/readiness rules for schedule, deliverables, provider assignment, and dependency satisfaction. | Show missing requirements from snapshot-backed data only. | Planner sees why a service cannot move forward without guessing from status alone. |
| Phase 4 — Recommendations | Add deterministic recommendations before AI. | Generate next actions, budget gaps, provider gaps, and dependency improvements from the snapshot. | Surface recommendations in overview and graph details. | Recommendations are reproducible and trace to snapshot facts. |
| Phase 5 — Configurable catalog | Move templates from code to data. | Persist event-type templates, service templates, dependency templates, and requirement rules with tenant-safe defaults. | Admin/configuration surfaces can edit templates. | New event types or template changes no longer require code deploys. |
| Phase 6 — Assisted planning | Layer AI over deterministic truth. | Use snapshot + definitions as bounded inputs for AI suggestions; keep persistence deterministic. | Let planners accept, edit, or reject suggestions. | AI improves setup speed without becoming the source of record. |

## MVP: 0–6 Months (Sprint 1–12)

**Goal**: DAG-based event orchestration for corporate event planners. Single event type.
Real-time dashboard. Two-person team.

### Sprint 1–2: Foundation (Weeks 1–4)

| Task | Owner | Effort |
|---|---|---|
| Project scaffolding: Spring Boot + Next.js + Docker Compose | Backend + Frontend | 3 days |
| PostgreSQL schema migration (V1) | Backend | 2 days |
| Auth module: register, login, JWT, refresh tokens | Backend | 5 days |
| Organization CRUD, user management | Backend | 3 days |
| Next.js app setup: routing, layouts, auth store, HTTP adapter | Frontend | 5 days |
| Login/register pages, auth flow | Frontend | 3 days |
| CI/CD: GitHub Actions (lint, test, build Docker images) | DevOps | 2 days |

**Sprint 1–2 Deliverable**: Users can register, create organizations, log in, see empty dashboard.

### Sprint 3–4: Event & Task CRUD (Weeks 5–8)

| Task | Owner | Effort |
|---|---|---|
| Event CRUD API (create, read, update, delete, list) | Backend | 3 days |
| Task CRUD API + Schedule entity | Backend | 3 days |
| Event lifecycle state machine | Backend | 2 days |
| Event list page + event creation form | Frontend | 3 days |
| Event dashboard (status, counters, activity feed) | Frontend | 3 days |
| Task list view + task creation form | Frontend | 3 days |
| Task detail panel + status transitions | Frontend | 3 days |

**Sprint 3–4 Deliverable**: Events with tasks. Status transitions. Basic dashboard.

### Sprint 5–6: DAG Engine (Weeks 9–12)

| Task | Owner | Effort |
|---|---|---|
| Dependency CRUD API + cycle detection | Backend | 4 days |
| READY transition propagation (FS + SS) | Backend | 3 days |
| Critical path calculation | Backend | 3 days |
| Block propagation (SOFT/HARD) | Backend | 2 days |
| Graph endpoint (nodes + edges for DAG editor) | Backend | 1 day |
| Visual DAG editor (React Flow integration) | Frontend | 5 days |
| Dependency edge creation UI (drag to connect) | Frontend | 3 days |
| Critical path highlighting | Frontend | 2 days |

**Sprint 5–6 Deliverable**: Full DAG orchestration. Visual graph editor. Critical path.

### Sprint 7–8: Resources & Actors (Weeks 13–16)

| Task | Owner | Effort |
|---|---|---|
| Resource type CRUD | Backend | 1 day |
| Resource CRUD (org-level) | Backend | 2 days |
| EventResource linking | Backend | 1 day |
| Resource assignment + conflict detection | Backend | 3 days |
| Actor CRUD (add/remove from event, role management) | Backend | 2 days |
| Task assignment (actor → task) | Backend | 1 day |
| RBAC enforcement (OWNER/EDITOR/VIEWER) | Backend | 2 days |
| Resource management UI | Frontend | 3 days |
| Actor management UI | Frontend | 2 days |
| Resource assignment UI + conflict warnings | Frontend | 2 days |

**Sprint 7–8 Deliverable**: Resources, actors, RBAC. Cross-event conflict detection.

### Sprint 9–10: Real-Time & Notifications (Weeks 17–20, Deferred)

This phase is not active in the current runtime. Reintroduce it only after the planning workflow
needs execution-mode live updates.

| Task | Owner | Effort |
|---|---|---|
| WebSocket/STOMP endpoint + topic routing | Backend | 3 days |
| Redis Pub/Sub for multi-instance fanout | Backend | 2 days |
| Notification creation engine (event listeners) | Backend | 3 days |
| Email sending worker (RabbitMQ consumer) | Backend | 2 days |
| RabbitMQ setup + queue topology | Backend | 1 day |
| WebSocket client integration (STOMP + reconnect) | Frontend | 3 days |
| Notification bell + notification list UI | Frontend | 3 days |
| Real-time dashboard updates via WebSocket | Frontend | 3 days |

**Sprint 9–10 Deliverable**: Real-time state sync. In-app + email notifications.

### Sprint 11–12: Audit, Timeline, Polish (Weeks 21–24)

| Task | Owner | Effort |
|---|---|---|
| Audit record creation (integrate into all state changes) | Backend | 2 days |
| Audit trail API (paginated, filterable) | Backend | 1 day |
| Gantt/timeline view API | Backend | 2 days |
| Audit log page UI | Frontend | 2 days |
| Timeline visualization (Gantt with dependency arrows) | Frontend | 4 days |
| At-risk overlay on tasks | Frontend | 2 days |
| Error handling, loading states, empty states audit | Frontend | 3 days |
| End-to-end testing (Playwright) | QA | 3 days |
| Performance optimization, bundle size check | Frontend | 2 days |
| Documentation: API docs, deployment guide | Docs | 2 days |

**Sprint 11–12 Deliverable**: Complete MVP. Audit trail. Timeline view. Production-ready.

---

## Growth: 6–18 Months

| Feature | Quarter |
|---|---|
| Event templates (save/load event blueprints) | Q3 |
| Vendor portal (external collaborator access) | Q3 |
| Multi-event management dashboard | Q3 |
| Budget tracking module | Q4 |
| Google Calendar + Slack integrations | Q4 |
| SSO/SAML authentication | Q4 |
| Advanced scheduling engine (constraint solving) | Q5 |
| CSV/bulk import | Q5 |
| Reporting & analytics dashboard | Q6 |
| Document management (contracts, permits) | Q6 |

---

## Scale: 18–36 Months

| Feature | Horizon |
|---|---|
| AI-assisted timeline optimization | Year 2 |
| Workflow replayability & forensics | Year 2 |
| Mobile field operations app (React Native) | Year 2 |
| White-label enterprise edition | Year 2 |
| Event sourcing + CQRS migration | Year 2 |
| Integration marketplace | Year 3 |
| Scenario planning (what-if analysis) | Year 3 |
| IoT/sensor integration for physical events | Year 3 |

---

## Release Cadence

| Phase | Frequency | Scope |
|---|---|---|
| MVP development | Weekly sprints | Feature increments |
| MVP launch | v1.0.0 | Full MVP feature set |
| Post-MVP | Bi-weekly | Bug fixes + small features |
| Growth | Monthly | Feature releases |

---

## Risk Register

| ID | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R1 | 2-person team bottleneck — illness or departure stalls progress | Medium | Critical | Full documentation, pair programming, knowledge sharing |
| R2 | DAG editor (React Flow) complexity underestimated | Medium | High | Spike in Sprint 1. Fallback: simple list-based dependency editor |
| R3 | WebSocket at scale untested with real users | Medium | Medium | Load test with 100+ concurrent connections before launch |
| R4 | Multi-tenancy data leak bug | Low | Critical | Integration test suite specifically tests tenant isolation |
| R5 | PostgreSQL performance under 500+ node DAGs | Low | Medium | Benchmark early. Query plan analysis. Add graph DB read replica if needed. |
| R6 | User adoption — planners find DAG concept confusing | Medium | High | UX research. Template-based quick start. Progressive disclosure. |
| R7 | Scope creep — temptation to add features during MVP | High | Medium | Ruthless P0/P1/P2 prioritization. "Will this ship the MVP?" filter. |
