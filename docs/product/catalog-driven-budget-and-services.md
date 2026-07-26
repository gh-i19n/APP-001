# Catalog-driven budget and services

**Status:** Accepted design, not yet implemented
**Date:** 2026-07-26
**Supersedes:** ADR-007 Slice 5 (`PlanProposalService` — AI plan synthesis)

---

## The problem

Eventorch currently invents the same event twice, in two vocabularies that
never meet.

**Vocabulary 1 — the budget estimate.** The AI is handed the brief scope and
asked to produce cost lines. It returns free text: "Venue Rental",
"Production and AV", "Catering", "Transport", "Staffing", "Broadcast and
Streaming", "Demo Infrastructure". Nothing constrains these names.

**Vocabulary 2 — the service catalog.** A deterministic catalog of external
services: "Venue Hire", "AV Production", "Catering Service", "Hotel
Accommodation", "Ground Transport Provider", "Speaker Bureau & Management".

The two are stitched together afterwards, and the seam is visible to planners:

- A budget line labelled **Catering** reports that it funds *"Catering
  Service, Hotel Accommodation, Ground Transport Provider"* — hotel rooms
  paid for out of a catering line, because the line was named by a model that
  had never heard of the catalog.
- The Master Plan and the Budget page describe the same work with different
  words, so neither can be trusted as the reference.
- A planner opening a service cannot tell which budget line is the correct one
  to fund it from, because line names carry no relationship to services.

The root cause is not any single bug. It is that **the budget line and the
service are two independent inventions of the same fact.**

## The decision

> **A budget line *is* an external catalog service. One line, one service.**
>
> **A workstream is a grouping of services — it is not itself a budget-bearing
> thing.**

The catalog becomes the single vocabulary for scope, services, and money. The
AI's job changes from *generation* to *selection and estimation against a
fixed vocabulary* — the most reliable shape of LLM task, and the same
constraint pattern already proven in this codebase by the schema-enforced
`capabilityType` enum and the deterministic contingency floor.

### Why this works for corporate events specifically

Corporate events draw from a stable pool of *kinds* of things — venues, AV,
catering, registration, transport, staffing — even though any given event uses
only some of them, at wildly differing scale. That is what makes a closed
vocabulary viable: the catalog does not need to predict which services an event
will use, only to contain them.

The vocabulary is fixed. **Which entries a given event draws from it is not** —
that is decided per brief, from the UOB (§1). A fixed vocabulary is not the
same thing as a fixed plan, and this design deliberately takes the first
without the second.

This would not hold for arbitrary consumer events, and the design should not
be extended to them without revisiting this assumption.

## Internal versus external services

The catalog already distinguishes external services as a first-class concept
(`externalService(...)`, 31 definitions today). This design makes that
distinction load-bearing:

| | External service | Internal service |
|---|---|---|
| What it is | A purchased capability | Collaborative work the team performs |
| Budget line | **Yes — 1:1** | **None, ever** |
| Estimate | Appears, with an amount | Never appears |
| Carries | Vendor, quotes, invoices, commitments | Owner, tasks, readiness |

Internal work is **not cost**. Modelling a planner's own coordination effort as
a budget line would fabricate spend against labour the organisation already
employs. Internal and external describe the **work**, not the lane and not the
person — the same planner may own an internal service full of tasks *and*
manage the operation of an external service.

Consequence: a lane may legitimately hold **no budget at all** if all its work
is internal. Where a lane's work is genuinely purchased (agency crew, for
example) that is an *external* service the catalog should define, and its
absence is a catalog gap the escape hatch below will surface.

**Out of scope for this design:** how internal services are structured,
owned, and tracked. Today that work is represented as workstream
responsibilities. A richer internal-service model — one that carries tasks and
an owner the way external services do — is deferred. This design must not
block it: the only requirement here is that **internal work never reaches the
budget estimate.**

## How it works

### 1. Selection — the UOB decides, scope first

**There is no mandatory service baseline.** Every external service on a plan is
there because something in the Understanding of the Brief put it there.

The AI is given the complete UOB — all of its sections, with `scope`
(inclusions, exclusions, deliverables) as the foundation and the remaining
sections as corroborating detail — plus the catalog of external services for
that event type. It returns the services this event actually needs, each with a
rationale **citing the UOB section that justifies it**.

It selects from the catalog. It does not invent services.

#### Why the previous condition system is being retired

The catalog's existing `ServiceCondition` gates (`MULTI_DAY`,
`MENTIONS_TRANSPORT`, `LARGE_AUDIENCE`, `MENTIONS_SPEAKERS`, …) are removed
from the selection path. Two reasons, both structural:

**They read the wrong part of the UOB.** `mentionsAny(...)` searches exactly
three things: clarification-question text, assumption text, and the audience
profile. `scope` is not among them. So `MENTIONS_TRANSPORT` fires when the word
"shuttle" appears in a question the model asked *because it did not know
something*, and stays silent when `scope.inclusions` says "Ground
transportation for 450 delegates." Meanwhile the UOB carries dedicated
structured sections named `transportAndLogistics`, `accommodation`, `catering`,
`avProductionAndTechnology`, and `complianceAndGovernance` — none of which the
conditions consult. The signal was always there; the gate was reading noise
beside it.

**A floor can only add, never subtract.** `venue` sits in the unconditional
baseline, so a fully virtual company town hall generates a "Venue Hire" service
and a venue budget line. No condition can express *"this event has no venue."*
That is not a tuning problem — it is the shape of the mechanism.

A floor also makes every plan open with the same 9 services regardless of
brief, which is the opposite of the tailoring this design exists to produce.

#### Determinism, stated honestly

Selection is **bounded, not deterministic.** The vocabulary is closed — output
is always catalog services — but two runs against the same UOB may select
different subsets. This is acceptable because the estimate is **persisted**:
selection happens once and becomes a stored fact, and regeneration is a
deliberate planner action already governed by non-destructive merge (§5). Run
to run variance is therefore only ever visible at a moment the planner chose.

Bounded, reviewed, and persisted is the guarantee. Reproducibility is not
claimed.

#### Coverage check — the replacement safety net

Dropping the floor removes the one thing that caught silent omission, so the
check is inverted rather than deleted:

> **A UOB section that carries real content but produced no service is
> surfaced for planner review.**

If `accommodation` describes a room block and nothing accommodation-shaped was
selected, that is flagged. This catches omissions without inventing anything,
works in the direction a floor structurally could not, and reuses the review
surface the escape hatch (§3) already introduces rather than adding a new
concept.

#### Workstreams follow services — with one exception

A service-bearing lane appears only when services were selected into it. A lane
is a grouping; an empty grouping is noise.

The exception is the four lanes that carry **no external services by design** —
Commercial & Supplier Management, Stakeholder Governance, Crew & Staffing, and
Closeout & Reconciliation. These are pure internal accountability, and every
event genuinely needs procurement, governance, crew, and closeout. They persist
regardless of selection, because they are not groupings of services — they are
work in their own right.

So the floor moves off services, where it produced generic plans, and onto
internal lanes, where it is correct.

### 2. Estimation

For each selected external service, the AI produces an estimated amount and a
rationale grounded in the brief's own factors (location, attendance, duration,
programme), exactly as today. What changes is that every line now carries the
catalog service slug it estimates, rather than a free-text label.

The contingency floor (`ContingencyCalculator`) continues to apply unchanged.

### 3. Uncatalogued scope — the escape hatch

Scope the catalog cannot represent is the one way this design can fail
silently, and silent failure here means **under-costing an event**. A wrong
total is more dangerous than an ugly one.

Unmatched scope therefore lands in an explicit, itemised **"Uncatalogued
scope"** holding line. Each item carries the AI's suggested name and amount,
and the planner must resolve every one before the estimate can be accepted:

- **Add as a service** — give it a workstream and a cost heading, and it
  becomes a service for this event with a budget line of its own, or
- **Promote to catalog** — add it to the event type's catalog for all future
  events. *(Deferred past MVP — see the delivery slices.)*

There is deliberately no "fund it from a service already on the estimate"
option. That was offered until 2026-07-26 and it was a category error: the item
*is* scope, scope becomes a service, and a service gets its own budget line.
Interpretation Services is not AV Production. Merging the two erased the
second service's identity — and cost the money outright, because the merged
line borrowed the target's slug as its import reference and was then skipped as
an already-imported duplicate of that target's own line. Observed live on a
real estimate: CN¥900,000 of resolved scope never reached the budget while the
UI reported "All estimate lines imported".

Money is never lost, the gap is loud rather than silent, and the catalog
improves over time from real briefs rather than from guesswork. The promotion
path is what turns "the catalog doesn't cover this" from a recurring defect
into a one-time correction.

**Acceptance gate:** an estimate with unresolved uncatalogued items cannot be
accepted, and therefore cannot reach the client approval package.

### 4. Import into the operational budget

Importing an accepted estimate creates, per external service, **one budget line
and one service, linked, atomically**. There is no separate naming step and no
opportunity for the two to diverge.

Because the line and the service are created together and the service's lane is
known, the control-account rule (`assertSameControlAccount`) is satisfied by
construction — a cross-lane funding link becomes structurally impossible rather
than something to be validated and rejected.

### 5. Regeneration

Regenerating an estimate changes the service set, which may affect a plan
already in flight. Regeneration must follow the same **non-destructive merge**
discipline already established on this branch for plan regeneration: planner
edits, deletions, and links survive; only genuinely new content is added, and
removals are surfaced for decision rather than applied silently.

## What this replaces

ADR-007 Slice 5 proposed `PlanProposalService`: the AI synthesises the plan
body and Java validates it against the catalog. This design takes the opposite
position — **the catalog is authoritative and the AI maps onto it.**

Slice 5's answer to "the plan must handle any brief" was *let the AI invent
what's missing*, which is the precise mechanism that produced free-text budget
lines matching nothing. This design's answer is *make the catalog complete, and
make gaps loud* — via the escape hatch and its promotion path.

The trade is deliberate: less creative flexibility, in exchange for
consistency, reproducibility, auditability, and testability. A planner can be
shown *why* a service is on the plan. For a professional planning tool, that is
the better trade.

## Consequences

**Good:**
- One vocabulary. The Budget page, Master Plan, and service pages describe the
  same work in the same words.
- The budget↔service link problem dissolves rather than being validated.
- The AI operates on a constrained, testable contract.
- Updating an event type's services updates estimates, budgets, and plans
  coherently from one place.

**Costs and risks:**
- **Catalog completeness becomes load-bearing.** The catalog currently defines
  42 distinct external services across all corporate subtypes: 9 previously
  unconditional, 6 previously condition-gated, and 27 subtype-specific. Under
  this design all 42 become *available* to any event of the matching type and
  none are automatic. That is a more credible starting vocabulary than it first
  appears, but it is authored rather than observed: it will need real
  investment informed by actual briefs, and the escape hatch is what makes that
  investment demand-driven instead of speculative.
- **Selection quality is now the whole game.** With the floor gone, a service
  the AI fails to select simply is not on the plan. The coverage check (§1) and
  the planner's review of the estimate are the two things standing between a
  missed selection and an under-scoped event. Both must be real, not
  decorative.
- **The escape hatch must not become a dumping ground.** If planners routinely
  resolve everything as "one-off", the catalog never improves and consistency
  is lost by another route. Worth measuring: the rate of one-off versus
  promote decisions is the health metric for this design.
- **Estimate timing.** The service set is effectively decided at estimate time
  (Concept), while services materialise in Coordination. This matches ADR-007's
  framing of the Concept→Coordination transition as a materialisation event,
  but makes estimate regeneration a higher-stakes operation.

## Open questions

1. **One-off services and the catalog contract.** A plan-local service is by
   definition outside the catalog. What is its lane, and what capability
   heading does its money roll up under? Proposal: the planner must assign both
   at acceptance time, so a one-off is never less structured than a catalog
   service — only less reusable.
2. **Promotion scope.** Does promoting to the catalog affect only the current
   event type, or all corporate events? Proposal: event type, since the design
   rests on "the event type determines its own services".
3. **Existing plans.** Plans already generated under the old model have
   free-text budget lines. They should be left alone rather than migrated —
   but the Budget page will show two shapes until they age out.

## Delivery slices

Each slice is independently shippable and reviewable.

1. **Estimate speaks catalog.** The estimate schema requires a catalog service
   slug per line, and selection moves to the UOB: the AI receives the full
   Understanding with `scope` as the foundation, plus the catalog, and returns
   services with a rationale citing the section that justifies each. The
   `ServiceCondition` gates leave the selection path. No UI change beyond
   labels.
2. **Uncatalogued scope holding line** plus the acceptance gate. Map and
   one-off resolutions only.
3. **Coverage check** — populated UOB sections that produced no service are
   surfaced on the same review surface as §3's unresolved items.
4. **Promotion to catalog** as the third resolution path. **DEFERRED past MVP
   (2026-07-26).** It needs a persisted catalog extension, tenant scoping, slug
   collision handling, and — the real blocker — an answer to open question 2,
   which is a governance question this design never settled: who approves a
   promotion, and does it bind one event type or every corporate event? Letting
   planners write freely into a shared vocabulary with no approval model would
   recreate the inconsistency this ADR exists to remove, only with more steps.
   Until then the catalog is curated by hand, and the accumulated
   `uncatalogued` items are the evidence of what to add — demand-driven
   curation without the governance surface.
5. **Atomic import** — **DONE (2026-07-26)**, with one deliberate reading of
   "atomic". Generation no longer selects: `budgetScopedCatalog` reads the whole
   catalog and keeps only the services a budget line names, so the estimate's
   decision is the only decision. The four internal lanes persist
   unconditionally — verified as exactly the service-less lanes across all 19
   corporate subtypes. Resolved uncatalogued scope now imports as real budget
   lines, closing a leak where the estimate counted money the budget omitted.

   What was *not* done is co-creating the `ServiceRequirement` row inside the
   import. Services materialise in Coordination (ADR-007); creating them during
   a Concept-stage import would move that boundary. Atomicity is instead
   achieved by identity — line, service, and estimate share one catalog slug, so
   the link is exact rather than inferred, and a cross-lane funding link is
   structurally impossible. That was the property §4 was after; co-creation was
   one way to get it, not the only one.
6. **Regeneration merge** brought in line with the non-destructive discipline.

Slices 1 and 2 together already remove the reported defects; 3–6 complete the
model.

**Retirement note — done 2026-07-26.** `ServiceCondition`, `ENTRY_CONDITIONS`,
`resolvedWorkstreams(...)`, `ServiceDefinition.condition`, and the
`mentionsAny`/`isMultiDay`/`largeAudience` predicates went dead once slice 5
removed the second selection pass. They are quarantined under
`depricated/server/.../catalog/` per CLAUDE.md — the enum with its original
path, the removed methods reproduced in `RETIRED-condition-based-selection.md`
with the reasoning — rather than left as an unused parallel selection mechanism
that could quietly be reinstated. `EventPlanningCatalog` now exposes exactly one
view of the catalog, so there is no filtered variant for a caller to reach for.

The six services those conditions gated remain in the active catalog under the
name `CONDITIONAL_ENTRIES`, now ungated; the constant keeps its name only
because it still identifies the entries shared across all corporate subtypes.
