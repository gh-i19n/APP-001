# Awaiting Tests

Net-new tests identified during implementation but not yet written, per the
testing workflow in `CLAUDE.md` (Development Workflow, step 4). Each entry is
logged here at implementation time; tests are only written once the
repository owner reviews this list and explicitly asks for specific entries.

Remove an entry once its test has been written (and note the commit/PR), or
once the owner decides it's not worth covering.

## Format

```
### <short title>
- **Where:** <file/class/component>
- **Behavior to cover:** <what the test should assert>
- **Why it matters:** <what could regress silently without it>
- **Added:** <date>, during <branch/task>
```

## Pending

### Scope coverage evaluation (ADR-019 slice 3)
- **Where:** `ScopeCoverageEvaluator.evaluate`
- **Behavior to cover:** a populated `accommodation` section (roomsRequired > 0)
  with no `accommodation` slug selected yields a gap; the same section with the
  slug selected yields none; a section of **all-false booleans** yields no gap
  (this is the case a generic non-null check would get wrong, and every section
  bar a few is mostly primitive booleans); a section answered by *any* of its
  expected slugs counts as covered (AV production without a separate event-tech
  platform is not a gap); a null normalization returns empty rather than
  throwing.
- **Why it matters:** this is the entire replacement for the mandatory
  baseline. If it under-reports, a service the model forgot is invisible; if it
  over-reports, planners learn to ignore it and it stops working. The
  all-false-boolean case is the specific trap.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Coverage gaps are derived, not stored
- **Where:** `BudgetEstimateService.toView`
- **Behavior to cover:** adding a service that answers a gap makes the gap
  disappear on the next read without regenerating the estimate.
- **Why it matters:** stored gaps would go stale and contradict the estimate
  they describe — the same failure the live variance recomputation avoids.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Uncatalogued money is counted (ADR-019 slice 2)
- **Where:** `BudgetEstimateAnalyzer.estimatedTotal`, `ContingencyCalculator.enforceFloor`
- **Behavior to cover:** a draft with lines totalling X and uncatalogued items
  totalling Y reports `estimatedTotal` of X+Y (plus contingency); the
  contingency floor is computed on X+Y, so resolving an item does **not**
  change the reserve.
- **Why it matters:** slice 1 introduced the opposite behaviour — uncatalogued
  money vanished from the total, which is the silent under-costing the design
  exists to prevent. A regression is invisible: the estimate simply reads low.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Uncatalogued resolution and the acceptance gate
- **Where:** `BudgetEstimateService.resolveUncatalogued` / `approveEstimate`
- **Behavior to cover:** MAPPED with a slug outside the subtype's catalog is
  rejected; ONE_OFF without a workstream or without a capability is rejected;
  an unknown item id throws; a valid resolution persists and leaves other
  items untouched. `approveEstimate` throws while any item is UNRESOLVED and
  succeeds once all are resolved.
- **Why it matters:** the gate is the only thing stopping an estimate with a
  known gap reaching the client approval package. The disabled button is an
  affordance, not the guarantee.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Line edits preserve uncatalogued items
- **Where:** `concept-budget-estimate.tsx` → `useUpdateBudgetEstimate`
- **Behavior to cover:** saving a line-amount edit sends the existing
  `uncatalogued` array unchanged, so items survive the round trip.
- **Why it matters:** the TS compiler caught this once (the draft literal
  omitted the field). Dropping it would silently unblock the acceptance gate —
  the estimate would become acceptable because the gap was forgotten, not
  because it was closed.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Uncatalogued panel render states — NOT YET VERIFIED IN A BROWSER
- **Where:** `uncatalogued-scope-panel.tsx`, `budget-estimate-panel.tsx`
- **Behavior to cover:** unresolved items show both resolution controls;
  resolved items show the decision instead; Accept is disabled with the count
  shown while any remain; the panel is absent when `uncatalogued` is empty.
- **Why it matters:** **this component has never been rendered.** Nothing in
  the current environment produces uncatalogued items — the Noop provider (the
  configured default) now emits only catalog services by construction, so it
  generates none, and a live provider may not either. Build, typecheck, lint,
  and tests pass, but that only proves it compiles. A fixture that injects an
  uncatalogued item is needed before this panel can be trusted.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Catalog vocabulary enforcement (ADR-019 slice 1)
- **Where:** `BudgetEstimateService.canonicalise`
- **Behavior to cover:** a line with a valid slug takes the catalog's display
  name and keeps its amount (the existing
  `generatePersistsGeneratedEstimateWithAnalysis...` test now feeds slug
  `venue` but does **not** assert the label became "Venue Hire" — that
  assertion is the missing piece); a line with an unknown slug moves to
  `uncatalogued` with its amount preserved; a line with a null slug likewise;
  the contingency line still survives `enforceFloor` afterwards with its null
  slug intact.
- **Why it matters:** this is the only provider-independent guarantee of the
  single vocabulary — Anthropic and DeepSeek are prompt-only. A regression
  silently reintroduces the two-vocabulary drift that had a "Catering" budget
  line funding hotel accommodation.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`
  (catalog-driven estimate, slice 1).

### Dynamic estimate schema
- **Where:** `BudgetEstimateAi.estimateJsonSchema`, `OpenAICorporateEventGateway.estimateBudget`
- **Behavior to cover:** the generated string is valid JSON and its
  `catalogServiceSlug` enum contains exactly the supplied slugs; the gateway
  falls back to `ResponseFormat.jsonObject()` when the catalog is empty.
- **Why it matters:** a malformed schema makes the provider reject every
  response, so estimation fails wholesale rather than degrading. The
  empty-catalog fallback exists because an empty enum is invalid JSON Schema.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Offline provider speaks catalog
- **Where:** `NoopCorporateEventGateway.estimateBudget`
- **Behavior to cover:** every emitted line carries a slug present in
  `prompt.catalogServices()`; an empty catalog yields
  `BudgetEstimateDraft.empty()` rather than free-text lines.
- **Why it matters:** this is the configured default provider
  (`application.yaml`). If it drifts back to free-text labels, the default
  configuration produces an estimate where every line is uncatalogued.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Selection reads the whole UOB, unfiltered by conditions
- **Where:** `BudgetEstimateService.buildPrompt` / `catalogOptions`
- **Behavior to cover:** the prompt carries the complete
  `CorporateEventNormalization` and the **unfiltered** catalog for the subtype
  — assert `catalogOptions(null)` returns the 15 base services including the
  6 formerly condition-gated ones, proving `resolvedWorkstreams` is no longer
  in the selection path.
- **Why it matters:** the retired condition system's defect was reading three
  UOB fields and never `scope`. A regression to a flattened projection, or to
  `resolvedWorkstreams`, would reintroduce it invisibly — nothing else fails.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Every catalog lane has responsibilities (invariant)
- **Where:** `CorporateEventCatalog` — `RESPONSIBILITIES_BY_WORKSTREAM` vs every
  lane emitted by `SHARED_WORKSTREAMS` + `workstreamExtras(subtype)`.
- **Behavior to cover:** for every event subtype, every workstream the catalog
  emits resolves to a non-empty responsibility list. Iterate all
  `CorporateEventSubtype` values, collect base + extra lanes, assert none maps
  to `List.of()`.
- **Why it matters:** ten subtype lanes shipped as labels with a lead role and
  no accountable work because `getOrDefault(slug, List.of())` swallowed the
  gap — that is what made "Media & PR" read as a duplicate of
  "Communications, Marketing & Media" on a real plan. The `log.warn` added now
  makes it visible, but only a test makes it impossible to reintroduce.
  Currently verified only by a shell `comm` check (23 lanes / 23 sets), which
  nothing re-runs.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### ServiceNode carries the real budget-line link
- **Where:** `PlanningDashboardSnapshotService.toServiceNode` →
  `PlanningDashboardSnapshotResponse.ServiceNode.budgetLineId`.
- **Behavior to cover:** a `ServiceRequirement` with `budgetLineId` set
  serialises that id on the snapshot's service node, and it is distinct from
  the catalog-authored `budgetLineIds` list beside it.
- **Why it matters:** the field was declared on the frontend type but never
  sent, so the service workspace could write a funding link and never read one
  back — a linked service rendered "Not linked" while the Budget page showed
  it correctly. Two views of one fact disagreeing is the exact failure class
  being worked on.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Budget-link panel lane scoping and error surfacing
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/dashboards/shared/service-budget-link-panel.tsx`
- **Behavior to cover:** lines in the service's own lane (and lines with no
  lane) appear under the fundable group and are selectable; lines belonging to
  another lane appear disabled under "Budgeted to other workstreams" with that
  lane named; a rejected link renders the server's message rather than failing
  silently; `workstream-`-prefixed service codes still resolve to the right
  lane.
- **Why it matters:** the server already refuses cross-lane links with a
  precise explanation and the UI discarded it — "the budget link is not
  working" was entirely this. Also guards the code-normalisation, which
  duplicates a server-side rule and is the most likely thing to drift.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### ContingencyCalculator floor enforcement
- **Where:** `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/extraction/ContingencyCalculator.java`
- **Behavior to cover:** `enforceFloor(draft, rate)` — no contingency line
  present (adds one at `subtotal × rate`); AI-proposed contingency already
  meets/exceeds the floor (kept as-is, not topped up or reduced); AI-proposed
  contingency below the floor (topped up to the floor); multiple lines
  matching `isContingencyLine` (summed before comparing to the floor); empty
  `lines` (subtotal 0, contingency 0, but a line still exists — never
  "missing"); a `null` rate (falls back to `DEFAULT_RATE`). Also
  `isContingencyLine` label-matching edge cases (case-insensitivity,
  "Contingency reserve", "Contingency (10%)", a real cost line that merely
  contains the word later in its label should NOT match).
- **Why it matters:** This is the canonical subsystem making contingency
  "non-negotiable" — a regression here silently reintroduces the exact bug
  reported (contingency missing/zero on the operational budget).
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`
  (contingency enforcement + budget-rail lockdown).

### BudgetEstimateService contingency-rate persistence and floor re-enforcement
- **Where:** `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/BudgetEstimateService.java`
- **Behavior to cover:** `generateEstimate` with an explicit rate persists it
  on the `BudgetEstimate`; omitting the rate on a *regenerate* reuses the
  estimate's previously persisted rate rather than reverting to
  `DEFAULT_RATE`; `updateDraft` re-applies the floor so a planner edit that
  zeroes out or removes the contingency line comes back at/above the floor
  on save; `approveEstimate` re-applies the floor once more before
  snapshotting, so an approved version can never carry an under-funded
  reserve even if some other path slipped through.
- **Why it matters:** This is the "enforced everywhere, always" guarantee the
  repository owner explicitly asked for — each of the three write paths is a
  separate place the guarantee could quietly stop holding.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### BudgetEstimateBridgeService.previewPendingImports matches the real import
- **Where:** `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/BudgetEstimateBridgeService.java`
- **Behavior to cover:** For the same approved estimate + existing budget
  lines fixture, `previewPendingImports(...)`'s `pendingLineCount` and
  `contingencyPending` agree with what `seedLinesFromApprovedEstimate(...)`
  would actually do (nothing pending after a real import; N pending before
  one; contingency-only pending when regular lines are already imported but
  the estimate's contingency changed). Also the "no approved estimate yet"
  and "no budget yet" cases both return `hasPending: false` /
  `pendingLineCount: 0` without throwing.
- **Why it matters:** The Import button's new "N new line(s)" / "All
  estimate lines imported" labels are only trustworthy if this preview and
  the real import share one truth — a regression here would make the button
  lie about whether there's anything left to import.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Budget rail is read-only (no regression to inline edit)
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/coordination/budget-builder/budget-summary-bar.tsx`
- **Behavior to cover:** Rendering `BudgetSummaryBar` with a sample budget
  produces no `<input>`/editable affordance for Total Budget or Contingency
  — only plain text figures, matching Subtotal/Grand Total/Remaining. A
  render/snapshot test would catch someone reintroducing an inline edit
  here later.
- **Why it matters:** This is the literal bug the repository owner reported
  ("a planner should never be able to edit the budget like this") — worth a
  regression guard precisely because it's easy to "helpfully" re-add later.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Contingency rate field and Import button states
- **Where:** `client/apps/eventorch-app/src/modules/events/_views/coordination/budget-builder/budget-estimate-panel.tsx`
  (`ContingencyRateField`) and `budget-estimate-reference.tsx` (import label).
- **Behavior to cover:** `ContingencyRateField` syncs its displayed value
  from `estimate.contingencyRate` when it changes and passes the edited
  percentage (as a 0–1 rate) to `onGenerate`. The Import button shows
  "Import as budget lines" when pending data hasn't loaded yet (safe
  default), "Import N new line(s)" when `pendingLineCount > 0`, "All
  estimate lines imported" (disabled) when `hasPending` is false.
- **Why it matters:** Verified manually via a live browser session for this
  change (see current-feature.md), but no automated guard exists yet against
  a future regression in either component.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`.

### Concept "Open questions resolved" checklist counts contradictions only
- **Where:** `PlanReadinessEvaluator.isConceptQuestion` (server) and, as a
  regression guard, `BriefIngestionService.enrichFromNormalization` /
  `EventProjectionService`.
- **Behavior to cover:** given a `CorporateEventNormalization` with
  `clarificationQuestions()` populated (e.g. venue address, timezone,
  accessibility, accommodation, compliance gaps) but no `contradictions()`,
  ingesting a brief creates **no** `PlanningIssue` rows for those gaps, and
  the Concept readiness snapshot's `OPEN_QUESTIONS_RESOLVED` check is
  satisfied (no open planning issues) even though those fields remain unset
  on the `Event`. Separately, a genuine contradiction (`contradictions()`
  populated, or a brief-vs-form mismatch) still produces a
  `CONFLICTING_INFORMATION` issue and the checklist still reports it as
  unresolved. A `SYSTEM_RULE` issue (from `SystemRulePlanningIssueService`,
  e.g. missing event date/attendance/budget/venue name/objective) should
  still count as unresolved too (`resolutionItemType == null` case).
- **Why it matters:** This is the fix for the reported bug (checklist showed
  "5 open planning issue(s)" that were invisible/unreachable on the actual
  Open Questions page). A regression here would silently reintroduce either
  the stuck-checklist bug or a false-green checklist that hides real
  contradictions.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`
  (Open Questions / Concept checklist mismatch fix).

### BriefDateNormalizer format tolerance
- **Where:** `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/BriefDateNormalizer.java`
- **Behavior to cover:** `extractDates(String)` for each supported shape — ISO
  (`2026-09-18`, `2026/09/18`), single natural-language dates (`18 September 2026`,
  `September 18, 2026`, `18th September 2026`, abbreviated month `18 Sep 2026`),
  same-month ranges both orders (`Sep 15-17, 2027`, `15-17 September 2027`,
  `September 15 to 17, 2027`), a JSON-ish list string (`["2027-09-15", "2027-09-17"]`),
  and the "give up" cases that must return an empty list rather than guess
  (`"TBC"`, `"Dates not yet confirmed"`, an invalid calendar date like
  `"2026-13-40"`, ambiguous slash-only numeric dates like `"03/04/2026"`).
- **Why it matters:** This is the canonical subsystem now shared by
  `EventProjectionService`, `BriefIngestionService`, and
  `EventFieldResolutionHandler` for turning an AI-emitted date fact into a
  `LocalDate` — a regression here silently reintroduces the original bug
  (Event Profile date not populating) across all three call sites at once.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration` (brief
  date extraction fix).

### UOB → Event Profile date projection, end-to-end
- **Where:** `BriefIngestionService.ingest(...)` (first ingest and re-ingest
  paths) and `EventProjectionService.apply(...)`.
- **Behavior to cover:** A brief whose AI-extracted `eventIdentity.dates`
  comes back in a non-ISO format still results in `Event.startDate`/`endDate`
  being set after ingest — i.e. an integration-level test that stands in for
  a non-compliant provider response (mock `BriefAnalysisPipeline` to return a
  normalization with `dates: ["18 September 2026"]`) and asserts the
  resulting `Event` has the parsed date, not `null`.
- **Why it matters:** This is the actual user-visible symptom reported (date
  shows correctly in the Brief Understanding review screen but "Not
  confirmed" on the Event Profile dashboard); a unit test on the normalizer
  alone wouldn't catch a future regression in how its output gets wired back
  into the projection fields.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration` (brief
  date extraction fix).

### Generation groups the estimate's services instead of re-selecting them
- **Where:** `CorporatePlanGenerationService.budgetScopedWorkstreams(...)`,
  `budgetLinesForService(...)`, `budgetNamesCatalogServices(...)`.
- **Behavior to cover:**
  - **Catalog-native budget:** given budget lines whose `sourceEstimateRef` is
    a catalog slug, a service is generated when and only when a line names it.
    A catalog service with no line must NOT appear, even when an unplaced line
    shares its lane's chart-of-accounts heading — this is the "Catering funds
    Hotel Accommodation" defect, and identity mode must make it unreachable.
  - **Pre-catalog budget:** given lines whose refs match no catalog slug, the
    legacy heading/label inference tiers still run, so plans generated before
    ADR-019 keep generating the services they always did.
  - **Mode boundary:** one catalog-native line among otherwise free-text lines
    flips the whole plan to identity mode. This is deliberate but it is the
    riskiest edge — a half-migrated budget silently loses its free-text
    services. Worth a test that pins the chosen behavior either way.
- **Why it matters:** This is the load-bearing half of ADR-019 slice 5. It is
  the only thing standing between the estimate's decision and the Master Plan,
  and its failure mode is silent: services quietly missing from a plan, or
  quietly restored across lanes.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`
  (ADR-019 slice 5).

### The four internal lanes persist unconditionally
- **Where:** `CorporatePlanGenerationService.budgetScopedWorkstreams(...)`.
- **Behavior to cover:** With an empty budget and with a fully funded budget,
  `commercial-supplier-management`, `stakeholder-governance`,
  `crew-and-staffing`, and `closeout-and-reconciliation` are always generated,
  with their responsibilities attached. A catalog assertion belongs with it:
  these four are exactly the service-less lanes, for every corporate subtype —
  verified by hand on 2026-07-26 across all 19 subtypes, but nothing enforces
  it, so adding an external service to one of those four would silently make
  it droppable.
- **Why it matters:** The service floor was deliberately moved off services and
  onto internal lanes. If a lane stops persisting, the plan loses procurement,
  governance, crew, or closeout accountability with no error.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`
  (ADR-019 slice 5).

### Resolved uncatalogued scope reaches the operational budget
- **Where:** `BudgetEstimateService.importableUncatalogued(...)` and
  `BudgetEstimateBridgeService.importableLines(...)` / `seedLinesFromApprovedEstimate(...)`.
- **Behavior to cover:** A MAPPED item imports as a budget line carrying the
  catalog service's display name and slug as `sourceEstimateRef` (so generation
  then groups it onto that service by identity). A ONE_OFF item imports under
  the planner's own label with the capability they assigned and no catalog
  slug. A MAPPED item whose slug the catalog no longer offers still imports,
  under its own label, rather than being dropped. Re-running the import is
  idempotent for both. `previewPendingImports` counts them, so the Import
  action cannot claim there is nothing to do.
- **Why it matters:** Before this, a resolved item stayed in `uncatalogued[]`
  and never became a budget line — the estimate total counted the money and the
  budget silently omitted it. That is under-costing an event, the exact failure
  the holding line exists to prevent, and identity-mode generation would have
  dropped the service too.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`
  (ADR-019 slice 5).

### Uncatalogued scope resolves to a service of its own, never onto another
- **Where:** `BudgetEstimateService.resolveUncatalogued(...)` and
  `importableUncatalogued(...)`; `BudgetEstimateDraft.UncataloguedItem.isResolved()`.
- **Behavior to cover:**
  - `resolveUncatalogued` with `MAPPED` is rejected; with `ONE_OFF` and a
    workstream + capability it succeeds and reverts the estimate to DRAFT.
  - `isResolved()` is false for `MAPPED` and for `UNRESOLVED`, true only for
    `ONE_OFF` — so a pre-2026-07-26 draft cannot pass the acceptance gate.
  - **The money-loss regression, and the important one:** an item resolved onto
    a catalog slug that another estimate line already uses must not be dropped
    at import. Build an estimate with an `av-production` line plus an item
    resolved as its own service, import, and assert the budget total equals the
    estimate total. Observed live before the fix: estimate CN¥16,500,000 vs
    imported budget CN¥15,600,000, with the UI reporting "All estimate lines
    imported".
  - A draft still carrying `MAPPED` deserializes rather than throwing.
- **Why it matters:** This is the one failure mode the escape hatch exists to
  prevent, and it failed silently and in the planner's favour — the numbers
  looked clean while CN¥900,000 was gone.
- **Added:** 2026-07-26, during `fix/non-destructive-plan-regeneration`
  (ADR-019 slice 5 follow-up).
