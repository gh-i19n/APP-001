# Backend Architecture

See [`system-overview.md`](./system-overview.md) for the top-level picture. This document covers the backend (`server/src/main/java/org/i19n/eventorch/`) in detail.

## Hexagonal/DDD, strictly enforced

The backend is organized into bounded contexts under `modules/`, each following a strict four-layer contract:

```
interfaces/       HTTP only. Parse request → call one application service → map to DTO.
application/      Business logic, orchestration, transaction boundaries. No infra imports.
domain/           Pure Java. No Spring annotations except @Entity / @MappedSuperclass / @Embeddable.
infrastructure/   JPA repos, external API clients. Never imported from domain/.
```

This isn't aspirational — it's enforced as a hard rule in `CLAUDE.md` and codified in [ADR-013-backend](../decisions/ADR-013-backend-layer-discipline.md) (controller handlers over 15 lines, controller files over 300 lines, and any subsystem component injecting a repository are treated as bugs, not style issues). The project's own `known-issues.md` tracked real violations as technical debt rather than hiding them — see [`recommendations.md`](../recommendations.md) for current status.

## Bounded contexts

| Module | Role | Size |
|---|---|---|
| `event/planning` | The core domain — plan, budget, workstreams, services, risks, approvals, collaboration | 359 files — by far the richest module |
| `event/intake` | AI-assisted brief ingestion and understanding | 44 files |
| `identity` | Organizations, users, memberships, notification preferences | 42 files |
| `invitation` | Client/vendor/team invitation and portal access | 40 files |
| `providermgmt` | Vendor/provider directory | 25 files |

`event/planning` and `event/intake` are grouped under a shared `event/` namespace but remain independently layered contexts — `event/intake` owns AI-driven brief parsing and hands off a structured understanding to `event/planning`, which owns everything downstream (the plan itself, coordination, execution, closeout).

## Subsystem components: stateless engines, not services

Any class that computes, analyzes, validates, or scores something — named `*Analyzer`, `*Calculator`, `*Evaluator`, `*Validator`, `*Generator`, `*Normalizer`, `*Registry`, `*Handler`, or `*Resolver` — is treated as a distinct architectural category: a stateless `@Component` that takes pre-loaded domain aggregates as method arguments and never injects a repository. Callers (application services) fetch data and pass it in; the engine only computes. This keeps business-critical calculations pure, unit-testable without mocking a database, and reusable across "preview" and "commit" code paths without risk of divergence.

Two examples anchor the whole system:

- **`ProgressCalculator`** (`event/planning/application/extraction/catalog/`) — a pure, dependency-free weighted-rollup engine. It scores a single service's progress from its `ServiceRequirementStatus` (0–100, with a 5-factor 20-points-each "definition completeness" rubric), then rolls services up into workstream and plan-level progress using priority weighting (`CRITICAL`=4 down to `LOW`=1). It also exposes a variant, `planProgressWithStatusOverrides`, that accepts an in-memory status-override map — enabling "what if I mark this service ready?" previews without touching the database.
- **`PlanReadinessEvaluator`** (`event/planning/application/extraction/`) — the gate that decides whether a plan is ready to leave Concept and enter Coordination. It evaluates six readiness groups (plan foundation, service scope, accountability, operational control, risk & decisions, commercial baseline), each producing blocker- or warning-severity checks, and rolls them into `NOT_READY` / `READY_WITH_GAPS` / `READY_FOR_COORDINATION`.

Both are `@Component`s with zero constructor dependencies — everything they need arrives as method arguments. `CLAUDE.md` codifies a rule directly motivated by this pattern: any preview, projection, or estimate must delegate to the canonical engine that owns that calculation rather than reimplementing an ad-hoc formula that can drift out of sync — this was literally the trigger for [ADR-013-backend](../decisions/ADR-013-backend-layer-discipline.md).

## Ports & adapters: the AI gateway pattern

`event/intake` needs to call out to an LLM to parse a raw event brief into structured data, and the team wanted the ability to switch providers (or run with none, e.g. in tests) without touching business logic. The solution is a single port interface, `CorporateEventAIPort` (`event/intake/application/extraction/port/`):

```java
public interface CorporateEventAIPort {
    String providerName();
    boolean available();
    BriefExtractionResult extract(ExtractionPrompt prompt);
    CorporateEventClassification classify(ClassificationPrompt prompt);
    CorporateEventNormalization normalize(NormalizationPrompt prompt);
    BigIdea generateBigIdea(BigIdeaPrompt prompt);
    ObjectivePriorityDraft generateObjectivePriorities(ObjectivePrioritiesPrompt prompt);
    BudgetEstimateDraft estimateBudget(BudgetEstimatePrompt prompt);
    // prompt/response shapes are nested records — the port is fully self-describing
}
```

Four adapters implement it in `event/intake/infrastructure/`, each a `@Component` gated by `@ConditionalOnProperty(name = "eventorch.plan-agent.ai.provider", havingValue = "...")`:

- `AnthropicCorporateEventGateway`
- `OpenAICorporateEventGateway`
- `DeepSeekCorporateEventGateway`
- `NoopCorporateEventGateway` — a null-object default, doubling as both a safe fallback when no provider is configured and an implicit test seam

Switching LLM vendors is a one-line config change, not a code change — a textbook application of the ports-and-adapters pattern to a genuinely volatile dependency. The same "Gateway" naming convention recurs for every other external-system integration in the codebase (`MessagingGateway`, `EmailDeliveryGateway`/`ResendEmailGateway`, `LocalDiskFileStorageGateway`) — one consistent idiom for "this talks to the outside world," always behind a port.

This pattern directly implements the policy set in [ADR-006](../decisions/ADR-006-ai-as-interpreter-not-authority.md): AI is a structured interpreter, never an execution authority. It never mutates the database directly and never sits unsupervised in a critical write path.

## Authorization: two-layer, resolve-then-check

Every event-scoped endpoint is guarded by `@PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'READ')")` (or `'EDIT_PLAN'`, etc.), backed by `EventPermissions` (`event/planning/application/`, bean name `eventPerms`). The check composes three layers, cheapest-and-most-restrictive first:

1. **Tenancy isolation** — the caller must have an `ACTIVE` membership in the organization named by their JWT. A stale `EventTeamMember` row must never outlive a revoked org membership, so this check runs first and unconditionally.
2. **Org-level claim override** — a caller holding the `EVENTS_MANAGE_ALL` org claim is granted everything, no per-event lookup needed.
3. **Per-event RBAC** — otherwise, the caller's `EventTeamMember` row supplies an `EventRole` (`LEAD_PLANNER`, `WORKSTREAM_LEAD`, `SERVICE_OWNER`, `COLLABORATOR`), each mapped to an `EnumSet<EventPermission>` (`APPROVE_PLAN`, `MANAGE_TEAM`, `EDIT_PLAN`, `POST_TO_FEED`, `COMMENT`, `READ`).

`EventPermissions` also exposes bespoke checks that layer a fourth rule on top — `canUpdateWorkItem`, `canResolvePlanningIssue`, `canDecideConceptReview` each grant access if the caller is the assignee/reviewer *or* holds `EDIT_PLAN`, encoding "you can always act on the thing assigned to you" as a distinct authorization idiom from role-based access.

The `{eventId}` path variable itself accepts either a UUID or a human-readable slug (`canByEventIdOrSlug`), resolved once and shared across the permission check and the controller's data lookup.

## The 5C lifecycle as a live state-machine migration

`Event` (`event/planning/domain/model/`) is the aggregate root, and it currently tracks lifecycle state three different ways simultaneously — a real, in-progress migration rather than a clean-slate design. See [ADR-014](../decisions/ADR-014-5c-lifecycle-application-model.md) for the decision; here's how it shows up in code:

- **`EventStage`** (`CONCEPT, COORDINATION, CONTROL, CULMINATION, CLOSEOUT`) with a `StageStatus` (`NOT_STARTED / IN_PROGRESS / READY_FOR_GATE / COMPLETE`) per stage, stored as five separate columns. This is the source of truth. `Event.currentStage()` is *derived* — it's computed by scanning stages in order for the first one not `COMPLETE` — never stored directly, which rules out an entire class of "stage column disagrees with reality" bugs.
- **`EventPhase`** (`PLANNING, PROMOTION, COORDINATION, EVENT_DAY, POST_EVENT`), a legacy enum from an earlier product model ([ADR-012](../decisions/ADR-012-lifecycle-plugin-team-superseded.md)), kept one-way-synced from stage transitions purely for backward compatibility with code that hasn't migrated off it yet.
- **A derived legacy `EventStatus`** (`PLANNING/COORDINATION/EXECUTION/COMPLETED`), also kept in sync, used for existing list-filtering and routing logic.

This is a genuinely useful pattern to point to in an interview: rather than a big-bang cutover, the new model became the source of truth immediately, while the old model was kept alive as a *derived, synced projection* until every consumer migrates. Nothing writes to the legacy fields directly; they're computed side effects of stage transitions.

Two more domain rules worth naming: `conceptLockedAt` implements a baseline-lock pattern (once a client approves the concept, the Understanding-of-Brief becomes read-only until an explicit, reasoned reopen — enforced via `isConceptLocked()`), and `isGraphLocked()` similarly freezes the structural dependency graph once coordination begins. Both are simple nullable-timestamp/derived-boolean patterns doing real business-rule enforcement without extra state machinery.

## Database & migrations

PostgreSQL via Flyway, 109 sequential migrations (`V1` through `V109`) at the time of writing, with a consistent, self-documented convention: every table with a foreign key to `events(id)` cascades on delete. When that convention was missed once — `V107` created `concept_internal_reviews` without `ON DELETE CASCADE` — the fix landed two migrations later as `V109`, a small, explicitly-commented, fix-forward correction rather than an edit to the already-applied `V107`:

```sql
-- V107 created concept_internal_reviews.event_id referencing events(id)
-- without ON DELETE CASCADE — every other table referencing events(id) in
-- this schema cascades ... so this was an oversight, not a deliberate
-- exception. Without it, deleting an event that ever went through the
-- Concept Approval internal-review step fails with a foreign key violation.

ALTER TABLE concept_internal_reviews DROP CONSTRAINT concept_internal_reviews_event_id_fkey;
ALTER TABLE concept_internal_reviews
    ADD CONSTRAINT concept_internal_reviews_event_id_fkey
    FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE;
```

Flyway migrations are treated as immutable once applied — `CLAUDE.md` forbids editing an applied migration under any circumstance, which is exactly why the fix is a new migration, not an amendment to `V107`.

---
See [`../workflows/`](../workflows/) for how these pieces combine into end-to-end workflows, and [`../recommendations.md`](../recommendations.md) for known gaps.
