# Architectural Decision Records (ADRs)

Format:
- **Title**: [ADR-XXX] Short descriptive title
- **Date**: YYYY-MM-DD
- **Status**: Proposed | Accepted | Deprecated | Superseded
- **Context**: Problem statement
- **Options Considered**:
- **Decision**: Chosen solution + justification
- **Consequences**: Pros, cons, risks

---

- **Title**: [ADR-001] Lock fullstack persona to Java Spring Boot and React/Next.js
- **Date**: 2026-05-09
- **Status**: Accepted
- **Context**: Shared blackbox context still referenced Node/Nest backend and Vue alternatives, which conflicted with this project's actual stack.
- **Options Considered**: Keep generic fullstack baseline; update project-specific blackbox context.
- **Decision**: Fullstack work for this project is Java 21+ Spring Boot on the backend and React/TypeScript Next.js App Router on the frontend.
- **Consequences**: Future agents must not apply Node backend or Vue frontend defaults; blackbox context files now encode the project-specific stack.

- **Title**: [ADR-002] Start Plan Engine inside the event bounded context
- **Date**: 2026-05-17
- **Status**: Accepted
- **Context**: Eventorch needs planning to behave as a service-plan engine, but the current backend already has `Event`, `Service`, `ServiceDependency`, budget, risk, and blueprint review models in the `event` bounded context.
- **Options Considered**: Create a new `planning` module and persistence model; reuse the existing event/service/dependency model with an application-level generator.
- **Decision**: Backend slice 1 keeps Plan Engine inside `modules/event`, using `PlanEngineService` and a deterministic in-code `PlanTemplateCatalog` to materialize missing services/dependencies through the existing tables.
- **Consequences**: Faster delivery and no schema churn for the first slice; generation is deterministic and idempotent. A persistent template catalog can still be introduced later if tenant-customizable templates become a product requirement.
