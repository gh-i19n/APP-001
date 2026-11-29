# ADR-005 — Durable brief intake and guarded publication

Date: 2026-09-27
Status: Implemented in the working tree; runtime verification outstanding.
Decision authority: User accepted the implementation plan and section 12 recommendations in `docs/engineering/brief-upload-engine-subsystem-review-2026-09-27.md`.

## Context

Provider failures could become empty successful analyses. Browser-side file extraction and separate event/Understanding projections could disagree. Long provider requests ran inside the upload transaction. A failed upload could lose its diagnostic record; a later result could replace more recent work.

## Decision

1. Save a source and a durable attempt in a short receipt transaction. Return HTTP 202. Reading stored bytes and provider calls run outside that transaction.
2. Use PostgreSQL claims (`FOR UPDATE SKIP LOCKED`) and a two-worker Spring executor. No broker is introduced. An interrupted lease becomes retryable after 25 minutes; it does not silently restart an AI request. Retrying creates a new attempt for the same source.
3. Accept a caller-generated `Idempotency-Key`. Reusing it with the same input returns the attempt; different input conflicts. Event-row locking, source version uniqueness, and a partial unique index enforce one active attempt per event.
4. One orchestrator performs extraction, supported-event classification, and normalization. Intake provider calls require a complete response, without best-effort JSON continuation. Extraction and supported-event classification must succeed. If normalization fails after source-backed facts were extracted, the compiler may publish those facts with an explicit review assumption; it never labels that result complete or invents missing narrative. Empty extraction, unavailable providers, malformed required stages, and truncated responses remain failures.
5. The fact compiler promotes explicit critical facts with source evidence and validates each fact independently. An unsupported, ambiguous, or unparseable field is omitted and reported for planner review; it does not discard other verified facts. Budget uses `BigDecimal`, explicit units and ISO currency validation; ambiguous currency symbols remain unresolved unless the source provides disambiguating evidence. Dates use strict calendar parsing. Numeric/date values must match their quoted evidence. Unknown optional booleans remain null. Narrative sections are reviewable AI proposals; this does not claim fully deterministic natural-language extraction.
6. Persist the parsed candidate and provider/model/prompt/schema/pipeline identity. Candidate retention follows the event/source lifecycle, with cascading deletion; do not log source bodies or provider response fragments. Public progress responses exclude candidate contents.
7. Publish atomically only after rechecking actor membership, event authority, event/concept locks, attempt status, and an event/Understanding/plan revision fingerprint. Understanding and plan optimistic versions protect concurrent edits and generated artifacts. Late results are `SUPERSEDED` and cannot overwrite a newer state.
8. The accepted Understanding drives event facts. For a new version of the same brief, changed structured facts become decisions on the dedicated Brief contradictions page. Existing values remain in place while those decisions are pending. A different brief replaces the prior Understanding and event facts. Confirmation, client sharing prerequisites, and Big Idea generation guard pending decisions. Historical confirmations are retained.
9. Historical resolved answers only merge while their matching contradiction remains in the current document. They cannot repeatedly overwrite later source versions or direct edits.
10. Both upload forms submit the original file and optional notes. Updated-brief progress appears in a closable modal. Closing it does not cancel server work. Status is available after navigation, failures remain visible, and latest-source reprocessing is available from source history. Successful creation continues to event home for lead assignment; failed analysis directs users back to brief recovery.
11. DOCX reading preserves paragraph order and separates table cells within each row. Table labels and values remain adjacent in the text supplied to analysis; headers and footers are retained as source text.

## States

`RECEIVED → READING → ANALYZING → VALIDATING → READY_FOR_REVIEW`

Terminal alternatives: `NEEDS_INPUT`, `UNSUPPORTED`, `FAILED_RETRYABLE`, `FAILED_FINAL`, `SUPERSEDED`.

These processing states are separate from Understanding review/confirmation states. `READY_FOR_REVIEW` means usable content was published; it does not mean the brief is complete or approved.

## HTTP contract

All paths below start with `/api/v1/events/{eventId}` and resolve within the authenticated organization.

| Operation | Contract | Permission |
| --- | --- | --- |
| Submit | `POST /briefs`, multipart `rawText` optional, `file` optional; `Idempotency-Key` UUID required; 202 status object | `EDIT_CONCEPT` |
| Progress | `GET /brief-attempts/latest`; status object or null | `VIEW_EVENT` |
| Retry saved source | `POST /briefs/{documentId}/retry`; `Idempotency-Key` required; optional `{ "choice": "SAME_BRIEF" | "REPLACEMENT" }` when title identity is unclear; 202; latest source only | `EDIT_CONCEPT` |
| Replacement choices | `GET /brief-changes`; current/proposed JSON values and field paths | `VIEW_EVENT` |
| Decide replacement | `POST /brief-changes/{changeId}/decision`, `{ "useUpdated": true/false }`; idempotent terminal decision; stale acceptance conflicts | `EDIT_CONCEPT` |
| Source versions | Existing `GET /briefs` remains | `VIEW_EVENT` |

Status fields: `id`, stable `eventId`, `documentId`, `status`, `message`, `errorCode`, current `eventSlug`, `active`, `retryable`. Polling uses the stable ID once known. The former synchronous submit result and preliminary `/planning/briefs/extract-file` endpoint are retired; frontend/backend versions must move together.

## Migration, recovery and operations

- V158 adds attempt/change tables, indexes, source notes/text-read state and optimistic versions. It does not rewrite an applied migration or modify historical confirmed snapshots.
- Constant defaults avoid a bulk update of old source rows. Table alterations still need DDL locks; actual table volume/lock timing has not been measured. Apply through the repository's Flyway process before running the new application version.
- Legacy source text remains intact. Reprocessing a stored file reads its bytes on the first explicit retry; it does not append the browser's former extracted text as new notes. Plain-text sources use stored text.
- Recover an affected record through **Event Brief → Uploaded briefs → Reprocess latest source**. Empty legacy Understandings also show a recovery notice. Review differences before confirming. A locked concept must first be reopened through its existing workflow.
- Receipt rollback cleans up the file written by the transaction. A hard process death between filesystem write and database receipt can still leave an orphan file. Storage reconciliation should compare stored keys with `event_documents.storage_key`, quarantine unreferenced files with an age grace period, and obtain approval before removal. No filesystem sweep was executed or added.
- Inspect attempt status/error-code/provider counts and lease ages without exporting candidate text. An unavailable provider leaves a saved, retryable source. A scanned/unreadable document needs a text-based replacement; OCR is deferred.
- Source/attempt candidate payloads are access-controlled application data and should follow existing event retention and backup rules. No separate automatic age-based deletion policy is introduced.
- Deploy the schema and coordinated application/client change during a controlled rollout. Do not run old synchronous intake writers alongside new workers. Stop application workers to pause processing; active leases become retryable after expiry. Keep new tables and records when rolling the application back; do not drop repair evidence or resume old destructive intake behavior. Prefer roll-forward correction.

## Verification boundary

The subsystem-review skill prohibits automated tests, browser automation, and manually exercising the application. Repository rules also prohibit adding/updating tests for this task. Verification is static and non-test only. V158 has not been applied in this task; no provider request, upload, migration rehearsal, browser/console/network check, or repair of the reported event is claimed. User-owned runtime verification remains outstanding.

## 2026-09-29 refinement: brief identity and contradiction ownership

The contradiction decision above applies only when an uploaded brief is a new
version of the same document. Identity is the cover title extracted from each
saved source, not the Event name fact inside it or the filename. Title comparison
normalizes case, spacing, and punctuation while retaining substantive words and
years. When both titles are readable and match, changed Understanding facts
become decisions on Brief contradictions. Existing values remain in the draft
until the decisions are resolved; the accepted Understanding then synchronizes
to Event details. A different title is a brief replacement: the new Understanding
and Event details replace the prior brief state, and prior brief-version
contradictions are superseded. An unreadable current or updated title makes the
attempt `NEEDS_INPUT`; a planner explicitly chooses update or replacement and
reprocesses the saved source without uploading the file again.

Only those same-identity version decisions are shown in the Brief
contradictions workflow. The separate “Review flagged details” acknowledgement
workflow, its synthetic Understanding chapter, and its field-proposal behavior
are removed. Existing unclassified planning conflicts are not promoted into
Brief contradictions. V164 stores an explicit marker so the dedicated page and
its guards include only eligible brief-version conflicts.

V165 persists extracted titles on new sources and the optional identity choice
on a retry attempt. Legacy sources derive a title from saved text when possible.
For this refinement, backend `compileJava`, targeted frontend ESLint, and
`git diff --check` pass. The two supplied Access Bank documents resolve to the
same cover title despite different internal Event name values. The client
TypeScript check reports errors only in existing collaboration and coordination
test files. Backend `compileTestJava` fails because
`ApplyBriefUnderstandingEditServiceTest` references a production class that
does not exist. Tests and browser/runtime checks were not run, and V164 was not
applied. V165 has not been applied either.
