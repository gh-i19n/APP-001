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

- **Title**: [ADR-003] Store Plan Engine assumptions on the Event aggregate
- **Date**: 2026-05-20
- **Status**: Accepted
- **Context**: Plan generation used attendee count and budget as transient request inputs, which made the planner UI and snapshot lose the assumptions after refresh.
- **Options Considered**: Keep assumptions request-only; create a separate planning-assumptions table; add nullable planning fields to `events`.
- **Decision**: Store canonical Plan Engine assumptions as nullable `attendee_count` and `planning_budget` fields on `events`, and expose them through event APIs plus the Planning Snapshot.
- **Consequences**: Phase 1 avoids extra tables and keeps assumptions close to the event plan. Future configurable templates can still move richer assumption sets into dedicated definitions if tenant-specific planning rules require it.

- **Title**: [ADR-004] Wrap Plan Engine templates in Event Type Definitions
- **Date**: 2026-05-20
- **Status**: Accepted
- **Context**: Plan Engine templates were deterministic but exposed only as raw service and dependency lists, making event-type planning expectations hard to test or show to planners.
- **Options Considered**: Keep templates as raw catalog methods; move templates directly to persistence; introduce an application-level definition abstraction first.
- **Decision**: Introduce `EventTypeDefinition` as the application-level source for required services, default dependencies, default assumptions, and planner-facing readiness expectations. Keep persistence for a later configurable catalog phase.
- **Consequences**: Plan generation now consumes event type definitions, and Planning Snapshot can expose planner-facing expectations without leaking internal template structure. Phase 5 can still replace the in-code catalog with tenant-safe persisted definitions.

- **Title**: [ADR-005] Evaluate service readiness through explicit definition rules
- **Date**: 2026-05-20
- **Status**: Accepted
- **Context**: Service readiness was inferred from status plus hardcoded snapshot checks, so planners could not see every missing requirement as first-class snapshot data.
- **Options Considered**: Keep hardcoded snapshot checks; move readiness fully to database rules; add explicit rule definitions to the in-code event type definition layer.
- **Decision**: Add `ServiceReadinessRequirement` rules to `EventTypeDefinition` and evaluate each service against those rules in Planning Snapshot. Expose each requirement's status, missing message, and action through the snapshot contract.
- **Consequences**: The planner UI can show missing requirements from authoritative snapshot data. The same rule abstraction can later move into the configurable catalog without changing the frontend contract shape.

- **Title**: [ADR-006] Treat Plan Agent AI as structured interpreter, not execution authority
- **Date**: 2026-05-22
- **Status**: Accepted
- **Context**: Regex-first Plan Agent extraction created repeated false negatives and false positives for natural language intake, while free-form AI output could not safely control application actions.
- **Options Considered**: Continue expanding Java regex extraction; let AI directly drive event creation; introduce a structured AI interpretation contract with backend validation.
- **Decision**: Plan Agent now asks AI for a typed `PlanAgentInterpretation` containing intent, extracted fields, confidence, ambiguities, and suggested next action. Java remains authoritative for field validation, draft merging, missing-field readiness, service templates, and execution. Existing deterministic extraction is retained as fallback.
- **Consequences**: The architecture can handle natural language more flexibly without letting AI mutate application state directly. Future RAG or fine-tuning can improve the interpreter contract without changing the public Plan Agent API.
