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
