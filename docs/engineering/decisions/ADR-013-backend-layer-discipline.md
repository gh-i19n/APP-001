# ADR-013 (backend): Backend layer discipline — thin controllers, application service ownership, pure extraction engines

- **Date**: 2026-06-13
- **Status**: Accepted — currently in force. (Note: an unrelated *product*-strategy decision from the following day, 2026-06-14, also carries the number 013. See [`ADR-013-product-event-operating-workspace-superseded.md`](./ADR-013-product-event-operating-workspace-superseded.md) and the disambiguation note in the [decisions index](./README.md).)

## Context

Three concrete drift problems surfaced during a readiness-score bug investigation:

1. `CorporateEventPlanController` had grown to 1,047 lines and contained business logic (service-status cascade, impact-analysis orchestration) that belongs in application services.
2. `PlanImpactAnalyzer` (in `application/extraction/`) injected `EventRepository`, `ServiceRequirementRepository`, `PlanningIssueRepository`, and `PlanningDashboardSnapshotService` directly — violating the "pure engine" contract that `ProgressCalculator` and `PlanReadinessEvaluator` correctly followed.
3. `computeProjectedReadiness` inside `PlanImpactAnalyzer` implemented an ad-hoc deduction formula (flat −10 per HIGH-severity service) with no connection to `ProgressCalculator` — meaning the preview predicted one number while the real formula computed a different one.

The `intake` module was correctly structured from the start (port interfaces, swappable gateway implementations, stateless extractors). The `planning` module started the same way but drifted as complexity grew.

## Decision

1. **Controllers are HTTP translators only.** Each handler: parse input → call one application service → return DTO. Hard limits: handler body ≤ 15 lines, controller file ≤ 300 lines. Any logic beyond translation moves to a dedicated application service.
2. **Application services own all orchestration and `@Transactional` boundaries.** Named after their use case. They may inject repositories directly only when the logic is a simple fetch-delegate; for non-trivial orchestration they depend on port interfaces.
3. **`application/extraction/` classes are pure computation engines.** Zero repository injection. They receive pre-loaded domain aggregates as method arguments and return computed values. `PlanImpactAnalyzer` was to be refactored to this contract.
4. **Projection formulas must delegate to the canonical engine.** Any code that predicts readiness must compute it via `ProgressCalculator`, not implement a separate approximation.
5. **AI-backed engines follow the `intake` port/adapter model.** Port interface in `application/port/`, implementations in `infrastructure/`.

## Consequences

- `CorporateEventPlanController` had to be split — impact and change-apply endpoints move to a dedicated controller; plan-lifecycle endpoints stay in a slimmed core controller.
- `ApplyEventChangesService` and `PreviewEventImpactService` had to be extracted as application services owning the cascade logic.
- `PlanImpactAnalyzer` had to be refactored: remove repository injection, accept domain aggregates as parameters. The snapshot service fetches data and passes it in; the analyzer only computes.
- `computeProjectedReadiness` had to delegate to `ProgressCalculator` so preview and real readiness always agree.
- The `intake` module remains the reference implementation for all future subsystems.

**Current status** (verified during this audit): the controller split and the `ProgressCalculator`/`PlanReadinessEvaluator` pure-engine contract are in place in the current codebase. See [`recommendations.md`](../recommendations.md) for a note on what's since changed versus what the original `known-issues.md` entry described.

---
*Source: `.ai/memory/decisions.md`. See [`architecture/backend-architecture.md`](../architecture/backend-architecture.md) for how this rule shows up in the current codebase, including the `ProgressCalculator`/`PlanReadinessEvaluator` pure-engine examples.*
