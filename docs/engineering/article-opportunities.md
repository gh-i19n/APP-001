# Technical Article Opportunities

Every article idea below is grounded in something that actually exists in the Eventorch codebase — no generic tutorials. Each names the real files, ADRs, or migrations it would draw from. Ranked roughly by how strong a signal it sends for a senior full-stack SaaS role.

---

## 1. Migrating a Live State Machine Without a Big-Bang Cutover

**Why it's interesting.** Most "state machine" articles design one from scratch. This one is about changing a state machine that's already in production, with existing consumers you can't all update simultaneously — a much more common, much less written-about problem.

**Engineering concepts.** Derived vs. stored state, domain-driven aggregate design, backward-compatible schema migration, invariant enforcement inside entities.

**Target audience.** Backend engineers, tech leads evaluating migration strategy.

**Difficulty level.** Intermediate-advanced.

**Possible structure.**
1. The problem: `EventPhase` (4 phases) needed to become `EventStage` (5 stages) without breaking every existing caller at once.
2. The naive approach (rip and replace) and why it wasn't chosen.
3. The actual approach: make the new model authoritative immediately (`Event.currentStage()`, derived not stored), keep the old model alive as a one-way-synced projection (`syncLegacyPhaseOnStart`/`syncLegacyPhaseOnComplete`).
4. Why "derived, never stored" eliminates a whole bug class.
5. What it would take to finally retire the legacy columns, and why that's a separate, lower-stakes step.

---

## 2. Three Product Strategies in a Month: A Real ADR History

**Why it's interesting.** Almost nobody publishes their *rejected* architecture decisions. This one can, because the project actually kept them: [ADR-007](./decisions/ADR-007-phase-context-split-superseded.md) → [ADR-012](./decisions/ADR-012-lifecycle-plugin-team-superseded.md) → [ADR-013-product](./decisions/ADR-013-product-event-operating-workspace-superseded.md) → [ADR-014](./decisions/ADR-014-5c-lifecycle-application-model.md), each replacing the last, each with its context and reasoning preserved.

**Engineering concepts.** ADR discipline, domain modeling iteration, product/engineering alignment, recognizing when a plausible design is still the wrong one.

**Target audience.** Engineering managers, staff/senior engineers, anyone hiring for architectural judgment.

**Difficulty level.** Intermediate (conceptual, not code-heavy).

**Possible structure.**
1. Why most teams don't have this article to write (decisions get overwritten, not superseded-and-kept).
2. Strategy 1 (ADR-007): sequential phases, split by service-lifecycle concern — reasonable, but coordination isn't actually sequential in real planning.
3. Strategy 2 (ADR-012): a plugin-registry model with a persistent "war room" — clever, but a UI inventory later found it produced duplicate entry points and rail duplication.
4. Strategy 3 (ADR-013-product): a capability-scoped operating loop — better, but still noisy in practice.
5. Strategy 4 (ADR-014): the 5C lifecycle as the whole application model, with the one-rule discipline (one home stage + projections) that the first three lacked.
6. The meta-lesson: the fourth attempt worked not because it was smarter, but because it had three real, inventoried failure modes to design against.

---

## 3. Swappable AI Providers Behind One Port: Designing for LLM Vendor Churn

**Why it's interesting.** Most "AI integration" content is a raw SDK call in a route handler. This is what it looks like when a team explicitly decides AI should never be a single point of failure or a security boundary, and builds the seams to make that true — see [ADR-006](./decisions/ADR-006-ai-as-interpreter-not-authority.md).

**Engineering concepts.** Ports & adapters, `@ConditionalOnProperty`-based bean selection, null-object pattern, typed prompt/response contracts.

**Target audience.** Backend/platform engineers integrating LLMs into production systems.

**Difficulty level.** Intermediate.

**Possible structure.**
1. The constraint: brief-parsing needs an LLM, but vendor pricing/reliability/quality all shift fast, and this shouldn't be a rewrite every time.
2. `CorporateEventAIPort`'s method contract and why every prompt/response is a nested record, not a vendor SDK type.
3. Four adapters, one config property — walk through `AnthropicCorporateEventGateway`'s `@ConditionalOnProperty` gating.
4. `NoopCorporateEventGateway` as both a safe default and a free test seam.
5. The policy layer: ADR-006's "structured interpreter, not execution authority" rule, and how the port's method signatures (returning typed drafts, never performing writes) enforce it structurally rather than by convention alone.

---

## 4. Designing Authorization for a Multi-Tenant SaaS Without Row-Level Security

**Why it's interesting.** RLS is the "obvious" answer to multi-tenancy that a lot of teams don't actually use, for real reasons (portability, complexity, ORM friction). This is a working example of the alternative: application-enforced tenancy plus layered RBAC, done carefully.

**Engineering concepts.** JWT claims-based tenancy, `TenantFilter`/`TenantContext`, method-level `@PreAuthorize`, resolve-then-check authorization, role-to-permission mapping.

**Target audience.** Backend engineers building B2B SaaS products.

**Difficulty level.** Advanced.

**Possible structure.**
1. Why RLS wasn't the default choice here (or: what the tradeoff actually is, argued honestly).
2. `TenantFilter` and why it must run *after* JWT auth resolves the principal — including the real production incident where getting this ordering wrong 500'd every request (see [`engineering-stories.md`](./engineering-stories.md)).
3. The three-layer check inside `EventPermissions`: tenancy → org-claim override → per-event RBAC.
4. The `canUpdateWorkItem`-style "owner exception" pattern layered on top of role-based access.
5. Honest gaps: hardcoded CORS, a few endpoints still missing method-level `@PreAuthorize` — see [`recommendations.md`](./recommendations.md).

---

## 5. Extending a Bounded Context Without Breaking Its Own Dependency Graph

**Why it's interesting.** "How do you add a feature that spans two existing services without creating a circular dependency" is a real, common design problem with no canned answer — and this codebase has a live, in-progress example ([`workflows/portfolio-collaboration.md`](./workflows/portfolio-collaboration.md)).

**Engineering concepts.** Dependency graph management, read-model composition across aggregates, pragmatic JPQL joins vs. schema changes.

**Target audience.** Backend/API engineers, especially those working in service-oriented or modular-monolith systems.

**Difficulty level.** Intermediate-advanced.

**Possible structure.**
1. The existing shape: `EventService` depends on `EventCollaborationService` for lifecycle side effects.
2. The new requirement: an org-wide view spanning both event lookup and collaboration data.
3. Why the "obvious" fix (add methods to one of the two existing services) breaks the dependency graph.
4. The actual fix: `PortfolioWorkService` as a third, composing service.
5. The `PlanningIssue`-has-no-`organizationId` wrinkle, and the argument for a documented JPQL-join workaround over an immediate schema change.
6. When this tradeoff should be revisited (flagged directly in [`recommendations.md`](./recommendations.md)).

---

## 6. What a Production-Readiness Review Actually Finds

**Why it's interesting.** Most engineers only ever see the sanitized, "we passed" version of a readiness review. This one can show real, severity-tagged findings and what happened next — including two root-caused outage-class bugs (a `TenantFilter` ordering bug that 500'd every request, and a `StackOverflowError` from a duplicate `AuthenticationManager` bean).

**Engineering concepts.** Production-readiness auditing, root-cause analysis, technical debt triage and prioritization.

**Target audience.** Anyone hiring for production/operational experience — this is a strong "have you actually run something in production" signal.

**Difficulty level.** Beginner-friendly narrative, intermediate technical content.

**Possible structure.**
1. Why the review happened and what it covered.
2. Two real bugs, told as mini-postmortems: filter ordering, and the Spring bean recursion.
3. What's fixed vs. still open, told honestly with severity tags (see [`recommendations.md`](./recommendations.md)).
4. The meta-point: a written, dated, still-referenced readiness review is itself a practice worth adopting, independent of what it found.

---

## Notes

- None of these have been written. This is a prioritized menu, not a commitment.
- Articles 1, 2, and 4 are the strongest standalone signal for a senior full-stack role — they don't require the reader to know Eventorch as a product, only to care about the engineering problem.
- See [`roadmap.md`](./roadmap.md) for suggested sequencing against the August–December timeline.
