# Backend Engineering Rules

> Rules for the backend / server layer. These can be copied into any
> application that follows a Hexagonal/DDD backend structure. Replace the
> placeholder package names and framework-specific constraints with your own.

## Tech constraints

- Spring Boot / Java (or the equivalent framework in use). Jackson 3
  (`tools.jackson.databind.json.JsonMapper`). Never use
  `com.fasterxml.jackson.databind.ObjectMapper`.
- `@TransactionalEventListener` methods require
  `@Transactional(propagation = REQUIRES_NEW)`.
- Never edit an applied Flyway migration — add a new versioned migration
  instead.

## Layer ownership

The backend follows a Hexagonal/DDD structure. Every layer has a strict
contract. Crossing these boundaries is treated as a bug, not a style issue.

```
interfaces/       HTTP only. Parse → delegate to one application service → map to DTO.
application/      Business logic, orchestration, transaction boundaries. No infra imports.
domain/           Pure Java. No framework annotations except @Entity / @MappedSuperclass / @Embeddable.
infrastructure/   Repos, external API clients. Never imported from domain/.
```

### Controllers (`interfaces/`)

- **One responsibility per handler**: parse the HTTP request → call exactly
  one application service method → return a mapped response DTO. Nothing else.
- **Forbidden in controllers**: repository injection, domain mutation,
  conditional business logic, loops over domain objects, any operation that
  could move to an application service.
- A handler method exceeding **15 lines** is a hard flag — extract to an
  application service immediately.
- A controller file exceeding **300 lines** is a hard flag — it owns multiple
  concerns and must be split or delegated.
- DTOs live in `interfaces/dto/`. Never expose domain entities as response
  bodies.
- Permission annotations belong on controllers, not services.

### Application services (`application/`)

- Own all business logic, transaction boundaries, and domain event publishing.
- **Forbidden**: direct imports from any `infrastructure/` package. Depend on
  port interfaces (`application/port/`) instead of repositories directly,
  unless the service is a thin façade that only fetches and delegates.
- Name after the use case: `ApplyEventChangesService`,
  `PreviewEventImpactService`, `GeneratePlanService`.
- When a use case touches multiple aggregates, the application service owns
  the full orchestration — controllers must not re-assemble partial results
  across multiple service calls.

### Subsystems and tooling components

Any class whose role is to compute, analyse, validate, generate, evaluate, or
normalise — regardless of which package it lives in — is a **subsystem
component**. This includes anything whose name ends in *Analyzer*,
*Calculator*, *Evaluator*, *Validator*, *Generator*, *Normalizer*, *Registry*,
*Handler*, *Resolver*, *Scorer*, or *Engine*. All subsystem components share
the same contract:

- Must be stateless components that accept pre-loaded domain aggregates as
  method arguments.
- **Forbidden**: repository injection in any subsystem component. Callers
  (application services) fetch data and pass it in; subsystem components only
  compute.
- Must never call other subsystems through a side-channel — compose them
  inside a dedicated application service.
- Any preview, projection, estimation, or approximation **must** delegate to
  the canonical subsystem that owns that calculation. Writing a parallel
  ad-hoc formula that can diverge from the authoritative implementation is
  forbidden.

The canonical home for these components is a dedicated `extraction/` (or
equivalent) sub-package. Classes that orchestrate (fetch, compute, persist)
belong in `application/` directly, not in `extraction/`.

### Ports & adapters

- AI-backed engines and external service clients require a port interface in
  `application/port/` and at least one implementation in `infrastructure/`.
- Apply the same pattern when adding AI- or ML-backed engines.

### Domain (`domain/`)

- No framework annotations except persistence annotations (`@Entity`,
  `@MappedSuperclass`, `@Embeddable`).
- No imports from `application/`, `infrastructure/`, or `interfaces/`.
