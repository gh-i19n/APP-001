# Budget-Driven Workstream Generation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Coordination workstream/service generation derive from the
planner's actual imported `BudgetLine` records instead of independently
re-deriving from the approved estimate document, so the workstreams a
planner sees are the ones their budget actually funds — with the static
catalog surviving only as a manual supplementary picker, and internal-only
(no-external-service) workstreams still catalog-seeded as today.

**Architecture:** `CorporatePlanGenerationService.budgetScopedWorkstreams`
currently treats the approved *estimate document* as a soft "reactivation"
signal layered on top of a UOB-resolved static catalog. This conflates two
distinct things that must stay separate: the AI-generated cost **estimate**
approved inside Concept (`BudgetEstimate`/`BudgetEstimateVersion`), and the
operational **shared budget** (`EventBudget`/`BudgetLine`) that only exists
once a planner runs `BudgetEstimateBridgeService.
seedLinesFromApprovedEstimate` — the real "Import as budget lines" action,
itself gated on `event.isConceptLocked()`. Generation must gate on the
*imported* `BudgetLine` rows, not the estimate directly — a planner can
accept an estimate and never import it, or edit/add/remove lines after
import so the two diverge. `budgetScopedWorkstreams` becomes a hard gate: a
catalog service is only generated if a real, persisted `BudgetLine`
(queried via the existing `BudgetService.getBudget(eventId)`) matches it by
`capabilityType` (reusing the existing exhaustive
`capabilityMatchesCategory` switch) or by text-overlap fallback. A
workstream survives generation only if it ends up with ≥1 budget-backed
service OR ≥1 static catalog responsibility (the internal-only exemption).
If zero budget lines exist yet, `proposeCoordinationPlan`/
`commitCoordinationPlan` throw an explicit `IllegalStateException` telling
the planner to import the budget first — mirroring the existing
`!event.isConceptLocked()` gate already in both methods — rather than
silently generating a near-empty Master Plan. Every generated
`ServiceRequirement` gets its real `budgetLineId` FK set at creation time —
no more synthetic `"estimate-line-N"` IDs that can't resolve to an actual
row (this exact synthetic-ID problem is visible today in the existing tests
`approvedHospitalityTravelEstimateActivatesTravelServices` and
`approvedRfpEstimateEnrichesEventTechnology`, which assert
`getBudgetLineIdsJson()).contains("estimate-line-1")` without ever calling
the import bridge — those assertions describe the bug, not the fix; Task 2
updates them). No schema migration is needed: `BudgetLine.capabilityType`,
`ServiceRequirement.budgetLineId`, `Workstream` all already have the
columns required.

**Tech Stack:** Spring Boot 4 / Java 21, JPA/Hibernate, Jackson 3
(`tools.jackson.databind.json.JsonMapper`), JUnit 5 + Mockito, H2 for tests.

## Global Constraints

- Never use `com.fasterxml.jackson.databind.ObjectMapper` — this codebase
  uses `tools.jackson.databind.json.JsonMapper` exclusively.
- `application/` classes must not import `infrastructure/` directly except
  through ports, unless the class is a thin fetch-delegate façade (existing
  precedent: `CorporatePlanGenerationService` already depends directly on
  `BudgetEstimateService`, another `application/` service — this plan follows
  the same precedent for `BudgetService`).
- Every new/modified method needs a short learner-oriented comment (WHAT +
  WHY, plain language first) per `CLAUDE.md`'s Code Comments rule — this repo
  overrides the default "no comments" behavior.
- Never edit an applied Flyway migration. This plan needs none, but if a
  gap is found during implementation, add a new versioned migration.
- Verify locally before every commit: backend `./gradlew check`; frontend
  `pnpm run lint && pnpm run typecheck && pnpm run test && pnpm run build`
  (only if a task touches frontend files).
- Commit in logical, reviewable units — one logical change per commit,
  `type(scope): imperative summary` format with a body explaining *why*.
- Per current session rules: never `git push` or open a PR without asking
  first in that specific turn: no prior approval carries forward. Never add
  `Co-Authored-By` or assistant bylines to commits/PRs in this repository.

---

## Context for every task below

All file paths are relative to
`/home/i19n/Documents/development/APP-001/server/src/main/java/org/i19n/eventorch/modules/event/planning/`
unless stated otherwise. Test paths are the same but under
`.../server/src/test/java/org/i19n/eventorch/modules/event/planning/`.

Key existing types the plan reuses (do not redefine these):

- `BudgetService.getBudget(UUID eventId)` → `BudgetWithLines(EventBudget
  budget, List<BudgetLine> lines)` (`application/BudgetService.java:78-86`).
- `BudgetLine` (`domain/planning/BudgetLine.java`): has `id` (via
  `BaseEntity`), `label`, `capabilityType` (`EventCapability`),
  `allocatedAmount`, `notes`. Its `workstreamId` column exists but stays
  unused by this plan (services are the link point, not workstreams).
- `ServiceRequirement.budgetLineId` (`domain/planning/ServiceRequirement.
  java:142`): single `UUID` FK, currently only ever written by
  `BudgetService.linkService` (manual planner action).
- `CorporatePlanGenerationService.capabilityMatchesCategory(EventCapability,
  ServiceCategory)` (line ~1940): exhaustive switch, already covers every
  `EventCapability` value. Reused unchanged.
- `CorporatePlanGenerationService.textSignalsMatchService(BudgetScopeSignal,
  EventCatalogEntry)` (line ~1974): token-overlap fallback matcher. Reused
  but retargeted to accept `BudgetLine` instead of `BudgetScopeSignal` (Task
  2 wraps this).
- `EventCatalogEntry(slug, workstreamSlug, displayName, category, ...)`
  (`application/extraction/catalog/EventCatalogEntry.java`).
- `WorkstreamDefinition(slug, displayName, description, defaultOwnerRole,
  defaultPriority, responsibilities, services)` (`application/extraction/
  catalog/WorkstreamDefinition.java`).
- `BudgetEstimateBridgeService.seedLinesFromApprovedEstimate(String
  eventIdOrSlug)` → `SeedResult(int imported, int skipped, BudgetService.
  BudgetWithLines budget)` (`application/BudgetEstimateBridgeService.
  java:65`). **This is the real "Import as budget lines" action** — the
  only production code path that turns an approved `BudgetEstimate` into
  real `BudgetLine` rows. It requires `budgetEstimateService.
  approvedDocument(eventId)` to exist (planner has accepted the estimate)
  AND `event.isConceptLocked()` (client has approved the concept) — see
  lines 67-78 of that file for the exact two guard clauses.

**Test fixture reality check (read before writing any test in this plan):**
`GeneratePlanConceptApprovalGateTest` already has real, working helpers —
`seedPlan(normalization)`, `seedApprovedBudgetEstimate(plan, lines)`,
`estimateLine(label, scopeReference, capability, amount)`, and
`lockCurrentConcept(eventId)` (all defined at the bottom of that file, see
lines 609-724). `seedApprovedBudgetEstimate` creates an **approved
estimate** (`BudgetEstimate`/`BudgetEstimateVersion`) — it does **not**
create any `BudgetLine`. Every test in this plan that needs a real budget
line MUST additionally autowire `BudgetEstimateBridgeService` and call
`budgetEstimateBridgeService.seedLinesFromApprovedEstimate(plan.
getEventId().toString())` after `lockCurrentConcept(...)` and
`seedApprovedBudgetEstimate(...)` — calling `budgetService.addLine(...)`
directly in a test does not represent the real "imported from the approved
estimate" flow this plan is about (it represents a *manually planner-typed*
budget line, a different, also-legitimate case, but not the one under
test). The correct fixture sequence, in order, is:

```java
CorporateEventPlan plan = seedPlan(normalization);
lockCurrentConcept(plan.getEventId());
seedApprovedBudgetEstimate(plan, List.of(
        estimateLine("Venue and facilities", "Main venue hire",
                EventCapability.VENUE_AND_PRODUCTION, "450000")));
budgetEstimateBridgeService.seedLinesFromApprovedEstimate(plan.getEventId().toString());
// Only now does a real, persisted BudgetLine exist for generation to gate on.
```

**Existing tests this plan will break and must fix, not just tolerate**
(found by grepping this test file for `seedApprovedBudgetEstimate` before
writing this plan): `approvedRfpEstimateEnrichesEventTechnology` (~line
420-455), `approvedHospitalityTravelEstimateActivatesTravelServices` (~line
463-486), and `approvedCommercialEstimateDoesNotGenerateBudgetWorkstreamServices`
(~line 493-...) all currently call `seedApprovedBudgetEstimate(...)` then
`service.generatePlan(...)` directly, **without** calling the import
bridge, and assert `getBudgetLineIdsJson()).contains("estimate-line-1")` —
a synthetic ID that was never resolvable to a real row even before this
plan. Task 2 must update all three to call the import bridge first and
assert on the real `getBudgetLineId()` UUID instead of the synthetic JSON
string. Do not leave these three tests passing against the old,
estimate-only behavior — that would mean the fix isn't actually gating
generation on the real budget.

---

### Task 1: Add a budget-line lookup helper to `CorporatePlanGenerationService`

**Files:**
- Modify: `application/CorporatePlanGenerationService.java`
- Test: `server/src/test/java/org/i19n/eventorch/modules/event/planning/application/GeneratePlanConceptApprovalGateTest.java`

**Interfaces:**
- Consumes: `BudgetService.getBudget(UUID eventId)` → `BudgetService.
  BudgetWithLines`, `BudgetLine.getCapabilityType()`, `BudgetLine.getId()`,
  `BudgetLine.getLabel()`, `BudgetLine.getNotes()`.
- Produces: `private List<BudgetLine> approvedBudgetLines(CorporateEventPlan
  plan)` — later tasks depend on this exact name/signature.

This task adds the field/constructor wiring and the lookup helper, without
changing generation behavior yet (so it is safely testable in isolation).

- [ ] **Step 1: Add the `BudgetService` dependency**

`CorporatePlanGenerationService` already has `budgetEstimateService` as a
field (line 78). Add a sibling field directly below it:

```java
private final BudgetEstimateService budgetEstimateService;
private final BudgetService budgetService;
```

Add the import:

```java
import org.i19n.eventorch.modules.event.planning.application.BudgetService;
```

This is a `@RequiredArgsConstructor`-driven class (Lombok generates the
constructor from `final` fields) — check the class-level annotation is
still `@RequiredArgsConstructor` (it is, as of the current file) so no
constructor code needs to change by hand.

- [ ] **Step 2: No standalone test for this step**

Every other private helper in this class (`approvedBudgetScopeSignals`,
`budgetScopedWorkstreams`, `capabilityMatchesCategory`) is exercised only
indirectly through the public `proposeCoordinationPlan(planId)`/
`commitCoordinationPlan(planId)` entry points — this file's established
convention is integration-style tests against the public surface, not
direct private-method tests, and there is no existing test-only-visibility
hook to reuse. Follow that convention: `approvedBudgetLines` gets its
correctness proven by Task 2's tests, which exercise it transitively
through `proposeCoordinationPlan`. Do not add a production-only
test-access wrapper — that would be a new pattern this file doesn't use
anywhere else.

Add `@Autowired private BudgetEstimateBridgeService budgetEstimateBridgeService;`
to the test class's field list now (near the existing `@Autowired private
BudgetEstimateRepository budgetEstimateRepository;` at line 68) — Task 2's
tests need it, and this is the natural place to add the field since it's
part of this task's "wire up the dependencies" scope.

- [ ] **Step 3: Implement `approvedBudgetLines`**

Add this method near `approvedBudgetScopeSignals` (line ~1862), which it
will eventually replace as the decision source (Task 2 wires it in;
`approvedBudgetScopeSignals` stays for `budgetStructureFromSignals`, which
still legitimately reads the estimate document for display purposes, not
generation gating):

```java
/**
 * Reads the planner's actual imported budget lines for this event — the
 * real, persisted BudgetLine rows created by "Import as budget lines" on
 * the Budget page, not a re-derivation of the approved estimate document.
 * Workstream/service generation must gate on what the planner actually
 * has budget for, not on the estimate the budget was originally seeded
 * from — the two can diverge once a planner edits, adds, or removes lines
 * after import.
 */
private List<BudgetLine> approvedBudgetLines(CorporateEventPlan plan) {
    if (plan == null || plan.getEventId() == null) {
        return List.of();
    }
    return budgetService.getBudget(plan.getEventId()).lines();
}
```

- [ ] **Step 4: Compile**

Run: `cd server && ./gradlew compileJava compileTestJava --console=plain`
Expected: BUILD SUCCESSFUL (this task adds unused-but-compiling code; the
"unused private method" is expected until Task 2 wires it in — Java does
not error on that, only some linters warn, and this codebase's checkstyle/
similar config should be checked if the build fails here for that reason;
if it does, proceed to Task 2 in the same commit instead of committing
Task 1 alone).

- [ ] **Step 5: Commit**

```bash
cd /home/i19n/Documents/development/APP-001
git add server/src/main/java/org/i19n/eventorch/modules/event/planning/application/CorporatePlanGenerationService.java
git commit -m "$(cat <<'EOF'
refactor(planning): add real budget-line lookup for generation

CorporatePlanGenerationService.approvedBudgetScopeSignals re-derives
synthetic signals from the approved estimate document, disconnected from
whatever BudgetLine rows the planner actually imported/edited afterward.
Adds approvedBudgetLines(plan), reading the real persisted budget via the
existing BudgetService.getBudget(eventId) - the queryable source generation
should gate on. Not yet wired into generation; that's the next change.
EOF
)"
```

---

### Task 2: Gate service generation on real budget lines instead of estimate signals

**Files:**
- Modify: `application/CorporatePlanGenerationService.java`
- Test: `server/src/test/java/org/i19n/eventorch/modules/event/planning/application/GeneratePlanConceptApprovalGateTest.java`

**Interfaces:**
- Consumes: `approvedBudgetLines(plan)` from Task 1; existing
  `capabilityMatchesCategory(EventCapability, ServiceCategory)`; existing
  `EventCatalogEntry`, `WorkstreamDefinition`, `ServiceDefinition`.
- Produces: `private List<BudgetLine> budgetLinesForService(EventCatalogEntry
  entry, List<BudgetLine> budgetLines)` (replaces `budgetSignalsForService`
  as the decision-path matcher; `budgetSignalsForService` stays for
  `budgetStructureFromSignals`'s display purpose). Modified
  `budgetScopedWorkstreams` signature: takes `List<BudgetLine>` instead of
  `List<BudgetScopeSignal>` as its third parameter. Later tasks (3, 4) rely
  on this new signature and on `budgetLinesForService` returning real
  `BudgetLine` objects (not synthetic signals) so their `getId()` is a real
  FK-able UUID.

This is the core behavior change: internal-only workstreams (no external
service, only responsibilities) are exempted from the budget-line
requirement — this task must prove that exemption in its test, matching the
user's explicit decision that responsibility-only lanes (Commercial &
Supplier Management, Stakeholder Governance) stay catalog-seeded. This task
also implements the user's explicit decision that generation must **block
entirely** (not silently produce a sparse plan) when the Concept is locked
but no budget has been imported yet — mirroring the existing
`!event.isConceptLocked()` gate already in `proposeCoordinationPlan`/
`commitCoordinationPlan`.

- [ ] **Step 1: Write the failing tests — using the real import-bridge fixture chain**

Add to `GeneratePlanConceptApprovalGateTest.java`. These use the file's
**real** existing helpers (`seedPlan`, `lockCurrentConcept`,
`seedApprovedBudgetEstimate`, `estimateLine`) plus the newly-autowired
`budgetEstimateBridgeService` (added in Task 1 Step 2) to go through the
actual "Import as budget lines" production code path — not a hand-built
`BudgetLine`, and not the estimate alone:

```java
@Test
void generationBlocksWhenConceptIsLockedButNoBudgetHasBeenImportedYet() {
    CorporateEventPlan plan = seedPlan(CorporateEventNormalization.empty());
    seedApprovedBudgetEstimate(plan, List.of(
            estimateLine("Venue and facilities", "Main venue hire",
                    EventCapability.VENUE_AND_PRODUCTION, "450000")));
    lockCurrentConcept(plan.getEventId());
    // Deliberately NOT calling budgetEstimateBridgeService.seedLinesFromApprovedEstimate:
    // the estimate is approved, but the planner has not imported it into the
    // shared budget yet.

    assertThatThrownBy(() -> service.proposeCoordinationPlan(plan.getId()))
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("budget");
}

@Test
void serviceGenerationRequiresARealImportedBudgetLineNotJustAnApprovedEstimate() {
    CorporateEventPlan plan = seedPlan(CorporateEventNormalization.empty());
    seedApprovedBudgetEstimate(plan, List.of(
            estimateLine("Venue and facilities", "Main venue hire",
                    EventCapability.VENUE_AND_PRODUCTION, "450000")));
    lockCurrentConcept(plan.getEventId());
    budgetEstimateBridgeService.seedLinesFromApprovedEstimate(plan.getEventId().toString());

    var proposal = service.proposeCoordinationPlan(plan.getId());

    assertThat(proposal.effectiveServices())
            .anySatisfy(s -> assertThat(s.workstreamId()).isEqualTo("venue-and-space"));
}

@Test
void internalOnlyWorkstreamsSurviveGenerationWithoutAnyBudgetLine() {
    CorporateEventPlan plan = seedPlan(CorporateEventNormalization.empty());
    seedApprovedBudgetEstimate(plan, List.of(
            // At least one line is required to pass the "budget imported" gate
            // from the previous test - this line intentionally does not match
            // Commercial & Supplier Management's capability, proving that
            // workstream's survival is NOT due to this unrelated line.
            estimateLine("Venue and facilities", "Main venue hire",
                    EventCapability.VENUE_AND_PRODUCTION, "450000")));
    lockCurrentConcept(plan.getEventId());
    budgetEstimateBridgeService.seedLinesFromApprovedEstimate(plan.getEventId().toString());

    service.commitCoordinationPlan(plan.getId());

    // Commercial & Supplier Management has responsibilities but zero
    // external services in the catalog - it must still be generated even
    // with no budget line matching its own capability, because it's the
    // internal-responsibility exemption, not a budget-matching outcome.
    assertThat(service.getWorkstreams(plan.getId()))
            .anySatisfy(workstream ->
                    assertThat(workstream.getWorkstreamCode())
                            .isEqualTo("commercial-supplier-management"));
}
```

Before writing these, run `grep -n "private CorporateEventPlan seedPlan\|private void lockCurrentConcept\|private void seedApprovedBudgetEstimate\|private BudgetEstimateDraft.EstimateLine estimateLine" server/src/test/java/org/i19n/eventorch/modules/event/planning/application/GeneratePlanConceptApprovalGateTest.java`
to confirm these four helpers still have exactly these signatures at
implementation time (this plan was written against the file as of the
"Coordination workstream generation" branch merge — confirm nothing shifted
before relying on the signatures verbatim).

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd server && ./gradlew test --tests '*GeneratePlanConceptApprovalGateTest' --console=plain`
Expected: `generationBlocksWhenConceptIsLockedButNoBudgetHasBeenImportedYet`
FAILS (no such gate exists yet — generation currently proceeds).
`serviceGenerationRequiresARealImportedBudgetLineNotJustAnApprovedEstimate`
currently PASSES for the wrong reason (UOB evidence alone already generates
this service, not the budget import) — this is expected and will be
re-verified for the *right* reason after Step 3. `internalOnlyWorkstreamsSurviveGenerationWithoutAnyBudgetLine`
should already PASS (current code already keeps responsibility-only
workstreams) — if it doesn't, that's useful information: it means the
exemption needs explicit handling in Step 3, not just a side-effect.

- [ ] **Step 3: Add `budgetLinesForService` and retarget `budgetScopedWorkstreams`**

Add near `budgetSignalsForService` (line ~1922) — do not delete
`budgetSignalsForService`, it is still used by `budgetStructureFromSignals`
for the proposal's display-only budget spine:

```java
/**
 * Finds real, persisted budget lines that fund a catalog service. This is
 * the hard gate for whether a service (and transitively its workstream)
 * gets generated - capability-to-category alignment is the primary match,
 * with text overlap as a fallback for lines whose label doesn't classify
 * cleanly. Unlike budgetSignalsForService, this matches against actual
 * BudgetLine rows so the result's ID can be written as a real
 * ServiceRequirement.budgetLineId foreign key.
 */
private List<BudgetLine> budgetLinesForService(
        EventCatalogEntry entry,
        List<BudgetLine> budgetLines) {
    if (budgetLines == null || budgetLines.isEmpty()) {
        return List.of();
    }
    return budgetLines.stream()
            .filter(line -> capabilityMatchesCategory(line.getCapabilityType(), entry.category())
                    || textSignalsMatchServiceByLabel(line.getLabel(), entry))
            .limit(3)
            .toList();
}

/**
 * Text-overlap fallback shared by both the estimate-signal matcher and the
 * real-budget-line matcher - factored out so the matching heuristic stays
 * in exactly one place regardless of which source (signal or line) is
 * being matched.
 */
private boolean textSignalsMatchServiceByLabel(String label, EventCatalogEntry entry) {
    if (label == null || label.isBlank()) {
        return false;
    }
    Set<String> signalTokens = tokens(label);
    if (signalTokens.isEmpty()) {
        return false;
    }
    Set<String> serviceTokens = tokens(entry.displayName());
    signalTokens.retainAll(serviceTokens);
    return !signalTokens.isEmpty();
}
```

Check `textSignalsMatchService`'s existing body (line ~1974) for its exact
`tokens(...)` helper call and serviceTokens construction — mirror it
exactly rather than guessing, then refactor `textSignalsMatchService` itself
to delegate to `textSignalsMatchServiceByLabel(signal.searchText(), entry)`
so the token logic isn't duplicated.

Now retarget `budgetScopedWorkstreams` (line 1525) — change its third
parameter type and the survival rule:

```java
/**
 * Decides which catalog workstreams and services actually get generated.
 * A service survives only if a real, persisted budget line funds it - UOB
 * evidence alone is no longer sufficient, because generating a workstream
 * the planner has no budget for produces a Master Plan that doesn't match
 * the Budget page (the original bug this method fixes). A workstream
 * survives if it ends up with >= 1 budget-backed service, OR if it has no
 * services at all in the catalog and instead carries internal
 * responsibilities (e.g. Commercial & Supplier Management, Stakeholder
 * Governance) - those lanes are process/governance work, not a cost line,
 * so they are exempt from the budget-line requirement by design.
 */
private List<WorkstreamDefinition> budgetScopedWorkstreams(
        List<WorkstreamDefinition> resolvedWorkstreams,
        List<WorkstreamDefinition> fullCatalogWorkstreams,
        List<BudgetLine> budgetLines) {
    Map<String, WorkstreamDefinition> resolvedBySlug = new LinkedHashMap<>();
    for (WorkstreamDefinition workstream : resolvedWorkstreams != null ? resolvedWorkstreams
            : List.<WorkstreamDefinition>of()) {
        resolvedBySlug.put(workstream.slug(), workstream);
    }

    List<WorkstreamDefinition> reconciled = new ArrayList<>();
    for (WorkstreamDefinition catalogWorkstream : fullCatalogWorkstreams != null ? fullCatalogWorkstreams
            : List.<WorkstreamDefinition>of()) {
        WorkstreamDefinition resolved = resolvedBySlug.get(catalogWorkstream.slug());
        WorkstreamDefinition source = resolved != null ? resolved : catalogWorkstream;

        // Internal-only lane: the catalog defines no external services for
        // this workstream at all, only responsibilities. Not subject to the
        // budget-line gate - keep it exactly as UOB resolution left it.
        if (catalogWorkstream.services().isEmpty()) {
            if (!source.responsibilities().isEmpty()) {
                reconciled.add(source);
            }
            continue;
        }

        Map<String, ServiceDefinition> servicesBySlug = new LinkedHashMap<>();
        for (ServiceDefinition candidate : catalogWorkstream.services()) {
            EventCatalogEntry entry = catalogEntryFor(catalogWorkstream, candidate);
            if (!budgetLinesForService(entry, budgetLines).isEmpty()) {
                servicesBySlug.put(candidate.slug(), candidate);
            }
        }
        if (!servicesBySlug.isEmpty()) {
            reconciled.add(new WorkstreamDefinition(
                    source.slug(),
                    source.displayName(),
                    source.description(),
                    source.defaultOwnerRole(),
                    source.defaultPriority(),
                    source.responsibilities(),
                    List.copyOf(servicesBySlug.values())));
        }
    }
    return List.copyOf(reconciled);
}
```

Update the one caller, `deterministicPlanGeneration` (line 1480-1484):

```java
List<BudgetLine> budgetLines = approvedBudgetLines(plan);
List<WorkstreamDefinition> catalogWorkstreams = budgetScopedWorkstreams(
        catalog.resolvedWorkstreams(subtypeName, normalization),
        catalog.workstreams(subtypeName),
        budgetLines);
```

Keep the existing `List<BudgetScopeSignal> budgetSignals =
approvedBudgetScopeSignals(plan);` line too (do not delete it) — it is
still passed to `buildServiceFromConceptEvidence` (Task 3 changes that) and
`budgetStructureFromSignals` (display-only, unchanged).

Now add the blocking gate. `proposeCoordinationPlan` (line 106) and
`commitCoordinationPlan` (line 211) each already have an identical
`if (!event.isConceptLocked()) throw new IllegalStateException(...)` block
immediately after loading `plan`/`event`. Add a second, parallel check
directly below that existing block in **both** methods:

```java
if (!event.isConceptLocked()) {
    throw new IllegalStateException(
            "The current event concept must be client-approved and locked before the workstream and services plan can be generated.");
}
if (approvedBudgetLines(plan).isEmpty()) {
    throw new IllegalStateException(
            "Import the approved estimate as budget lines before generating the Coordination workstream and services plan.");
}
```

This mirrors the exact style of the existing gate (same exception type,
same "must X before Y can be generated" phrasing) rather than introducing a
new error-handling pattern. `approvedBudgetLines(plan)` is evaluated twice
across the two call sites (once per method) — this is intentional and
matches the existing duplication of the concept-lock check between these
two methods; do not extract a shared private gate-check method unless a
third caller emerges, per this codebase's established tolerance for this
specific duplication (visible in the two near-identical existing blocks).

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd server && ./gradlew test --tests '*GeneratePlanConceptApprovalGateTest' --console=plain`
Expected: all three new tests PASS, including
`generationBlocksWhenConceptIsLockedButNoBudgetHasBeenImportedYet` (now
that the gate exists) and
`serviceGenerationRequiresARealImportedBudgetLineNotJustAnApprovedEstimate`
(now PASSING for the *right* reason — the imported `BudgetLine`, not UOB
evidence). This will surface **every other existing test in this file**
that calls `proposeCoordinationPlan`/`commitCoordinationPlan`/
`generatePlan` after `seedApprovedBudgetEstimate(...)` without also calling
`budgetEstimateBridgeService.seedLinesFromApprovedEstimate(...)` — those
tests will now fail on the new blocking gate. This is expected and
correct: per the "Existing tests this plan will break" note earlier in
this plan, add the missing
`budgetEstimateBridgeService.seedLinesFromApprovedEstimate(plan.getEventId().toString());`
call (right after `lockCurrentConcept(...)`) to every one of those tests —
do not weaken or remove the new gate to make them pass. Also update their
assertions that check `getBudgetLineIdsJson()).contains("estimate-line-1")`
to instead assert on the real `getBudgetLineId()` UUID once Task 3 makes
that field real (if this task runs before Task 3 lands, it is acceptable
for those specific assertions to be temporarily commented out with a
`// TODO(Task 3):` marker rather than deleted — but the import-bridge call
itself must be added now, in this task, since it's required for the tests
to pass the new gate at all).

- [ ] **Step 5: Run the full backend suite**

Run: `cd server && ./gradlew check --console=plain`
Expected: BUILD SUCCESSFUL. Fix any other test file in the suite that
implicitly relied on UOB-only service generation or on generation
succeeding without an imported budget line (grep across the whole test
tree, not just this file: `grep -rln "proposeCoordinationPlan\|commitCoordinationPlan\|\.generatePlan(" server/src/test/java`).

- [ ] **Step 6: Commit**

```bash
cd /home/i19n/Documents/development/APP-001
git add server/src/main/java/org/i19n/eventorch/modules/event/planning/application/CorporatePlanGenerationService.java \
        server/src/test/java/org/i19n/eventorch/modules/event/planning/application/GeneratePlanConceptApprovalGateTest.java
git commit -m "$(cat <<'EOF'
fix(planning): generate services only when a real budget line funds them

Coordination generation independently re-derived "budget evidence" from
the approved estimate document and used it only to loosely reactivate a
handful of catalog services - UOB evidence alone was enough to generate
most services regardless of whether the planner had actually imported a
budget line for them, or even imported any budget at all. This produced a
Master Plan with 13 workstreams against a Budget page with 7 lines, no
relationship between the two, and generation that silently succeeded even
before the planner ran "Import as budget lines."

budgetScopedWorkstreams now gates every catalog service on a real,
persisted BudgetLine matching by capability (existing
capabilityMatchesCategory) or label text overlap - UOB evidence alone is
no longer sufficient. A workstream with no catalog services at all
(process/governance lanes like Commercial & Supplier Management,
Stakeholder Governance) is exempt from the budget gate by design, since
those are internal responsibilities, not a cost line.

proposeCoordinationPlan/commitCoordinationPlan now also block outright
with an explicit error when the Concept is locked but zero budget lines
have been imported yet, mirroring the existing concept-lock gate, instead
of silently generating a near-empty Master Plan.
EOF
)"
```

---

### Task 3: Write the real `budgetLineId` FK on generated services

**Files:**
- Modify: `application/CorporatePlanGenerationService.java`
- Test: `server/src/test/java/org/i19n/eventorch/modules/event/planning/application/GeneratePlanConceptApprovalGateTest.java`

**Interfaces:**
- Consumes: `budgetLinesForService(entry, budgetLines)` from Task 2.
- Produces: `PlanningPlanGeneration.ServiceDef` gains a new component
  `budgetLineId` (String, nullable — the real UUID as a string, or null if
  no line matched, matching this codebase's existing pattern of
  string-typed IDs on generation DTOs — check `ServiceDef`'s existing
  `budgetLineIds()` component type before assuming; if it is already
  `List<String>`, this task ADDS a new singular field rather than reusing
  the plural one, since the plural one stays as display-only evidence
  trail and this new field is the authoritative FK).

This closes the gap the earlier research found: `ServiceRequirement.
budgetLineId` (the real, queryable FK column) was never written by
generation — only the unresolvable `budgetLineIdsJson` was. This task
makes the FK real.

- [ ] **Step 1: Read `PlanningPlanGeneration.ServiceDef`'s current shape**

Run: `grep -n "record ServiceDef" server/src/main/java/org/i19n/eventorch/modules/event/planning/application/extraction/model/PlanningPlanGeneration.java`

Read the full record definition before writing Step 2 — the exact
component list and order matters because Java records are positional.

- [ ] **Step 2: Write the failing test**

Add to `GeneratePlanConceptApprovalGateTest.java`, using the same real
import-bridge fixture chain established in Task 2 (do not use
`budgetService.addLine` directly — see the "Test fixture reality check"
note near the top of this plan):

```java
@Test
void generatedServiceCarriesTheRealBudgetLineIdAsAQueryableForeignKey() {
    CorporateEventPlan plan = seedPlan(CorporateEventNormalization.empty());
    seedApprovedBudgetEstimate(plan, List.of(
            estimateLine("Venue and facilities", "Main venue hire",
                    EventCapability.VENUE_AND_PRODUCTION, "450000")));
    lockCurrentConcept(plan.getEventId());
    var seedResult = budgetEstimateBridgeService
            .seedLinesFromApprovedEstimate(plan.getEventId().toString());
    UUID venueLineId = seedResult.budget().lines().stream()
            .filter(line -> "Venue and facilities".equals(line.getLabel()))
            .findFirst()
            .orElseThrow()
            .getId();

    service.commitCoordinationPlan(plan.getId());

    assertThat(service.getServiceRequirements(plan.getId()))
            .filteredOn(s -> "venue-and-space".equals(s.getWorkstreamId()))
            .isNotEmpty()
            .allSatisfy(s -> assertThat(s.getBudgetLineId()).isEqualTo(venueLineId));
}
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `cd server && ./gradlew test --tests '*GeneratePlanConceptApprovalGateTest.generatedServiceCarriesTheRealBudgetLineIdAsAQueryableForeignKey' --console=plain`
Expected: FAIL — `getBudgetLineId()` returns `null`.

- [ ] **Step 4: Add the field to `ServiceDef`, thread it through, and persist it**

In `PlanningPlanGeneration.java`, add a new component to the `ServiceDef`
record (append at the end of the parameter list to avoid renumbering every
existing call site — Java records require every constructor call to supply
every component in order, so appending minimizes the diff):

```java
public record ServiceDef(
    /* ...existing components unchanged... */,
    String budgetLineId
) { /* ...existing compact constructor unchanged... */ }
```

Find every existing call site that constructs a `ServiceDef` (there will be
more than one — `buildServiceFromConceptEvidence` is the generation path,
but grep first): `grep -rn "new PlanningPlanGeneration.ServiceDef(" server/src/main/java`.
Add `null` as the trailing argument at every call site except
`buildServiceFromConceptEvidence`, where Step 5 supplies the real value.

- [ ] **Step 5: Set the real value in `buildServiceFromConceptEvidence`**

Read the current signature at line ~1668 first — it already receives
`budgetSignals` as a parameter. Change its parameter to accept the real
`List<BudgetLine>` instead (threading through from `deterministicPlanGeneration`,
which already computed `budgetLines` in Task 2 Step 3), and set the new
field:

```java
List<BudgetLine> matchedLines = budgetLinesForService(entry, budgetLines);
String budgetLineId = matchedLines.isEmpty() ? null : matchedLines.get(0).getId().toString();
```

Pass `budgetLineId` as the new trailing argument when constructing the
returned `ServiceDef`.

- [ ] **Step 6: Write the value onto `ServiceRequirement` in `persistServiceRequirements`**

At line 1374 (`sr.setBudgetLineIdsJson(serialize(def.budgetLineIds()));`),
add immediately after:

```java
sr.setBudgetLineId(def.budgetLineId() != null ? UUID.fromString(def.budgetLineId()) : null);
```

- [ ] **Step 7: Run the test to verify it passes**

Run: `cd server && ./gradlew test --tests '*GeneratePlanConceptApprovalGateTest' --console=plain`
Expected: all tests in this file PASS, including the new one.

- [ ] **Step 8: Run the full backend suite**

Run: `cd server && ./gradlew check --console=plain`
Expected: BUILD SUCCESSFUL.

- [ ] **Step 9: Commit**

```bash
cd /home/i19n/Documents/development/APP-001
git add server/src/main/java/org/i19n/eventorch/modules/event/planning/application/CorporatePlanGenerationService.java \
        server/src/main/java/org/i19n/eventorch/modules/event/planning/application/extraction/model/PlanningPlanGeneration.java \
        server/src/test/java/org/i19n/eventorch/modules/event/planning/application/GeneratePlanConceptApprovalGateTest.java
git commit -m "$(cat <<'EOF'
fix(planning): write the real BudgetLine FK on generated services

ServiceRequirement.budgetLineId - the real, queryable foreign key column -
was never written by generation. Only budgetLineIdsJson was set, and only
with synthetic "estimate-line-N" strings that never corresponded to an
actual persisted BudgetLine row, so the field could never resolve. Now
buildServiceFromConceptEvidence resolves the real BudgetLine matched by
budgetLinesForService (Task 2) and persistServiceRequirements writes its
real UUID onto ServiceRequirement.budgetLineId at generation time, instead
of requiring the planner to link it by hand afterward on the Budget page.
EOF
)"
```

---

### Task 4: Manual catalog-add stays exempt from the budget-line requirement

**Files:**
- Modify: `application/CorporatePlanGenerationService.java`
- Test: `server/src/test/java/org/i19n/eventorch/modules/event/planning/application/GeneratePlanConceptApprovalGateTest.java`

**Interfaces:**
- Consumes: existing `addCatalogWorkstream`/`addCatalogService` methods
  (confirm exact names via `grep -n "public.*addCatalog" application/
  CorporatePlanGenerationService.java` — this plan was written referencing
  the method existing per `.ai/state/current-feature.md`'s "Catalog
  workstream addition restored" entry, confirm its current name before
  writing this task's code).
- Produces: no new interface — this task is a **verification** task
  proving existing manual-add behavior remains untouched by Tasks 1-3,
  since those tasks changed generation (`deterministicPlanGeneration`/
  `budgetScopedWorkstreams`) but manual catalog-add is a separate code path
  that was never routed through `budgetScopedWorkstreams` to begin with.

This task exists because the user explicitly confirmed manual catalog
addition should stay exempt from the budget-line requirement (an explicit
planner override). Tasks 1-3 only touch the generation path
(`deterministicPlanGeneration`), not the manual add-from-catalog path, so
this should already be true — this task's job is to add a regression test
proving it, so a future refactor cannot silently couple them.

- [ ] **Step 1: Confirm the manual-add method is untouched by Tasks 1-3**

Run: `git diff main..HEAD -- server/src/main/java/org/i19n/eventorch/modules/event/planning/application/CorporatePlanGenerationService.java`
(or `git log -p` over Tasks 1-3's commits) and confirm no diff touches
`addCatalogWorkstream`/`addCatalogService`/`requireActiveWorkstream`
(the method added in the earlier `fix(planning): resolve service writes to
an exact active workstream` change — this plan's changes are additive to
that, not a replacement of it).

- [ ] **Step 2: Write the regression test**

`addCatalogWorkstream` (confirmed at line 443) has no concept-lock check at
all — only a "plan not approved" guard and a slug-blank guard — so this
test does not need `lockCurrentConcept`/`seedApprovedBudgetEstimate`/the
import bridge. Using `seedPlan()` (the file's real fixture helper) with no
budget of any kind is exactly the point: this proves the manual path never
required one, before or after Tasks 1-3.

```java
@Test
void manuallyAddingACatalogWorkstreamDoesNotRequireABudgetLine() {
    CorporateEventPlan plan = seedPlan(CorporateEventNormalization.empty());
    // No estimate, no concept lock, no budget import at all.

    Workstream added = service.addCatalogWorkstream(plan.getId(), "media-pr");

    assertThat(added).isNotNull();
    assertThat(service.getWorkstreams(plan.getId()))
            .anySatisfy(w -> assertThat(w.getId()).isEqualTo(added.getId()));
}
```

- [ ] **Step 3: Run the test**

Run: `cd server && ./gradlew test --tests '*GeneratePlanConceptApprovalGateTest' --console=plain`
Expected: PASS without any production code change. If it fails, that is a
genuine regression from Tasks 1-3 leaking into the manual-add path — stop
and investigate before proceeding; do not adjust the manual-add path to
require a budget line, since that would contradict the confirmed decision.

- [ ] **Step 4: Commit**

```bash
cd /home/i19n/Documents/development/APP-001
git add server/src/test/java/org/i19n/eventorch/modules/event/planning/application/GeneratePlanConceptApprovalGateTest.java
git commit -m "$(cat <<'EOF'
test(planning): lock in that manual catalog-add skips the budget gate

Adds a regression proving addCatalogWorkstream still succeeds with zero
budget lines imported. The generation path (deterministicPlanGeneration)
now requires a real BudgetLine per service; manual catalog addition is a
separate, explicit planner action that must stay exempt - it's how a
planner adds a lane the budget-driven flow didn't produce, e.g. before the
budget is finalized, or a genuinely internal-only lane the catalog didn't
already cover as responsibility-only.
EOF
)"
```

---

### Task 5: Surface the budget-line count on the Master Plan workstream board

**Files:**
- Modify: `client/apps/eventorch-app/src/modules/events/_views/coordination/master-plan-view.tsx`
- Modify: `client/apps/eventorch-app/src/modules/events/_views/coordination/workstream-responsibility-board.tsx`
- Check: `client/apps/eventorch-app/src/modules/events/types/corporate-planning.ts` (does `EventorchWorkstream`/service-summary type already expose a budget-linked flag or amount per service? If not, this task needs a backend DTO change too — read `interfaces/dto/WorkstreamResponse.java` and the shared dashboard-snapshot service-projection type before assuming the frontend already has the data.)

**Interfaces:**
- Consumes: whatever the confirmed data shape from the Check step above
  turns out to be.
- Produces: a visible "budget-linked" indicator per service row (or a
  workstream-level "N of M services budgeted" summary) so a planner can see
  the budget/workstream relationship in the UI, not just infer it from
  the fact that unbudgeted services no longer appear at all.

This task is UI-only, low-risk, and can be skipped/deferred without
blocking Tasks 1-4's core correctness fix — call this out explicitly to
the plan's reviewer as optional/deferrable, since the user's core ask was
the generation-logic fix, not new UI surface.

- [ ] **Step 1: Check whether the data already reaches the frontend**

Run: `grep -n "budgetLineId\|budgetLine" client/apps/eventorch-app/src/modules/events/types/corporate-planning.ts`

If `budgetLineId` (or an equivalent) is already exposed on the service
projection type, skip to Step 3. If not, this task needs a backend DTO
addition first (Step 2).

- [ ] **Step 2 (conditional): Expose `budgetLineId` on the relevant response DTO**

Find whichever DTO currently maps `ServiceRequirement` to its API response
shape for the dashboard snapshot / workstream board (likely referenced
from `interfaces/dto/PlanningDashboardSnapshotResponse.java` or similar —
`grep -rn "class.*ServiceRequirement.*Response\|record.*Service.*Response"
server/src/main/java/org/i19n/eventorch/modules/event/planning/interfaces/dto/`).
Add a nullable `budgetLineId` (or `boolean hasBudgetLine`, whichever this
codebase's existing DTO style favors — check a neighboring boolean/nullable
field for the convention) field, mapped from `ServiceRequirement.
getBudgetLineId()`.

- [ ] **Step 3: Render the indicator**

In `workstream-responsibility-board.tsx`, this plan does not prescribe
exact visual treatment (that is a design decision for the user, following
the same pattern established earlier in this session: check with the user
via a concrete before/after description or `AskUserQuestion`-style choice
before implementing a specific visual, rather than guessing). Stop this
task here and surface the open design question rather than picking a
treatment unilaterally.

- [ ] **Step 4: Verify**

Run: `cd client && pnpm exec turbo typecheck --filter eventorch && pnpm exec turbo lint --filter eventorch`
Expected: both pass.

- [ ] **Step 5: Commit**

```bash
cd /home/i19n/Documents/development/APP-001
git add -A  # after reviewing `git status` for exactly the intended files
git commit -m "type(scope): imperative summary — fill in once Step 3's design is resolved"
```

---

## Self-Review Notes

**Spec coverage:**
- "workstream must reflect the budgetline" → Task 2 (hard gate on real
  budget lines).
- "internal-only workstreams should still generate" (user's confirmed
  answer) → Task 2's exemption branch + explicit test.
- "many-to-many via services, not strict 1:1 line-to-workstream" (user's
  confirmed answer) → Task 2's `budgetLinesForService` naturally allows one
  line to match multiple services/workstreams (no uniqueness constraint
  added), and one service maps to exactly one `budgetLineId` (first match,
  `.limit(3)` then `.get(0)` in Task 3) — this is the many-to-one-per-service/
  many-per-line shape the user approved, not a forced 1:1.
- "catalog stays a supplementary library, exempt from the budget-line rule
  for manual adds" (user's confirmed answer) → Task 4.
- "budget line has no services, catalog does — how do we reconcile" →
  reconciled by Task 3 writing the real FK forward (`ServiceRequirement.
  budgetLineId → BudgetLine`), not by adding a services collection to
  `BudgetLine` itself — chosen because the existing schema already has this
  FK direction and adding a reverse collection would be redundant, not
  because a backward link was ruled out for a strong reason; flag this
  choice to the user if they expected the reverse direction instead.
- "block generation entirely until budget is imported" (user's confirmed
  answer, given after the first draft of this plan — chosen over the
  softer "generate anyway, service lanes just don't appear" option) →
  Task 2's new `if (approvedBudgetLines(plan).isEmpty()) throw new
  IllegalStateException(...)` gate in both `proposeCoordinationPlan` and
  `commitCoordinationPlan`, mirroring the existing `!event.isConceptLocked()`
  gate already in both methods.
- The estimate-vs-shared-budget distinction the user caught mid-review
  (estimate = AI-generated cost projection approved inside Concept; shared
  budget = `BudgetLine` rows that only exist after the planner runs the
  real "Import as budget lines" action, `BudgetEstimateBridgeService.
  seedLinesFromApprovedEstimate`) → corrected throughout Tasks 1-4's test
  fixtures, which now use the file's real `seedApprovedBudgetEstimate` +
  `budgetEstimateBridgeService.seedLinesFromApprovedEstimate(...)` fixture
  chain instead of a fictional `budgetService.addLine(...)`-only shortcut
  that the first draft of this plan incorrectly used (that shortcut
  represents a *manually planner-typed* budget line, not an imported one,
  and would not have proven the fix actually respects the real UOB → estimate
  → import → workstream sequence).

**Placeholder scan:** Task 5 Step 3 intentionally stops short of a
prescribed UI treatment and says so explicitly — this is a deliberate
scope boundary (a design decision needing the user's input, following this
session's established pattern of asking before styling), not a
lazy placeholder; flagged inline rather than silently included in "no
placeholders" review as a violation.

**Type consistency:** `budgetLinesForService` (Task 2) returns
`List<BudgetLine>` consistently through Task 3's consumption
(`matchedLines.get(0).getId()`). `ServiceDef.budgetLineId` is `String`
(matching this codebase's apparent convention of string-typed IDs on
generation DTOs, e.g. `def.id()` for service slug) — Task 3 Step 1
explicitly requires confirming this against the real file before assuming.
