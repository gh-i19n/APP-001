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
