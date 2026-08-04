# Approved Implementation Patterns

Catalog of patterns standardized in this project. Prefer these when implementing new features.
Flag any deviation to the Architect.

---

- **Pattern**: Canonical product goal and quarantine boundary.
  **Applies To**: All product planning, implementation, review, refactor, testing, and documentation.
  **Rule**: Read `CLAUDE.md` first and implement toward `docs/product/event-lifecycle-workspace.md` (the 5C model, ADR-014). Never use anything under `depricated/` as implementation input. Preserve obsolete or conflicting active material by moving it to `depricated/` after dependency verification; never move or edit applied Flyway migrations.
  **Date**: 2026-07-09 (doc pointer updated for ADR-014; originally 2026-06-14)

- **Pattern**: Fullstack stack is strictly Java Spring Boot backend plus React/Next.js frontend.
  **Applies To**: All blackbox fullstack/frontend/backend loops.
  **Rule**: Do not introduce Node/Nest/Fastify/Express backend guidance or Vue frontend guidance for this project.
  **Date**: 2026-05-09

- **Pattern**: Frontend API integration goes through service wrappers built on `HttpAdapter`.
  **Applies To**: Next.js pages, components, hooks, and stores.
  **Rule**: Do not call raw `fetch` or construct backend API URLs in pages/components; keep redirects aligned with real App Router paths.
  **Date**: 2026-05-09

- **Pattern**: JWT refresh tokens are persisted as hashes and rotated on use.
  **Applies To**: Authentication flows.
  **Rule**: Issued refresh tokens must be stored hashed, validated against persistence, revoked/rotated on refresh, and revocable on logout.
  **Date**: 2026-05-09

- **Pattern**: Log first and log last for every task.
  **Applies To**: Any project, any prompt, any task where work is performed.
  **Rule**: Before implementation or investigation, update shared memory/state with the prompt intent; after the work chunk is complete, update memory/state again with the outcome.
  **Date**: 2026-05-09T21:01:35+01:00

- **Pattern**: Frontend styling must use the variable/token setup.
  **Applies To**: Components, views, pages, and frontend styles.
  **Rule**: Do not introduce raw style values for UI styling; route style values through the established CSS variables/design tokens and token-backed Tailwind utilities.
  **Source**: User feedback: "remember, when creating components, views, pages etc, never use raw style values, raw values, every style values must come from the valables setup"
  **Date**: 2026-05-10T12:15:48+01:00

- **Pattern**: Do not add frontend packages without explicit approval.
  **Applies To**: All package manifests and dependency changes.
  **Rule**: Never add, install, or declare a new package dependency without the user's green light. Prefer existing project abstractions such as `@eventorch/ui`'s Icon component.
  **Source**: User correction during dashboard implementation.
  **Date**: 2026-05-12T00:38:17+01:00

- **Pattern**: `packages/ui` is the reusable frontend component source of truth.
  **Applies To**: Frontend pages, feature views, feature components, and shared UI.
  **Rule**: Before creating any component, search `packages/ui/src/components` and `packages/ui/src/lib`. Reuse or extend existing UI there; if a reusable component is missing, create it in `packages/ui` first, then consume it from the app. Feature modules may only own domain-specific composition.
  **Source**: User directive and blackbox frontend architecture update.
  **Date**: 2026-05-12T01:19:22+01:00

- **Pattern**: `@TransactionalEventListener` methods on Spring 7 must use `@Transactional(propagation = REQUIRES_NEW)` (or `NOT_SUPPORTED`) — plain `@Transactional` is rejected at startup. AFTER_COMMIT runs outside the publisher's tx so a new one is needed if the listener writes.
  **Applies To**: Any new transactional event listener (e.g. `ServiceInvitationListener`).
  **Rule**: Annotate listener methods with `@Transactional(propagation = Propagation.REQUIRES_NEW)`.
  **Date**: 2026-05-16T11:33:00+01:00

- **Pattern**: Spring Boot 4 auto-configures Jackson 3 (`tools.jackson.databind.json.JsonMapper`) as the default `ObjectMapper` bean; `com.fasterxml.jackson.databind.ObjectMapper` is NOT a bean.
  **Applies To**: Any component that needs Jackson serialization.
  **Rule**: Either inject `tools.jackson.databind.ObjectMapper`, or for tiny one-off uses build a local `JsonMapper.builder().build()`. Do NOT inject the FasterXML 2 type.
  **Date**: 2026-05-16T11:33:00+01:00

- **Pattern**: Separate frontend components by default.
  **Applies To**: Frontend pages, feature views, and component files.
  **Rule**: Do not define multiple substantial components inside a page or view file. Separate components into their own files unless explicitly instructed otherwise, or unless the local component is less than 20 lines and not reusable.
  **Source**: User correction: "always separate components unless explicitly stated, or it's less than 20 lines."
  **Date**: 2026-05-12T01:23:16+01:00

- **Pattern**: Include changed and created files after feature runs.
  **Applies To**: Fullstack, backend, frontend, bugfix, review-fix, and task loops that modify files.
  **Rule**: At the end of every feature or meaningful implementation run, list all newly created files and all changed files in the final handoff or state summary.
  **Source**: User directive to add changed/new file listing to the AI blackbox workflow.
  **Date**: 2026-05-20T17:38:09+01:00

- **Pattern**: Never edit an already-applied Flyway migration.
  **Applies To**: Backend database migrations.
  **Rule**: Once a versioned Flyway migration may have been applied to any local/shared database, preserve its bytes. Add a new versioned migration for follow-up schema changes or repair local schema history only as an explicit operator action.
  **Source**: V17 checksum mismatch during structured service model work.
  **Date**: 2026-05-25T11:16:24+01:00

- **Pattern**: All frontend components must be reusable and grounded in `@eventorch/ui`.
  **Applies To**: ALL frontend work — pages, views, feature modules, dashboards, shared components. All blackbox personas: frontend, backend, fullstack.
  **Rule** (LAW — non-negotiable):
    1. NEVER create a non-reusable, hardcoded component tightly coupled to a single view. Every component must accept props, be generic enough for reuse, and live in `packages/ui/src/components` (or `packages/ui/src/lib`) if it has no domain-specific data dependency.
    2. NEVER build a component without first checking `packages/ui/src/components` and `packages/ui/src/lib` for an existing base. All new components must compose from or extend a shadcn/ui primitive from `@eventorch/ui` — unless the user explicitly states otherwise.
    3. If any existing view is found violating either of the above rules, FLAG IT to the user before proceeding with unrelated work.
  **Source**: User directive 2026-06-05: "NEVER EVER CREATE NON REUSABLE HARDCODED COMPONENT, ALL COMPONENT MUST BE REUSABLE AND NOT TIGHTLY COUPLED TO THE VIEW. NEVER EVER CREATE COMPONENT WITHOUT USING THE PACKAGE/UI OR PACKAGE/UI/LIB COMPONENT BANK."
  **Date**: 2026-06-05T00:00:00+01:00

- **Pattern**: Backend layer contract — controllers are HTTP-only translators.
  **Applies To**: All backend controllers in `modules/*/interfaces/`.
  **Rule**: A controller handler does exactly three things: parse HTTP input, call one application service method, return a mapped DTO. No repository injection, no domain mutation, no conditional business logic. Handler > 15 lines = move logic to an application service. Controller file > 300 lines = split.
  **Date**: 2026-06-13

- **Pattern**: Application services own all business logic and transaction boundaries.
  **Applies To**: All backend business logic in `modules/*/application/`.
  **Rule**: Name after the use case (`ApplyEventChangesService`, `PreviewEventImpactService`). Mark `@Transactional` here, not in controllers. Depend on port interfaces, not JPA repos directly (for any non-trivial logic). Orchestrate full use cases — controllers must not re-assemble partial results.
  **Date**: 2026-06-13

- **Pattern**: Analytical engines in `extraction/` are pure computation components.
  **Applies To**: `ProgressCalculator`, `PlanReadinessEvaluator`, `FieldImpactRegistry`, and all future `extraction/` classes.
  **Rule**: Stateless `@Component`s only. Accept pre-loaded domain aggregates as method arguments. NEVER inject repositories. Callers fetch data; engines compute. Projection formulas must delegate to the canonical engine (ProgressCalculator), never implement ad-hoc approximations.
  **Date**: 2026-06-13

- **Pattern**: AI-backed engines use the port/adapter model from `intake/`.
  **Applies To**: Any new AI-backed planning engine.
  **Rule**: Define a port interface in `application/port/`, provide implementations in `infrastructure/`. See `CorporateEventAIPort` in `modules/event/intake/` as the canonical example. Never wire AI clients directly into application services.
  **Date**: 2026-06-13

- **Pattern**: A page or view redesign covers the complete user journey.
  **Applies To**: Every Eventorch UI/UX refactor of a page, view, workspace,
  modal journey, or major component.
  **Rule**: Do not treat the populated happy path as the whole design. Audit and
  deliberately refactor every reachable state and transition in scope,
  including prerequisites and first use, empty, loading, generating, success,
  error and retry, permissions/read-only, locked/approved, review outcomes,
  responsive behavior, and the actions that move the user between states. Use
  the standard shared state components where available and verify that controls
  appear only when they are relevant to the current state.
  **Source**: User directive during the 2026-08-04 page-by-page Concept UI/UX
  refactor.
  **Date**: 2026-08-04T11:45:48+01:00
