# Brief intake implementation record

Approved scope: the nine ordered work areas and all recommendations in section 12 of the brief upload subsystem review.

## Implemented

- Failure containment: complete provider responses, explicit failures, validation before publication, guards against confirming empty legacy drafts.
- Durable processing: PostgreSQL attempts, idempotent receipt/retry, server-owned extraction, bounded workers, persisted failures, and progress reads after navigation.
- Canonical facts: shared compiler, strict money/date parsing, nullable unknown booleans, critical fact evidence, one accepted projection for event and Understanding.
- Partial analysis: one invalid or unverified extracted fact no longer discards other verified facts; omitted details are marked for planner review. If narrative normalization fails after extraction/classification, source-backed facts can still produce a reviewable draft.
- DOCX extraction: paragraphs and table rows are supplied in reading order with table cell boundaries retained, improving extraction from company briefs whose facts are arranged in tables.
- Safe updates: revision checks, source-linked evidence, preservation of current values while contradictions or replacement choices remain unresolved, and no replay of historical answers over later edits.
- Recovery: reprocess the latest stored source, preserve confirmed history, compare proposed changes, and direct failed/processing event-home journeys to brief recovery.
- Frontend: actual attempt progress in the update modal, closable background work, durable errors/retry, replacement review, confirmation/generation guards, stable event IDs during polling.
- Cleanup: retired synchronous upload response/file-extraction endpoint, provider-specific pipeline orchestration, obsolete normalization enrichment, and permissive currency stripping.

## Static evidence

Final non-test checks:

- Backend `./gradlew compileJava --console=plain`: passed.
- Frontend `pnpm exec eslint` over all 11 changed/new TypeScript and TSX files: passed.
- Frontend `pnpm typecheck`: failed with 19 errors, all in untouched files listed below; no errors reported in the brief-intake changes.
- `git diff --check`: passed.

No automated tests were added, updated, or run. No browser/manual application validation or database migration was performed, following the subsystem-review skill's verification boundary.

The full frontend typecheck currently reports existing errors in collaboration tests, control-centre button variants, a coordination test fixture, and lifecycle stage comparisons. Those unrelated files are outside this change.

## Operational and product limits

- AI extraction can vary. The validated compiler and publication decisions are deterministic for the recorded candidate; natural-language interpretation is not guaranteed identical across retries.
- OCR is intentionally deferred. Unsupported/scanned input retains a clear recovery path.
- Only the latest source can be explicitly reprocessed. Historical snapshots remain evidence and are not silently patched.
- Actual database/provider/browser behavior remains unverified. The specific `new-event-109435` record has not been reprocessed in this task.
- SDLC CLI state was uninitialized and the `sdlc-delivery`/`ai-project-init` skill packages were absent. The approved review supplied implementation authority; no lifecycle or release gate is claimed passed.

See [ADR-005](../adr/ADR-005-durable-brief-intake.md) for states, API contracts, migration ordering, retention, interruption recovery, and remaining storage reconciliation risk.
