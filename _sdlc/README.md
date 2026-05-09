# SDLC Documentation Index

Software Development Lifecycle artifacts for the **Event Orchestrator Platform**.

## Folder Map

| Directory | Phase | Description |
|---|---|---|
| `01-discovery/` | Phase 1 — Discovery | Product vision, problem statement, stakeholders, personas, scope |
| `02-domain/` | Phase 2 — Domain Modeling | Entities, aggregates, state machines, bounded contexts, DAG definitions |
| `03-architecture/` | Phase 3 — System Architecture | System design, data flow, infrastructure, scalability, ADRs |
| `04-requirements/` | Phase 4 — Requirements Engineering | SRS, use cases, user stories, acceptance criteria |
| `05-design/` | Phase 5 — Technical Design | API specs, DB schema, sequence diagrams, event schemas, protocols |
| `06-planning/` | Phase 6 — Delivery Planning | Roadmap, sprint plan, risk register, release plan |
| `07-implementation/` | Phase 7 — Implementation Guidance | Engineering handbook, repo structure, branching strategy |
| `_security/` | Cross-cutting | Auth model, data protection, RBAC |
| `_testing/` | Cross-cutting | Test strategy, fixtures |

## Status

| Phase | Status | Last Updated |
|---|---|---|
| Phase 1 — Discovery | Complete | 2026-05-08 |
| Phase 2 — Domain | Complete | 2026-05-08 |
| Phase 3 — Architecture | Complete | 2026-05-08 |
| Phase 4 — Requirements | Complete | 2026-05-08 |
| Phase 5 — Design | Complete | 2026-05-08 |
| Phase 6 — Planning | Complete | 2026-05-08 |
| Phase 7 — Implementation | Complete | 2026-05-08 |

## Conventions

- All files use Markdown with GitHub-Flavored Markdown extensions
- Diagrams use Mermaid syntax where applicable
- Dates in ISO 8601 format (`YYYY-MM-DD`)
- Architectural Decision Records: `ADR-NNN-short-title.md` in `03-architecture/decisions/`
- One concept per file — no monolithic documents
- Numbered phases (01–07) for SDLC progression; underscore prefix for cross-cutting concerns
