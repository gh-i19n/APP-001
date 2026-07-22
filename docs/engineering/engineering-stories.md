# Engineering Stories

Narrative writeups of decisions and tradeoffs already made in the Eventorch codebase, reframed for a portfolio, blog post, or interview answer. Each story is grounded in real ADRs, migrations, and code — not invented after the fact. Source material: `.ai/memory/decisions.md` (the ADR log) and `.ai/memory/known-issues.md`, both internal engineering-journal files not currently exposed outside the repo.

Instead of "built the event lifecycle model," here's what actually happened.

---

## Three product strategies in a month: what changing your mind twice taught the team about scoping a domain model

Eventorch's application model went through three distinct architectural strategies in under a month, and the ADR log kept every one of them instead of quietly overwriting history.

**ADR-012** (2026-06-09) proposed a four-phase sequential model (`PLANNING → PROMOTION → EVENT_DAY → POST_EVENT`) plus a persistent "war room" Coordination view, a three-scope plugin registry (event/phase/service), and a four-perspective team-access model. It was a plausible design — plugin architectures are a reasonable answer to "how do we let different event types customize their workflow."

**ADR-013 (product)** (2026-06-14) replaced it with a `Brief → Plan → Decisions → Assigned Work → Vendor Delivery → Live Execution → Financial Closeout → Learning` operating loop, moving away from the plugin-scope model toward a capability-scoped navigation.

**ADR-014** (2026-07-09), the current model, replaced *that* after a UI inventory found the shell itself had become the problem: three separate entry points for the same Service record, two permanent 391px navigation rails duplicating the same concepts, eight mixed-abstraction top-level nav items, dead legacy routes, and internal jargon ("UoB," "Orchestration," "Coordination Handover") leaking directly into planner-facing labels. The ADR is explicit that a literal, naive implementation of the "5 stages" idea was considered and rejected too — a ~67-leaf-view proposal that "reproduces the noise with new labels."

The decision that stuck: the 5C lifecycle isn't a navigation label set, it's the *whole application model* — domain structure, state machine, and progress framework — governed by one non-negotiable rule: every business capability gets exactly one home stage and N *projections* into other stages, never a duplicate implementation. Budget's home is Coordination, but it projects a preliminary figure into Concept and event-day spend into Culmination — one number, computed once, shown in context.

**Why this is worth telling**: most portfolios show the shipped architecture and imply it was obvious from day one. This one shows the actual cost of getting scope wrong twice — real UI debt (three entry points for one record) — and the specific discipline adopted in response (one-home-stage-plus-projections) that exists *because* of that cost, not in spite of not having tried anything else first. It's a stronger interview answer than "we designed a clean domain model": it's "we designed a messy one, watched it get messier, and wrote down a hard rule to make sure it couldn't happen a third time."

---

## Migrating a live state machine without a big-bang cutover

When ADR-014 replaced the old `EventPhase`-based model with the 5C `EventStage` model, the team had a choice: rip out the old phase columns and fix every caller in one pass, or migrate incrementally.

They chose incrementally, and the code shows exactly how. `Event.currentStage()` — the new source of truth — is *derived*, computed by scanning the five `StageStatus` columns in order for the first one that isn't `COMPLETE`. It's never stored, which means there's no column that can silently disagree with the actual stage. The old `EventPhase` enum and the even older derived `EventStatus` are kept alive as one-way-synced side effects of stage transitions (`syncLegacyPhaseOnStart`, `syncLegacyPhaseOnComplete`) — nothing writes to them directly anymore, but every consumer that hasn't migrated off them yet keeps working, unaware anything changed underneath it.

**Why this is worth telling**: "how do you change a core domain model in a system with existing consumers you can't all update at once" is a real senior-engineering question, and this codebase has a concrete, inspectable answer: make the new model authoritative immediately, make the old model a computed projection of the new one, and let call sites migrate off the projection on their own schedule. No feature flags, no dual-write complexity — just one field made canonical and the rest derived from it.

---

## Swappable AI providers behind one port

`event/intake` needs an LLM to turn a raw, unstructured event brief into structured data — extract facts, classify the event type, normalize values, and (elsewhere) draft a "big idea" summary and a budget estimate. LLM vendor APIs, pricing, and reliability all change quickly, and the team didn't want that volatility touching business logic.

The interface, `CorporateEventAIPort`, describes the full contract — extraction, classification, normalization, big-idea generation, objective prioritization, budget estimation — using nested Java records for every prompt and response shape, so the port is fully self-describing without leaking any one vendor's SDK types into the domain. Four adapters implement it: Anthropic, OpenAI, DeepSeek, and a `Noop` fallback that reports itself unavailable. Each is a `@Component` gated by a single Spring config property (`eventorch.plan-agent.ai.provider`), so exactly one is active at a time and switching vendors is a deployment config change, not a code change.

There's a second, quieter decision sitting behind this one, recorded separately as **ADR-006**: AI is explicitly scoped as a *structured interpreter*, never an *execution authority* — it never mutates the database directly and never sits unsupervised in a critical write path. The port pattern is the mechanism; ADR-006 is the policy it enforces.

**Why this is worth telling**: this is "AI-era engineering" done as an architectural discipline rather than an API call bolted onto a controller — a good, concrete answer to "how would you integrate an LLM into a product you're responsible for maintaining for years," including the vendor lock-in question interviewers actually care about.

---

## One schema oversight, one clean fix: a Flyway cascade-constraint story

Migration `V107` added `concept_internal_reviews`, a table backing a new internal-reviewer gate before a concept reaches the client for approval. Its foreign key to `events(id)` didn't specify `ON DELETE CASCADE` — every other table referencing `events(id)` in the schema does, so this was a plain oversight, not a deliberate exception. The practical effect: deleting an event that had ever gone through the internal-review step would fail with a foreign-key violation instead of cleanly cascading.

The fix landed two migrations later as `V109`, not as an edit to `V107` — Flyway migrations are immutable once applied, and `CLAUDE.md` enforces that as a hard rule. `V109` is four lines of SQL (drop constraint, re-add with cascade) preceded by a comment explaining exactly what was wrong and why, referencing the existing convention it was restoring.

**Why this is worth telling**: it's a small story, and that's the point — it shows the actual day-to-day discipline of working with an append-only migration history: notice the drift from convention, write a minimal fix-forward migration, explain the "why" in the SQL comment itself so the next person doesn't have to reconstruct it from a commit message. Easy to demonstrate in an interview without hand-waving, because the whole artifact is four lines long.

---

## Extending a collaboration model to portfolio scope without breaking its own dependency graph

The existing collaboration model (`WorkItem`, `PlanningIssue`, conversations, activity feed) was built per-event — every query, every permission check, every service method assumed "which event." The next need was an organization-wide "my work" and "needs attention" view, spanning every event a planner has access to.

The naive approach — add org-wide methods directly onto `EventService` or `EventCollaborationService` — breaks immediately: `EventService` already depends on `EventCollaborationService` for lifecycle-transition side effects, so folding portfolio-level orchestration into either one risks a circular dependency the moment the new code needs to look both directions (event lookups *and* collaboration data). The actual solution was a new, deliberately separate `PortfolioWorkService` that depends on both existing services and composes their results — enriching each cross-event `WorkItem`/`PlanningIssue` with the event's name, slug, and status for portfolio-level rendering — without either existing service needing to know the portfolio view exists.

One more small, honest wrinkle: `PlanningIssue` has no `organizationId` column — only `eventId`. Rather than adding a denormalized column for one new feature, the org-wide issue query is a documented JPQL join through `Event` (`where i.eventId in (select e.id from Event e where e.organizationId = :organizationId)`). A pragmatic, explicitly-commented tradeoff rather than a schema change made under time pressure.

On the frontend, the corresponding `needs-attention-widget.tsx` doesn't just list raw signals — it folds four independent sources (stage-gate readiness, blocked-service counts, unresolved org-wide conflicts, and events starting within a 14-day window that aren't ready) into a single prioritized row per event, so a planner sees "this event needs you" once, not four separate alerts about the same event.

**Why this is worth telling**: "extend an existing bounded context without violating its own dependency rules" is exactly the kind of decision code review catches or misses depending on whether anyone thought about it — and here, the reasoning (avoid the circular dependency) is preserved in the service's own doc comment, not reconstructed after the fact. This work is currently uncommitted/in-progress, which makes it a good example of writing the narrative *while the reasoning is still fresh* rather than archaeology six months later.

---

## Lessons from a production-readiness review

A dated (2026-05-14) production-readiness pass is preserved in `.ai/memory/known-issues.md`, severity-tagged, and several findings are still open. Rather than treat this as something to hide, it's worth presenting directly — it's evidence of the kind of self-audit discipline that's rare to see documented at all, let alone left visible instead of quietly resolved and deleted from history.

Two items stand out as genuinely instructive: a `TenantFilter`-ordering bug that returned a 500 on *every* authenticated request because the tenant filter ran before JWT auth had resolved the principal — a one-line ordering mistake with a total-outage blast radius, and the kind of bug that's obvious in hindsight and easy to reintroduce without a regression test. And a `StackOverflowError` traced to a redundant `AuthenticationManager` `@Bean` definition causing JDK dynamic-proxy recursion — a Spring-specific gotcha that's genuinely hard to diagnose from the stack trace alone.

The review's still-open findings (no `@Version` optimistic locking on some `Event` counters, client-side-only route protection on the dashboard, a few endpoints missing method-level `@PreAuthorize`, hardcoded CORS) are listed with the rest of the improvement backlog in [`recommendations.md`](./recommendations.md) — the honest framing is that this is ongoing hardening work with a written paper trail, not a hidden gap.

**Why this is worth telling**: being able to say "here's a bug that took the whole API down, here's the one-line root cause, here's how we prevent it recurring" is a stronger signal of production experience than a resume line that only lists what shipped cleanly.
