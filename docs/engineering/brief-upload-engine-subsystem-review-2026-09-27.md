# Subsystem Review: Brief Upload and Analysis Engine

## 1. Executive Summary

The engine receives a client brief, extracts its text, analyzes its facts, creates a reviewable Brief Understanding, and projects accepted event facts into the event workspace. These paths exist, but successful HTTP completion does not currently prove that analysis succeeded or that the resulting understanding contains usable information.

**The most serious defect is failure being represented as successful empty content.** OpenAI, Anthropic, and DeepSeek adapters catch extraction, classification, and normalization errors and return empty domain objects. Empty classification explicitly means `isCorporateEvent=true`. The ingestion service then marks analysis `COMPLETE`, saves an empty draft, and returns success. The configured `deterministic` fallback also deliberately returns an empty analysis. This is an evidence-backed path to the screenshots' blank chapters and unchanged “New event” identity.

**The precise trigger for event `new-event-109435` is unverified.** Static inspection cannot distinguish a provider timeout, rejected request, unavailable credentials, malformed/truncated output, an empty model response, or another ingestion problem for that particular attempt. No event database record, live request, provider response, or runtime log was inspected. The screenshots are user-supplied evidence of the symptom, not proof of its originating exception.

The previous budget patch remains an uncommitted five-file change. It only fills budget fields and its `withBudget` method preserves the other sections; the diff does not establish that it erased them. However, it is not a permanent architectural fix: stripping arbitrary characters can turn `500 million` into `500`, `1e6` into `16`, or a decimal-comma amount into a different number. It also leaves competing extraction and normalization values, inferred/review-required semantics, and historical drafts unresolved. The previous response overstated what compilation alone established.

The recommended correction is a durable intake attempt, typed analysis outcomes, source-linked candidate facts, deterministic validation and reconciliation, and an atomic publication step. The AI proposes facts; application code controls acceptance, versions, contradictions, persistence, and projections. This review proposes that design and an ordered delivery plan. It makes no application changes.

## 2. Scope

Included responsibilities: new-event brief creation, existing-event upload, file/text intake, extraction, provider orchestration, normalization, source and analysis persistence, replacement semantics, event projection, provenance, processing feedback, retry/recovery, and the handoff to chapter review.

Excluded responsibilities: rebuilding messaging, service planning, risks, Big Idea generation, client email delivery, provider procurement, or the full lifecycle. Existing downstream confirmation and sharing guards are inspected only where they allow failed ingestion to advance.

Related subsystems: event creation and authorization, Concept baseline locks, local file storage, planning contradictions, Brief Understanding review, event overview/readiness, and client review snapshots.

Evidence locators below are relative to the repository root. They name current functions as well as files so the findings remain traceable after line numbers move.

| Evidence | Implementation |
|---|---|
| E1 | `client/apps/eventorch-app/src/modules/events/_views/catalog/event-prompt-input.tsx` — `handleGenerate`, `handleFile`; `create-event-chooser.tsx`; onboarding reuse |
| E2 | `client/apps/eventorch-app/src/modules/events/_views/brief/brief-engine.tsx` — `handleSubmit`, `handleFile`; `_views/concept/brief-view.tsx` — processing dialog and success callback |
| E3 | `client/apps/eventorch-app/src/modules/events/hooks/use-corporate-plan.ts` — `useSubmitBriefMutation`; `services/corporate-event-plan.service.ts` — `submitBrief`, `extractBriefFile`; `src/lib/http/httpConfig.ts` |
| E4 | `server/src/main/java/org/i19n/eventorch/modules/event/intake/interfaces/BriefController.java` — upload/list/extract routes; `application/extraction/BriefFileExtractionService.java` |
| E5 | `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/BriefIngestionService.java` — `ingest`, `reconcileBudgetFromExtraction`, `enrichFromNormalization`, `clearStaleBriefContradictions`, `serialize` |
| E6 | `server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/{OpenAI,Anthropic,DeepSeek}CorporateEventGateway.java` — `analyze`, `extract`, `classify`, `normalize`, `sendRequest`, numeric parsers; `NoopCorporateEventGateway.analyze` |
| E7 | `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/model/{CorporateEventClassification,CorporateEventNormalization,BriefExtractionResult}.java`; `port/BriefAnalysisPipeline.java` |
| E8 | `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/BriefUnderstandingService.java` — `createOrReplaceDraft`, `confirmChapter`, `confirmAllChapters`, `confirm`; `BriefAnalysisService` |
| E9 | `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/EventProjectionService.java` — `apply`, `applyField`, `recordMetadata`; `domain/planning/EventFieldMetadata.java`; planner `EventFieldMetadataQueryService` |
| E10 | Intake `domain/planning/{BriefDocument,BriefAnalysis,BriefUnderstanding,BriefUnderstandingVersion}.java`; intake repositories; migrations V36, V37, V70, V73, V97; `shared/BaseEntity.java` |
| E11 | `server/src/main/java/org/i19n/eventorch/modules/event/planning/application/{EventService,EventPermissions,ConceptBaselineService,EventDocumentService}.java`; `infrastructure/LocalDiskFileStorageGateway.java`; `shared/infrastructure/SecurityConfiguration.java` |
| E12 | `client/apps/eventorch-app/src/modules/events/_views/concept/understanding-view.tsx`; `_views/dashboards/{brief-understanding-document,brief-understanding-provenance,budget-understanding-view}.tsx`; `_views/navigation/event-overview-page-body.tsx` |
| E13 | `client/apps/eventorch-app/src/modules/events/components/plan-generation-loader.tsx`; `types/plan-generation.ts`; server `intake/interfaces/dto/{BriefIngestionResponse,BriefDocumentResponse}.java` |
| E14 | Server planning `application/planning/SystemRulePlanningIssueService.java`; intake `BriefUnderstandingAnswerMergeService`; planning `interfaces/CorporateEventPlanController`; intake `application/review/BriefUnderstandingReviewService` |
| E15 | `README.md`, `docs/rules/backend.md`, `docs/engineering/eventorch-system-inventory.md`, previous brief-understanding review, `docs/adrs/ADR-004-big-idea-review-snapshot-and-delivery.md`, `DESIGN.md`, frontend manifest and `server/build.gradle.kts` |

Repository context: branch `vendor-portal`; five pre-existing budget edits were inspected and preserved. The existing inventory identifies BRF-001/002/003/004/006 as the relevant subsystems. The previous brief-page review explicitly excluded the AI extraction algorithm; it cannot establish engine correctness. Some documentation links in README point to absent files; available rules, inventory, and ADRs were used instead.

## 3. Current Behavioral Model

### Purpose

Convert a submitted brief into persisted planning information. In practice the same ingestion service owns source version allocation, storage, provider calls, plan mutation, assumptions, draft replacement, contradiction deletion, event projection, and metadata creation (E5). Its success criterion is reaching the end without a propagated exception.

### Actors

- Organization member with `EVENTS_CREATE`: creates a placeholder event from a brief, using the active organization and authenticated identity (E1, E11).
- Lead planner or organization event administrator: uploads/replaces a brief when `EDIT_CONCEPT` and baseline rules allow it. An approver confirms chapters through `APPROVE_PLAN` (E4, E11, E14).
- Event viewer: reads source history and understanding; cannot use upload solely by having read access (E4, E14).
- Browser: reads TXT locally or requests server file extraction, combines file text with typed notes, and submits both text and original bytes (E1–E4).
- Provider adapter: performs extraction, classification, then normalization; it has raw brief text and previous stage results. It proposes content but currently also determines whether missing facts become questions (E6, E14).
- Ingestion, persistence, and storage services: save database rows and disk files; project data and create planning issues. No durable intake worker or retry actor was found in the traced path (E5, E10, E11).
- Client: receives a downstream review snapshot after planner checks; is not an intake operator (E14).

### Entry

| Entry | Prerequisites and missing-context behavior |
|---|---|
| `/events/new`, also onboarding through `CreateEventChooserView` | Authenticated creation authority. Brief mode creates a placeholder event first. Creation failure leaves input/error; ingestion failure can leave that event saved (E1, E11). |
| `/events/{eventId}/concept/brief` → Upload brief / Add updated brief | Event context, `EDIT_CONCEPT`, editable Concept. Dialog uses event route ID; backend checks permissions and tenant-scoped event lookup (E2, E4). |
| Compatibility Understanding route / empty-state upload link | Directs the user to the Brief workspace or supplied upload callback (E12). |
| `POST /api/v1/planning/briefs/extract-file` | Authenticated request via global security; no event-specific or creation-capability annotation here. Requires supported nonempty file under 50 MB (E4, E11). |
| `POST /api/v1/events/{eventId}/briefs` | `EDIT_CONCEPT`, nonblank `rawText`, existing tenant event, editable baseline; file is optional and text is caller supplied (E4). |
| `GET /api/v1/events/{eventId}/briefs` | `VIEW_EVENT`; returns source metadata/preview, without analysis outcome (E4, E13). |
| Understanding read, edit, chapter confirm, export, and review-link endpoints | Plan permissions; these are downstream handoffs rather than independent analysis triggers (E8, E14). |

No traced endpoint retries a stored analysis attempt or reports its live stage.

### Journey

New event: choose/paste source → read file → create `New event` in a separate request → submit brief → extraction → classification → normalization → persist draft/projection → report `done` → navigate to overview, unless onboarding supplies its own continuation (E1).

Existing event: open upload modal → choose/paste source → submit → show two-step loader with phase `analyzing` → save/reconcile → close modal and toast “Brief saved.” The active page tab is retained; no explicit transition to the review tab is made in the callback (E2).

Provider exception: adapter catches it → returns empty object → next stage may continue → ingestion saves `COMPLETE` and a draft → UI reports success. A provider failure that actually escapes ingestion instead produces an error response. For new creation the placeholder event already exists; the user must open it to continue (E1, E5–E7).

Navigation away loses browser-held input and progress. It does not explicitly cancel server processing. A lost response has no attempt identifier available to the UI for determining whether publication completed (E1–E3, E13).

### Actions

| Action | Actor, precondition, result and continuation |
|---|---|
| Select/read/remove file; edit text | Browser user before submission; extensions/size checked locally, non-TXT sent for extraction. Failures show an error; file/text otherwise remain local. Blank extracted text is not given a dedicated unreadable-document outcome (E1, E2, E4). |
| Create from brief | Creator, nonblank combined text; saves placeholder then runs upload. Success routes to overview; actual failure preserves a link to the draft, disables re-creation via `createdDraft`, and requires navigation (E1). |
| Upload/update brief | Concept editor; adds source version and analysis, replaces draft, resets confirmations, clears Big Idea on v2+, syncs issues, projects event. Success closes modal; errors restore input view when propagated (E2, E5). |
| Read versions/source evidence | Viewer; sees saved source metadata and event field metadata. Evidence is grouped by field and urgency, not selected source version (E9, E12, E13). |
| Retry | No stored-attempt retry. User resubmits or opens the draft, potentially creating another version/provider run (E1–E5). |
| Cancel/close | Before processing, closes modal. During processing the dialog ignores close; there is no backend cancellation command (E2). |
| Edit/confirm/share understanding | Editor/approver, persisted draft and editable baseline. Chapter confirmation checks chapter ID and editability, not ingestion validity; sharing checks existence and chapter confirmations (E8, E14). |

### States

UI: `isReadingFile`, mutation pending, `isGenerating`, `createdDraft`, `isBriefProcessing`; phase `creating-event | analyzing | done`; local error or success toast (E1–E3, E13).

Analysis: string `PENDING | COMPLETE | FAILED`. Plan enum includes `DRAFT`, `EXTRACTION_PENDING`, `EXTRACTION_COMPLETE`, `NEEDS_PLANNER_REVIEW`, `UNSUPPORTED_EVENT_TYPE`, `FAILED_EXTRACTION`; the extraction pending/complete/failed plan values have no active assignments in the inspected source search. Ingestion sets `NEEDS_PLANNER_REVIEW` on success (E5, E10).

Understanding: `DRAFT | UNDER_REVIEW | CHANGES_REQUESTED | CONFIRMED`; chapters stored separately. Presence of a response object is used as `hasUnderstanding` (E8, E12).

Access: authenticated/unauthenticated, allowed/forbidden, editable/Concept locked. Missing, failed, rejected, and incomplete analysis are not represented distinctly in the UI's understanding-presence check.

### Transitions

Provider-stage failures can transition to empty domain success. Both valid and empty normalizations transition to `COMPLETE` and `DRAFT`. A reupload resets review state before any semantic quality check. Propagated exceptions write `FAILED` and rethrow inside the same transaction, so that failure write can roll back along with ingestion data (E5).

Chapter confirmations can progress an empty persisted draft because guards check permissions, editability, and chapter identifier rather than analysis success/content validity (E8). No transition resumes an interrupted attempt.

### Feedback

The two-step loader derives progress from browser phase, not backend stages. Updating an existing brief still presents “Create event draft” as complete. Its completion text promises the Brief workspace, whereas default creation code navigates to overview (E1, E13).

Blank persisted chapters show “Not captured in the brief,” incorrectly implying the source omitted information when processing may have failed. An object existing also exposes chapter confirmation and updated-upload language. Overview may recommend lead assignment based on the brief-confirmation blocker even when analysis produced no facts (E12).

### Rules

File readers accept TXT/DOC/DOCX/PPT/PPTX/PDF, reject empty files and files over 50 MB, and perform text extraction without OCR. There is no structured extracted-text completeness result; scanned PDFs can yield empty text (E4). Multipart request limit is also 50 MB, although submission includes both bytes and extracted text.

The submit endpoint requires nonblank text but does not rederive that text from the attached file or bind it to a server-issued extraction receipt. Source type is an unconstrained string at the controller. Content size, schema validity, semantic coverage, and successful upstream stages are not acceptance guards (E4–E7).

Ingestion enriches extracted fields from normalization, then separately projects those fields. The budget patch fills some missing normalization values in the reverse direction. No common rule resolves disagreement between two present values (E5, E9).

`SystemRulePlanningIssueService` filters AI-supplied questions against a field allowlist; it does not independently examine canonical missing values. Its gap list can therefore be empty even when all sections are empty (E14).

### Permissions

Upload/list and understanding endpoints have method-level capabilities. Upload also resolves the event within the active tenant. `EDIT_PLAN` maps to `EDIT_CONCEPT`; lead planners and organization event managers govern Concept, while delivery leads, collaborators, reviewers, and observers do not acquire upload authority from viewing (E4, E11, E14).

File extraction has authentication but no workflow capability check. Plan-based authorization and UUID resolution deserve explicit tenant ownership checks at future attempt boundaries; this review does not claim a demonstrated cross-tenant exploit. Automated work currently executes synchronously under request context, so there is no worker authorization contract (E11).

### Failure Paths

Provider failures are swallowed; exhausted continuation loops return best-effort partial JSON, then parsing may fail into an empty normalization. A missing provider property can select the no-op adapter; local checked-in configuration selects OpenAI, but the running process's effective configuration was not inspected (E6).

One transaction covers database writes, disk storage, and sequential external requests. Each provider call can wait 90 seconds, with up to three continuations per stage. Disk writes are not rolled back with JPA, and the ingestion path has no compensating delete. Version allocation is `count + 1`; the unique `(event_id, version_number)` constraint prevents duplicate versions but concurrent submissions can collide. Event has optimistic versioning; Understanding and BaseEntity do not provide an equivalent revision guard (E5, E6, E10, E11).

No idempotency key, durable deadline, source hash, provider/model version on the attempt, error code, stored extracted-field set, or resumable stage appears in `BriefAnalysis`. Original classification and normalization snapshots exist; `pipelineVersion` remains `v1` (E10).

### Exit

Successful new creation exits to overview/onboarding continuation; successful updates close the modal in place. Actual upload failure retains browser input while mounted; new creation leaves a saved draft. Navigation/session loss has no resumable intake UI. Approved Understanding versions remain separate records, but reupload mutates current draft and deletes open contradiction rows before a successful candidate has been explicitly accepted (E1, E2, E5, E8, E10).

## 4. State Transition Map

CURRENT BEHAVIOR:

| Current state | Trigger / actor | Next state | Guard, side effects, feedback, failure |
|---|---|---|---|
| Input ready | Create / creator | Saved placeholder | Creation claim; saves event before ingestion; failure stays in form. |
| Existing event / placeholder | Submit / editor | Analysis `PENDING` inside transaction | Nonblank text, capability, baseline; file write and source insert; browser shows analyzing. |
| `PENDING` | Provider returns valid result | Analysis `COMPLETE`, plan `NEEDS_PLANNER_REVIEW`, Understanding `DRAFT` | No semantic acceptance gate; replacement/projection/issue effects; success navigation or toast. |
| `PENDING` | Provider throws but adapter catches | Same success states, possibly empty content | Empty classification is supported; original exception only logged. |
| `PENDING` | Exception escapes | Attempted `FAILED` write, then transaction rollback | Error returned; failure row may not survive; separate placeholder or disk file can remain. |
| Prior draft | Accepted HTTP reupload | New current draft; confirmations reset | Big Idea cleared v2+; unresolved contradictions deleted; no validity check protects prior draft. |
| Persisted empty draft | Confirm chapter / approver | Chapter confirmed | Valid chapter ID/editability; no analysis-validity guard. |
| Any in-flight browser state | Navigate/expire/disconnect | UI context lost; server outcome uncertain | No resume identifier or cancellation handshake. |

CORRECTED BEHAVIOR (proposed attempt states, distinct from review status):

`RECEIVED → READING → ANALYZING → VALIDATING → READY_FOR_REVIEW`

`READING → NEEDS_INPUT` for unreadable/empty source; `ANALYZING → FAILED_RETRYABLE | FAILED_FINAL | UNSUPPORTED`; `VALIDATING → NEEDS_INPUT | READY_FOR_REVIEW`; authorized retry creates a new attempt for the same saved source; publication with stale revision becomes `SUPERSEDED`. Optional cancellation ends in `CANCELLED` only after the backend guarantees the result cannot publish. Backend owns each transition, persisted outcome, and continuation eligibility.

## 5. Workflow Map

CURRENT: file/text → optional extraction request → browser-supplied text → separate event creation if needed → ingestion transaction → three AI stages → unchecked normalization saved as draft → independent extracted-field event projection → generic success → chapter review.

CORRECTED: authorize intake → save immutable source and attempt → read text with source locations → provider proposes schema-bound facts → validate and canonicalize facts → build candidate Understanding → compare with accepted revision → atomically publish candidate, accepted facts, provenance, and typed contradictions → show ready/recovery outcome.

New event success continues to lead-planner assignment when missing, then Brief review. Updated-brief success continues to the first affected chapter or contradiction resolution when required, preserving a way back to source history. Processing failure stays on the attempt recovery view and never advances to confirmation.

The same accepted fact version must drive event details and the current Understanding. An unresolved changed fact remains a visible candidate; the accepted value remains consistent across both views until the planner decides. No new broker or state-machine library is required: Spring services, PostgreSQL attempt records, and a bounded worker are sufficient for durable execution and resumption.

## 6. Gap Analysis

| ID | Category | Problem | Evidence | Impact |
|----|----------|---------|----------|--------|
| G1 | Unsafe | Provider errors and missing configuration become empty successful domain results; unknown classification becomes supported. | E6 `extract/classify/normalize`; E7 `CorporateEventClassification.empty`; no-op `analyze` | Blank drafts can be reported as analyzed. Highest priority. |
| G2 | Missing | No schema/semantic acceptance gate before `COMPLETE`, draft replacement, or downstream confirmation. | E5 `ingest`; E8 `confirmChapter`; E14 review guards | Invalid data can enter review and sharing. |
| G3 | Fragile | Failure tracking and slow external calls share the transaction that rolls back on error. | E5 `@Transactional ingest` and catch/rethrow; E6 timeouts | Failure evidence can disappear; prolonged connection/transaction use. |
| G4 | Inconsistent | Normalization and extracted fields independently populate Understanding and event. | E5 `enrichFromNormalization`, E9 projection, budget patch | Budget, dates, audience or identity can diverge across screens. |
| G5 | Unsafe | Budget patch deletes arbitrary nonnumeric characters and retains present disagreements. | E5 `parseCurrencyAmount`, E6 `doubleObjValue`; E7 `Budget(Double)` | Silent wrong amounts; finite/locale/magnitude/precision rules absent. |
| G6 | Unsafe | Empty/failed-normalization reuploads can replace a good current draft and clear confirmations/Big Idea; stale contradictions are deleted. | E5 reupload branch; E8 `createOrReplaceDraft` | Existing planner work and active review context can be lost or invalidated. |
| G7 | Missing | No idempotent attempt, status endpoint, saved-source retry, or restart recovery. | E3/E4 API contracts; E10 analysis entity; E13 response | Repeated runs, duplicate versions, stranded drafts, ambiguous disconnects. |
| G8 | Fragile | `count + 1` version allocation; no Understanding revision guard against uploads versus edits. | E5 version calculation; E10 V36/BaseEntity/Understanding | Unique conflicts or stale draft overwrite; Event version alone is insufficient. |
| G9 | Inconsistent | A populated response object is treated as a usable brief; empty sections say “Not captured.” | E12 `hasUnderstanding`, content branch; E13 loader | Technical failure is presented as absent source information. |
| G10 | Missing | Analysis success/error and stage are absent from upload/source-list DTOs. | E13 DTOs; E10 analysis fields | UI cannot distinguish source saved, analysis failed, and review ready. |
| G11 | Leaky | Submission trusts browser-returned text and independently attached original file. | E1/E2 combining source; E4 `submitBrief` | Claimed evidence and analyzed content need not match. |
| G12 | Fragile | Source reader lacks empty-text/OCR distinction, bounded extracted-text contract, and separate file-plus-text request budget. | E4 file reader; application multipart settings | Blank scans and large readable files have unclear recovery. |
| G13 | Inconsistent | Metadata is appended with no `sourceBriefId` set by projection; query combines event history, UI chooses urgency. | E9 `recordMetadata`, query; E12 provenance grouping; E10 metadata schema | Old evidence/disputes can describe a newer draft; “confirmed” does not establish draft completeness. |
| G14 | Contradictory | “System” gaps originate in AI question output; generic questions survive despite intended contradiction-focused workflow. | E14 `syncFromNormalization`; E5 comments | Missing-fact gating is nondeterministic; user semantics remain inconsistent. |
| G15 | Fragile | Local files are written inside a database operation without rollback cleanup. | E11 document store/local disk; E5 failure path | Orphaned files after failed ingestion. |
| G16 | Duplicated | Three adapters duplicate analysis orchestration, prompts and parsers; two forms duplicate intake logic. | E1/E2/E6 | Fixes and failure handling drift by provider or entry point. |
| G17 | Ambiguous | Extraction has authentication but no create/edit capability context; future worker tenancy/revocation rules are absent. | E4/E11 | New processing APIs need explicit authority boundaries before introducing background work. |
| G18 | Missing | No durable extraction candidates, schema/model/prompt fingerprints or structured diagnostic reason on attempts; serializer also returns `{}` on failure. | E5 `serialize`; E10 analysis entity; E6 warning logs | Exact cause cannot be reliably reconstructed or repaired without another AI run. |

## 7. Corrected Behavioral Model

### Purpose

Produce a source-backed, reviewable candidate and a truthful processing outcome for every accepted upload. A processing failure must not appear as a valid blank brief or change the accepted planning baseline.

### Actors

Creators start intake; Concept editors upload/retry; viewers inspect status and published facts; approvers review accepted content. A scoped worker processes one durable attempt. Providers propose facts. Application validators and publishers own acceptance and side effects. Clients remain downstream review actors.

### Entry

New-event and update forms use one intake contract. A source is either server-extracted uploaded bytes or pasted text; additional planner notes are separately labeled. A capability-scoped source receipt binds processing to its event/organization and hash. Existing upload routes may adapt to the new use case during rollout; new status/retry endpoints must require the same resource ownership.

### Journey

Accept source and return attempt identity → show actual stage → validate candidate → publish reviewable result → continue to the required next step. Refresh/revisit resumes the same attempt. A failed attempt offers retry of its stored source, replacement file, or return to prior brief. An updated brief is explicitly a replacement document by default, matching current behavior; omitted fields must be shown as omissions/removal candidates rather than silently inherited.

### Actions

Submit returns the same attempt for a repeated idempotency key with identical content; reuse with different content is rejected. Retry reuses source identity and creates an auditable attempt. Read status is available to authorized viewers. Edit and confirmation target a revision. Choosing a contradiction value updates canonical accepted facts and every projection atomically. Closing a progress modal means leaving the view, not cancelling work; cancellation is a separate supported command only if implemented.

### States

Separate three concepts: source receipt/version, processing attempt status, and Understanding review status. `READY_FOR_REVIEW` means successful supported analysis with usable, traceable content, not complete planning information or client approval. A valid incomplete brief can be reviewed with explicit missing-fact notices. A wholly empty, invalid, or unverifiable candidate cannot be ready.

Represent individual fact states as explicit, inferred, missing, ambiguous, conflicting, or invalid. Unknown boolean requirements remain unknown rather than becoming `false`. Extraction confidence must not double as planner/client confirmation.

### Transitions

Persist receipt in a short transaction; process outside that transaction; persist bounded stage results/failure separately. Publish only after validation in a short transaction checking source identity, expected current revision, event lock, and continued authority. If another edit/upload won, retain the candidate as superseded instead of overwriting current work. Only publication changes current draft, accepted projections, and relevant review invalidations.

### Feedback

Show “Brief saved — reading document,” “Analyzing the brief,” “Checking the extracted details,” and “Ready to review” from server state. Failure explains the actionable cause: unreadable document, temporary analysis failure, unsupported brief, or invalid result. Keep a persistent recovery action and attempt reference. Empty fact text is reserved for successful analysis that did not find that fact. Confirmation stays unavailable for failed or incomplete processing.

### Rules

1. A non-error HTTP response from a provider is not sufficient acceptance; validate response completion, schema, supported classification and meaningful evidence-backed content.
2. Use one canonical fact representation: field path, typed value, original text, currency/unit where applicable, evidence location, source version, certainty and review state.
3. Use exact decimal money. Parse recognized formats explicitly, handle known magnitude words deliberately, validate ISO currency, bounds, signs and finiteness, and mark ambiguous locale/range formats for review. Never manufacture a number by deleting arbitrary text.
4. Normalize dates, attendance and other critical fields with shared deterministic components. The same validated candidate always produces the same canonical values and comparison result. Repeated AI requests themselves cannot be promised identical; record their outputs and versions.
5. Build Understanding and event projection from accepted canonical facts. Model changed/unresolved candidates separately; compare against accepted Understanding revisions, not an independently mutable event mirror.
6. Compute missing required facts from canonical values using explicit rules. Keep these notices separate from brief contradictions; ordinary team questions belong in messaging.
7. Do not silently publish unsupported, failed or empty analysis. Preserve the last accepted baseline and original source.
8. Repair legacy records only from version-matched source evidence or a new audited processing attempt; never fill from unrelated current event values or silently rewrite approved historical snapshots.

### Permissions

Retain existing Concept edit and approval capabilities. Bind every source, attempt, status read, retry and publish to tenant and event ownership. For pre-event extraction, require creation authority; for an existing event, require its edit capability. Workers receive explicit organization/event/actor IDs and recheck publish eligibility; they must not rely on a request-thread tenant context or browser flags.

### Failure Paths

Provider unavailability, timeout, refusal, quota error, malformed/truncated output and schema rejection become typed failures. Bound transient retries with a deadline; never concatenate truncated JSON into accepted content without complete validation. Invalid input and unsupported briefs do not automatically retry. A lost response retrieves the existing attempt. Storage/database partial outcomes retain cleanup/reconciliation records. Restart recovery reclaims abandoned attempts with a lease; one attempt may publish at most once.

### Exit

Successful new intake hands off to missing lead-planner assignment, then review. Successful update opens affected review work. Failure keeps a saved source and recovery view; previous good content remains available. Navigation/session expiry preserves server work and allows authorized resumption. Historical and approved versions remain intact.

## 8. Permission Matrix

| Capability | Actor | Allowed | Conditions |
|------------|-------|---------|------------|
| Create event from brief | Organization creator | Current and proposed: yes | Active organization and `EVENTS_CREATE`; publish remains event scoped. |
| Upload/update | Lead planner or organization event manager | Current and proposed: yes | `EDIT_CONCEPT`, matching organization, editable baseline. |
| Read sources/Understanding | Authorized event viewer | Current and proposed: yes | `VIEW_EVENT` / plan `READ`; enforce tenant ownership explicitly. |
| Extract file before event exists | Authenticated user | Current: globally authenticated; proposed: creator capability required | Scoped temporary source receipt and bounded input. |
| Retry saved attempt | Concept editor | Proposed | Same event/source ownership; retryable outcome and current authority. |
| Process source | Worker | Proposed | Explicit tenant/event/attempt scope; least authority needed. |
| Publish candidate | Application service | Proposed | Valid result, expected revision, editable event, active authorization; atomic commit. |
| Edit accepted interpretation | Concept editor | Current and proposed: yes | `EDIT_PLAN` maps to `EDIT_CONCEPT`; revision check proposed. |
| Confirm chapters/share | Approver | Current and proposed: yes | `APPROVE_PLAN`; proposed successful-ingestion validity guard in addition to current chapter/baseline checks. |
| Upload as delivery lead/collaborator/reviewer/observer | Read/operational roles | No solely from those roles | Organization-level grant may independently apply. |
| Client confirmation | Scoped client reviewer | Existing downstream capability | Valid current review snapshot/token; not an upload permission. |

## 9. Failure Matrix

| Failure | Resulting State | User Feedback | Recovery |
|---------|-----------------|---------------|----------|
| Empty/corrupt/unsupported file | Current: read error or empty extracted text; proposed: `NEEDS_INPUT` | Identify unreadable/unsupported source; no ready claim | Replace file or paste readable text; retain source where appropriate. |
| Scanned PDF without readable text | Current: blank extraction can disable submit; proposed: `NEEDS_INPUT` | “This PDF has no readable text.” | Request text-based document or pasted text; OCR is a separate decision. |
| Provider not configured/unavailable | Current: possible empty success; proposed: explicit failed attempt | “Brief analysis is unavailable.” | Restore provider, retry same source; never use no-op as success. |
| Provider timeout/quota/transient network failure | Current: swallowed empty result possible; proposed: bounded retries then `FAILED_RETRYABLE` | Persistent retry status and saved-source assurance | Retry with same source and a new attempt. |
| Refusal/invalid/truncated response | Current: empty normalization possible; proposed: schema failure | “We could not produce a reliable brief summary.” | Limited repair/retry; retain diagnostics and prior accepted version. |
| Ambiguous/conflicting budget or dates | Current: parser/coercion or independent values; proposed: candidate needs decision | Show competing original values and evidence | Planner resolves typed contradiction; no guessed accepted value. |
| Valid partial brief | Current: indistinguishable from failed empty sections; proposed: `READY_FOR_REVIEW` with explicit omissions | Missing-fact notices appropriate to workflow | Planner completes required facts before later gates. |
| Whole candidate empty | Current: `COMPLETE` draft possible; proposed: failed validation | No chapter-confirm action; clear retry | Reprocess stored source or replace unreadable source. |
| Reupload fails | Current: propagated exception rolls back; swallowed error can replace content; proposed: prior baseline retained | Update failed, existing brief still available | Retry failed candidate; do not reset prior confirmations on failure. |
| Duplicate submit/lost response | Current: uncertain outcome/new version; proposed: same idempotent attempt | Existing attempt status | Resume status; no duplicate publication. |
| Concurrent upload/edit | Current: unique conflict or overwrite risk; proposed: `SUPERSEDED`/revision conflict | Another revision became current | Review candidate against latest accepted version. |
| Database failure after disk write | Current: orphan risk; proposed: recorded reconciliation/cleanup | Source save incomplete | Retry storage safely or clean orphan according to retention. |
| Unauthorized/locked/missing event | Current: forbidden/conflict/not-found; proposed: same typed rejection | State-specific explanation | Authorized planner or proper baseline reopening; no retry loop. |
| Navigation, session expiry, process restart | Current: local state lost; proposed: durable active/failed attempt | Resume after authorization; distinguish viewing from cancellation | Recover leased processing or retry saved source. |

## 10. Implementation Plan

### Behavioral correctness

**Order 1, containment.** Problem: G1/G2 allow empty-success publication. Desired behavior: fail explicitly before replacing any draft; reject provider/no-op failure and wholly invalid results; prevent failed analysis from chapter confirmation/sharing. Affected: E4–E8/E14 and error mapping. Dependencies: typed analysis result and minimal content validator. Risk: legitimate sparse briefs must remain distinguishable from processing failures. This is the first delivery slice, not a broad rewrite.

### State model

**Order 2.** Problem: G3/G7/G10 hide progress and lose failure records. Desired behavior: durable source/attempt lifecycle independent of review status, idempotent submission, stored-source retry and resumable reads. Affected: E5/E10/E13, new attempt/status port and additive Flyway migration. Dependencies: order 1; documented transition and ownership contract. Risk: existing `COMPLETE` records cannot be assumed valid; backward-compatible read mapping and legacy classification are necessary.

### Business rules

**Order 3.** Problem: G4/G5/G13/G14 allow inconsistent facts and guessed money. Desired behavior: one typed fact schema, evidence lineage, exact decimal parsing, explicit unknowns, deterministic required-field checks and version comparison. Affected: E5/E7/E9/E14; replace the five-file budget workaround through this canonical path. Dependencies: source/attempt identity. Risk: contract changes to money/unknowns and handling of previously malformed values; preserve approved snapshots and map old data explicitly.

### Permissions

**Order 4, before exposing new operations.** Problem: G17 and future background execution lack a complete authority contract. Desired behavior: explicit tenant/event checks for submit/status/retry/source access and publication; event creator capability for pre-event extraction. Affected: E4/E11, new attempt controllers/worker context. Dependencies: attempt identifiers and publication rules. Risk: authorization can change during processing; retain failed/superseded outcome rather than publishing after revocation.

### API/backend

**Order 5.** Problem: G3/G6/G8/G11/G15 make long requests and replacement fragile. Desired behavior: server-owned source extraction, short receipt transaction, processing outside database transaction, bounded durable worker, atomic publication with revision comparison, storage reconciliation and per-event serialization. Return attempt ID/status (`202` for queued work), expose status and retry; UI polls or reuses an existing suitable status channel. Affected: E4–E11/E13 and additive persistence contracts. Dependencies: orders 1–4. Risk: interruption between file write/receipt and publication, racing attempts, and delayed lock changes. Use PostgreSQL attempt claims/leases and existing Spring execution facilities; introducing a separate broker is not justified by this review.

**Order 6, recovery.** Problem: earlier empty/missing-budget drafts remain wrong after a future-only fix. Desired behavior: find suspect attempts and reprocess their stored sources through the corrected path; preserve user edits and confirmed history, record repair provenance, compare results before promotion. Affected: E5/E8/E10; source history and retry use case. Dependencies: safe publication and canonical facts. Risk: old metadata is not reliably version-linked, so it is insufficient to silently fill historical drafts. The reported event is a recovery candidate, not a record to overwrite from its current event overview.

### UI

**Order 7.** Problem: G9/G10/G16 make empty success look reviewable and split the entry journeys. Desired behavior: shared intake controller used by both forms, existing modal progress pattern for updates, actual attempt state, persistent failure/retry and refreshed success navigation. Affected: E1–E3/E12/E13. Dependencies: status/retry APIs. Risk: losing mounted file/input state, stale query caches, slug changes and returning to the wrong tab. After new success guide assignment then review; after update success open affected review work. Do not present lead assignment as recovery for failed analysis.

### Feedback/errors

**Order 8; basic error feedback ships with order 1.** Problem: generic success/absence wording masks errors and recovery. Desired behavior: specific saved/processing/failed/ready labels, supported retry guidance and attempt reference; server logs attempt/stage/provider/error category without full sensitive brief content. Affected: E6/E12/E13 and shared error mapping. Dependencies: typed outcomes. Risk: exposing provider internals or confusing missing brief facts with technical failure. Stop logging request-body fragments for intake; retain access-controlled diagnostics under an explicit retention policy.

### Cleanup/refactoring

**Order 9, after coherent behavior is implemented.** Problem: G16/G18 and layer violations allow future drift. Desired behavior: thin provider transport adapters, one analysis orchestrator, stateless validators/canonicalizers, application ports for storage/persistence, no success-valued no-op brief engine, removal of duplicate parsers and obsolete status paths. Affected: E5–E7 and both intake forms. Dependencies: earlier slices. Risk: gateways also serve Big Idea/budget features; isolate the brief adapter changes and preserve those contracts. Record the consequential publication/state decision in an ADR and update the subsystem inventory after implementation, without claiming runtime verification prematurely.

## 11. Verification Boundary

No automated tests, manual tests, or browser validation were performed because the developer will test manually, as required by the invoked subsystem-review skill. No application/API requests, database reads/writes, provider calls, reuploads, or process restarts were performed in this review. The supplied URL was treated as the affected route; it was not opened.

Evidence is static repository inspection, manifests/rules/ADRs/inventory, the five-file existing diff, and the supplied screenshots. Documentation checks are separate from runtime validation. The prior turn's compilation/test attempt is not runtime evidence for this review and does not prove the upload pipeline works.

The exact cause of this particular upload, the running provider configuration and request outcome, and existing stored-source recoverability remain unverified. This report contains recommendations only. The subsystem-review working contract says, “Do not implement changes unless the developer explicitly asks for implementation after the review.” Application changes are therefore deferred under the requested review workflow; no further approval requirement is inferred.

## 12. Open Questions

1. **What failed for `new-event-109435`?** Unclear from current implementation and supplied screenshots. Correlate its saved source/analysis and provider diagnostics when runtime investigation is authorized outside this static review. Do not assume the budget patch caused the empty result.
2. **What qualifies as reviewable?** Recommend successful supported classification plus schema-valid, source-backed substantive content and no processing failures; explicitly incomplete briefs remain reviewable. Missing planning prerequisites should block the relevant later action, not erase otherwise useful extraction.
3. **How should updates treat omitted information?** Recommend explicit replacement-document semantics, with omissions visible as change candidates. A future “supplement this brief” mode should be a separate user choice, not an implicit merge.
4. **Should analysis survive navigation?** Recommend yes, with durable attempt state and bounded worker recovery. Closing a modal should preserve work. Defer true cancellation unless required; never label mere dialog closure “cancel processing.”
5. **How should old broken drafts be recovered?** Recommend saved-source reprocessing with revision checks and preserved planner edits; never silently modify confirmed history. If source is absent/unreadable, ask for a replacement document for that record.
6. **Is OCR required now?** Recommend a clear scanned-document recovery state first. Add OCR only as a deliberate capability with language, size, privacy and cost requirements.
7. **What does deterministic mean here?** Recommend deterministic validation, parsing, version comparison and publication for a recorded candidate. AI extraction may still vary; capture provider/model/prompt/schema versions and candidate output rather than claiming temperature or regexes guarantee identical understanding.
