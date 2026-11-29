# Subsystem Review: Brief Builder to Brief Understanding Intake

## 1. Executive Summary

This subsystem turns an explicitly selected, saved public brief revision into an authenticated event source and a draft Brief Understanding. The review was completed from repository evidence before implementation. The user explicitly requested both analysis and correction; implementation is now complete according to the ordered plan below. Static check results are recorded in section 11; manual verification remains outstanding.

CURRENT BEHAVIOR: ordinary uploads use document reading, provider extraction/classification/normalization, the fact compiler and guarded publication. Generated briefs enter the same attempt table but bypass reading and provider analysis through `GeneratedBriefMapper`, `compileAuthored`, and generated-only metadata overrides. Their worker starts at `VALIDATING`. The builder waits for completion and opens event overview rather than the Brief review. This is a second interpretation engine with different output and recovery semantics, not merely a presentation difference.

CORRECTED BEHAVIOR: render the chosen revision with the existing DOCX exporter, submit that file to ordinary durable intake, and use the identical reader, analysis pipeline, compiler, publication and review layout. Retain the original authoring snapshot solely as source audit evidence. Keep generated-origin labels separate from processing policy. Show the existing intake progress composition and automatically open Concept / Brief only after `READY_FOR_REVIEW`.

Runtime behavior remains unverified by this review. The developer owns manual verification.

## 2. Scope

Included responsibilities: authenticated generated-brief conversion, immutable source receipt, file extraction, provider analysis, compilation, publication, persisted progress/retry, builder continuation, and the handoff into the existing Brief Understanding review.

Excluded responsibilities: changing the authoring generator or eligibility policy, redesigning exports, downstream chapter/client approval, changing event permissions, provider selection, infrastructure, and rewriting existing Understanding/history.

Related subsystems: public authoring/session retention (BRF-007), event creation (EVT-001), file extraction (BRF-002), corporate analysis (BRF-003), understanding/provenance (BRF-004/006), document storage (X-012), authentication and onboarding.

Evidence paths are relative to the repository root. Function/class locators describe the pre-change implementation even when the correction removes them.

| ID | Evidence |
|----|----------|
| E1 | `client/apps/eventorch-app/src/features/brief-builder/components/brief-handoff.tsx`: `BriefHandoff`, `create`, receipt polling, completion effect; `brief-builder.tsx`: draft query, busy/edit/refinement/delete state. |
| E2 | `client/apps/eventorch-app/src/app/api/brief-builder/[...path]/route.ts`: `proxy`, import authentication, capability forwarding, request/response bounds. |
| E3 | `server/src/main/java/org/i19n/eventorch/modules/event/intake/interfaces/GeneratedBriefImportController.java`: authenticated create/resolve routes. |
| E4 | `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/ImportGeneratedBriefService.java`: `importDraft`, `resolve`, `authorize`. |
| E5 | `server/src/main/java/org/i19n/eventorch/modules/briefauthoring/application/BriefDraftService.java`: `handoff`, `owned`, revision/eligibility/purpose guards; `infrastructure/JdbcBriefDraftStore.java`: `convert`, `cleanup`. |
| E6 | `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/BriefAttemptService.java`: `submit`, `retry`, `latest`; `interfaces/BriefController.java`: event capability annotations. |
| E7 | `server/src/main/java/org/i19n/eventorch/modules/event/intake/infrastructure/BriefAttemptPersistence.java`: `receive`, `claim`, `attachAuthoringSnapshot`, `saveText`, `actorCanPublish`, `revision`; `application/port/BriefAttemptStore.java`. |
| E8 | `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/BriefAttemptProcessor.java`: `process`; `infrastructure/BriefAttemptWorker.java`: bounded worker/lease claims. |
| E9 | `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/GeneratedBriefMapper.java`: direct field mapping and assumption conversion; `application/extraction/BriefFactCompiler.java`: `compile`, `compileAuthored`. |
| E10 | `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/BriefFileExtractionService.java`: `extract`, `extractDocx`; `DefaultBriefAnalysisPipeline.java`: `analyze`. |
| E11 | `server/src/main/java/org/i19n/eventorch/modules/event/intake/application/extraction/BriefIngestionService.java`: `publish`, snapshot-dependent metadata override, `requireResolvedIdentity`; `application/EventProjectionService.java`: source/evidence projection. |
| E12 | `client/apps/eventorch-app/src/features/concept/components/brief-view.tsx`: polling completion/recovery, shared AppDialog, chapter review; `plan-generation-loader.tsx`; `features/event-catalog/components/event-prompt-input.tsx`: ordinary receipt flow. |
| E13 | `server/src/main/java/org/i19n/eventorch/modules/briefauthoring/infrastructure/BriefDraftDocumentGateway.java`: `export`; `domain/BriefField.java`: planning paths; `application/port/BriefDraftExportPort.java`. |
| E14 | `server/src/main/resources/db/migration/V179__public_brief_authoring.sql`: unique conversion, authoring snapshot and generated source origin; `EventService.createEvent`: `EVENTS_CREATE`; `shared/infrastructure/SecurityConfiguration.java`: authenticated import namespace. |
| E15 | `docs/adrs/ADR-005-durable-brief-intake.md`, `ADR-030-public-brief-authoring-and-structured-handoff.md`, `ADR-031-reference-informed-brief-authoring.md`, `docs/engineering/eventorch-system-inventory.md`, root `AGENTS.md`, backend rules and manifests. |

Branch at review: `vendor-portal`. Existing PDF/DOCX redesign changes and the seed-script edit are preserved. README references some absent architecture/index files; existing ADRs, backend rules and the subsystem inventory provide the available architecture evidence.

## 3. Current Behavioral Model

### Purpose

Convert an owned public revision into one tenant event and a reviewable Understanding. Intake orchestration also interprets authoring field semantics through a private alternate mapper, mixing source authorship with interpretation. [E4, E8–E9]

### Actors

- Public author: generate/edit/save/export a private draft; cannot create tenant events while anonymous. Requires the guest capability. [E2, E5]
- Authenticated planner organization member: choose a workspace and create an event with `EVENTS_CREATE`; must also have `EDIT_CONCEPT` on the created event. Conversion replay is scoped to the original actor and organization. [E4, E14]
- BFF: forwards capability and authenticated token separately; never grants event permission merely from draft possession. [E2]
- Intake worker: claims durable attempts, rechecks membership/publish authority, invokes the selected interpretation branch, and guards publication against newer edits/locks. [E7–E8]
- Corporate provider: handles uploaded/pasted sources; never participates in the generated branch. [E8–E10]
- Planner/client reviewers: operate only after draft publication; generation/import does not confirm chapters or client approval. [E11–E12]

### Entry

`/` and `/brief-builder` create public drafts. `/brief-builder/{id}?continue=1&revision=N` carries explicit handoff intent through login/registration. `POST /api/brief-builder/imports` proxies to `POST /api/v1/brief-draft-imports`; GET conversion resolution does not create an event. Ordinary files/text enter `POST /api/v1/events/{eventId}/briefs`. Both routes persist a source/attempt; only the latter's worker branch analyzes the source. Retry enters `/briefs/{documentId}/retry` for the latest saved source. Missing capability, stale revision, wrong workspace, unsupported eligibility or insufficient purpose stop conversion. [E1–E7]

### Journey

Generated: save revision → choose Use in Eventorch → authenticate/workspace choice → explicit create → render TXT → atomically create event/source/attempt/conversion → attach snapshot and mark text ready → worker jumps to validation → map fields/compile without inference → publish → builder opens event overview. Failed work leaves event/source and an Open event recovery action. [E1, E4, E7–E9]

Uploaded: select file/paste text → create event if needed → save source/attempt → read file → extract/classify/normalize → compile → guarded publication → normal Brief review. Closing/navigating away does not cancel durable work. Latest source can be retried without uploading again. [E6–E8, E10–E12]

### Actions

| Action | Actor, guard, behavior, result, feedback and continuation |
|--------|---------------------------------------------------------|
| Save/export | Draft owner; current revision/capability; persist or render selected saved revision; failures keep prior revision; stays in builder. [E5, E13] |
| Use in Eventorch | Author; saved supported revision and purpose; records continuation URL; no tenant side effect until explicit create. [E1, E5] |
| Authenticate/switch workspace | User; valid session/membership; restores selected draft context; failure stays recoverable. [E1–E2] |
| Create/import | Authorized planner; revision/capability/eligibility and creation rights; atomic event/source/attempt/conversion; returns 202; builder polls. Replays resolve original event. [E4–E7] |
| Process/publish | Worker; active lease, actor access, current revision and unlocked Concept; interprets one of two ways; success `READY_FOR_REVIEW`, otherwise durable failure. [E7–E11] |
| Open/recover | Original actor/workspace; conversion read; navigates to overview on success or Brief on failure; builder can resolve after a lost response. [E1, E4] |
| Retry source | Concept editor; latest source, no active attempt, editable event; new attempt on same source; generated snapshot still selects alternate interpretation. [E6, E8] |
| Cancel/abandon | Leave builder/progress; no intake cancellation is promised; saved source and conversion remain. Public draft generation has its own cancel/delete rules. [E1, E5, E8] |
| Review/confirm/share | Authorized downstream reviewers; existing chapter and client gates; no automatic confirmation from conversion. [E11–E12] |

### States

Public draft: `ACTIVE`, `CONVERTED`, `DELETED` plus expiry. Generation attempt: `QUEUED`, `RUNNING`, `VALIDATING`, `SUCCEEDED`, `FAILED_RETRYABLE`, `FAILED_FINAL`, `CANCELLED`, `SUPERSEDED`. Intake: `RECEIVED`, `READING`, `ANALYZING`, `VALIDATING`, `READY_FOR_REVIEW`, `NEEDS_INPUT`, `UNSUPPORTED`, `FAILED_RETRYABLE`, `FAILED_FINAL`, `SUPERSEDED`. Understanding: `DRAFT`, `UNDER_REVIEW`, `CHANGES_REQUESTED`, `CONFIRMED`. UI: saving/unsaved, import pending, active receipt, ready, warning/error, progress-read error. Access: anonymous/authenticated, allowed/forbidden, guest expiry. The generated claim's direct `VALIDATING` state masks skipped work. [E1, E5–E12]

### Transitions

`ACTIVE → explicit authorized import → CONVERTED + RECEIVED`; uploaded `RECEIVED → claim → READING`, generated `RECEIVED → claim → VALIDATING`; ordinary `READING → ANALYZING → VALIDATING → READY_FOR_REVIEW`; generated `VALIDATING → map + compileAuthored → READY_FOR_REVIEW`. Failures terminate the attempt, never confirm the Understanding, and preserve source. Builder's completion effect advances only when ready, but chooses overview. Generated retries repeat the bypass. [E1, E4, E7–E12]

### Feedback

Ordinary intake has a reusable progress loader, durable failure message, retry and replacement choices. Builder instead shows an inline Preparing notice and promises Your event is ready; an active stale receipt can remain visible after polling failure. Errors explain source preservation but cannot give generated analysis stages that never occurred. [E1, E8, E12]

### Rules

One converted event per draft; replays require same revision/actor/organization. One active intake per event, content-bound idempotency, 45 MB source limit, 150,000-character text limit, latest-source-only retry, immutable revision selection, lock/revision publication guards. Generated eligibility is locally checked, but provider corporate classification is bypassed. `compileAuthored` also disables normal timezone inference. Unmapped content becomes assumptions rather than normal chapter normalization. [E4–E10, E14]

### Permissions

Public authoring requires only a private browser capability. Import requires authentication, planner organization, event creation claim and Concept edit permission. Resolution checks original actor/organization and event view. Ordinary receipt/retry controllers enforce `EDIT_CONCEPT`; reads require `VIEW_EVENT`. Worker rechecks membership and lead-planner/manage-all authority before processing and again before publishing. No evidence of a new permission requirement for using the normal analyzer was found. [E2–E8, E14]

### Failure Paths

Invalid/stale draft or expired capability fails before conversion. Database/receipt failure rolls back conversion, while external file storage has the existing nontransactional orphan-file risk. Lost response resolves the binding. Worker interruption/provider failure yields retryable saved-source failure; generated direct-mapper failure has no provider involvement. Wrong identity requires a decision; newer changes/locks yield `SUPERSEDED`. Poll failure does not prove analysis failure. Understanding creation stays inside guarded publication. [E1–E11]

### Exit

Export stays in builder. Successful conversion shortens guest retention and retains tenant source evidence. Ready analysis navigates to overview; failure opens Brief recovery. Navigation away preserves server work; guest expiry removes public access while authorized conversion resolution survives. No automatic rewrite of earlier published Understanding occurs. [E1, E4–E8, E11]

## 4. State Transition Map

| Current state | Trigger and guards | CURRENT BEHAVIOR | CORRECTED BEHAVIOR |
|---------------|--------------------|------------------|--------------------|
| Saved public revision | Explicit authorized create | TXT + snapshot; `RECEIVED` | Exported DOCX + audit snapshot; `RECEIVED` |
| `RECEIVED` | Worker claim | Generated source jumps to `VALIDATING` | Every source enters `READING` |
| `READING` | Saved source readable | Generated raw text pre-marked ready | Generated DOCX uses ordinary reader; retries use saved text |
| Read source | Actor/identity valid | Snapshot selects mapper or provider | Every source enters `ANALYZING` with configured provider |
| Analysis candidate | Valid extraction/classification | Two compiler modes and metadata policies | One `compile` and one publication policy |
| `VALIDATING` | Active/current/unlocked/authorized | Ready draft or durable terminal failure | Same guarded transition for every source |
| `READY_FOR_REVIEW` | User requested continuation | Open overview | Automatically open Concept / Brief review |
| Failed terminal attempt | Authorized explicit retry | Generated snapshot repeats bypass | Same saved source enters the ordinary pipeline |
| Already published historical result | No user action | Remains current | Remains current; no silent regeneration |

## 5. Workflow Map

CURRENT BEHAVIOR:

```text
Builder revision → import → GENERATED TXT + authoring snapshot
  → generated claim / GeneratedBriefMapper → compileAuthored → publish → overview

Upload/paste → receipt → read → extract → classify → normalize
  → compile → publish → existing Brief Understanding review
```

CORRECTED BEHAVIOR:

```text
Saved builder revision → explicit authenticated handoff → existing DOCX exporter
  → ordinary BriefAttemptService.submit(file) → saved file/source/attempt/conversion
  → READING → same extraction/classification/normalization pipeline
  → same fact compiler → same guarded publication → READY_FOR_REVIEW
  → Concept / Brief → ordinary planner chapter review → explicit client review

Uploaded DOCX/PDF/text ────────────────────────┘
Failed/interrupted attempt → saved-source retry ─┘
```

The user need not download and manually upload the same document. Saving/exporting alone does not start planning. Processing does not become successful merely because event/source receipt succeeded. Provider interpretation may vary across runs; one pipeline guarantees policy/schema consistency, not byte-identical AI prose.

## 6. Gap Analysis

| ID | Category | Problem | Evidence | Impact |
|----|----------|---------|----------|--------|
| G1 | Duplicated | Snapshot mapper is a second interpretation engine. | E8–E9: branch to `map` instead of `pipeline.analyze`. | Generated briefs have different chapter completeness/classification from uploads. |
| G2 | Contradictory | Generated source skips file reading/analysis although it is presented as preparing Understanding. | E4/E7: TXT pre-read attachment, generated claim to validation. | Progress hides required processing; generated source cannot exercise ordinary intake. |
| G3 | Inconsistent | Alternate compiler and post-projection metadata override depend on source authorship. | E9/E11: `compileAuthored`, IMPORTED/PROVISIONAL override. | Same documented facts use different inference/provenance policies. |
| G4 | Leaky | Authoring taxonomy embeds corporate normalization paths; unrelated content is flattened into assumptions. | E9/E13: `BriefField.planningPath`, mapper fallback. | Public source format owns planning interpretation and loses normal narrative structure. |
| G5 | Inconsistent | Completed builder handoff opens overview and uses independent progress feedback. | E1/E12. | Required Brief review is displaced; a stale polling error can leave an unexplained spinner. |
| G6 | Fragile | Retried legacy GENERATED sources still select the direct-mapping branch. | E6/E8: snapshot persists across retries. | Retry cannot recover by using the intended analyzer. |
| G7 | Fragile | Draft editor/refinement/delete controls do not share the conversion mutation's pending state, and conversion does not refresh the draft lifecycle cache. | E1: draft busy state excludes import; import success only invalidates conversion query. | Conflicting edits can be attempted while a saved revision is moving into an event. |

## 7. Corrected Behavioral Model

### Purpose

Submit a saved authored document to the one canonical intake engine and deliver its ordinary draft Understanding for review. Authoring owns source content; intake owns interpretation.

### Actors

Keep existing actors/permissions. The configured corporate provider now participates in generated-source analysis as it does for uploads. The original authoring snapshot is evidence, not a provider substitute or authority to approve facts.

### Entry

Keep import/resolve and ordinary upload/retry endpoints. Explicit import renders the selected saved revision as DOCX through the existing exporter and calls `BriefAttemptService.submit`. Generated origin is retained for source history. No new public event mutation or endpoint is needed.

### Journey

Save → choose planning → authenticate/choose workspace → explicitly create and analyze → save exported DOCX/source/attempt/conversion atomically → shared progress → normal file reader and provider pipeline → compile and guarded publication → automatically open Concept / Brief on ready. On failure remain in recovery with a link to the same event and saved source. Revisiting an imported draft resolves its existing event. Export-only stays in builder.

### Actions

Save/export/authenticate/workspace choice keep their guards and side effects. Create submits one exported file and returns a durable receipt; its next step is progress, never chapter confirmation. The builder disables mutation of the chosen revision while conversion is pending and records its converted lifecycle immediately after a confirmed receipt. Worker always reads/analyzes/validates. Ready continuation opens Brief review; failed progress remains recoverable. Retry uses stored text/file and never creates another event. Poll-read failure offers an explicit refresh and saved-event recovery. Existing downstream confirmation/sharing remains explicit.

### States

Retain existing domain/process enums and receipt contract. All received sources claim as `READING`, then `ANALYZING`, `VALIDATING` and ready/terminal failure. No generated-only implicit state. Separate receipt success, analysis success, and review confirmation.

### Transitions

`ACTIVE → authorized import → CONVERTED + RECEIVED`; `RECEIVED → READING → ANALYZING → VALIDATING → READY_FOR_REVIEW`; failure → existing terminal state; explicit authorized retry → new `RECEIVED` attempt on the same source. Only ready analysis causes automatic review navigation. Legacy retries use the same branch without rewriting saved sources or already published results.

### Feedback

Reuse `PlanGenerationLoader` with a compact presentation where necessary. Explain that the saved document is being uploaded/analyzed; show normal persisted failure messages, progress-refresh recovery and the original event link. Success means Brief Understanding ready for review. Keep actions in `ActionButton` and use shared notices rather than primitives.

### Rules

Generated source origin must never select a different analyzer, compiler, classification policy or publication policy. Use the same exported revision the user can download. Preserve proposal/undecided wording without AI-origin labels in reader-facing documents. Keep idempotency, limits, corporate eligibility plus provider classification, revision guards, source evidence and ordinary review gates. Do not silently rerun or replace existing published Understanding.

### Permissions

Keep capability ownership, authenticated planner organization, creation claim, event-edit checks, original actor/workspace resolution and worker reauthorization. Source-file generation occurs server-side from the owned saved revision; the browser cannot nominate another tenant's file.

### Failure Paths

Export failure rolls back conversion; no ready result is returned. Read/provider/classification/compilation/storage/publication failures use normal saved-source outcomes. Unknown response outcome resolves existing conversion before another create. Poll failure displays uncertainty and refresh/open-event recovery. Newer revision, lost authority and locks prevent publication. Source evidence survives public draft cleanup. Existing orphan-file compensation remains adjacent and unchanged.

### Exit

Ready → Brief review, zero automatic chapter confirmations; failed → saved source recovery; export → remain in builder; navigation away → durable processing continues; public expiry → event/source remains available to authorized original actor. Already published events remain untouched until an authorized explicit retry/upload.

## 8. Permission Matrix

| Capability | Actor | Allowed | Conditions |
|------------|-------|---------|------------|
| Author/save/export | Public draft owner | Yes | Valid private capability, retained draft, valid revision/limits. |
| Create tenant event from draft | Anonymous visitor | No | Authentication and planner workspace required. |
| Create and submit saved document | Planner member | Yes | Owned supported current revision, purpose, `EVENTS_CREATE`, `EDIT_CONCEPT`. |
| Resolve existing conversion | Original converter | Yes | Same actor/organization and `VIEW_EVENT`; guest expiry does not revoke tenant evidence. |
| Submit/retry event brief | Event Concept editor | Yes | `EDIT_CONCEPT`, editable/unlocked event, latest source, no active attempt. |
| Read attempt/source/Understanding | Event viewer | Yes | `VIEW_EVENT`. |
| Process/publish | Worker | Yes | Current membership/publish authority, active attempt, current revision, unlocked event. |
| Auto-confirm/share | Builder/provider/worker | No | Existing planner/client workflow owns those decisions. |

## 9. Failure Matrix

| Failure | Resulting State | User Feedback | Recovery |
|---------|-----------------|---------------|----------|
| Missing/expired guest capability or draft | No conversion | Existing unavailable/expired message | Exported copy or new draft; preserve unrelated guest sessions. |
| Stale revision/active authoring generation | No conversion | Conflict | Review/save current revision or finish generation. |
| Wrong workspace/insufficient permission | No conversion | Forbidden/planner workspace required | Choose authorized workspace or arrange access. |
| DOCX rendering/receipt/database failure | Transaction rolls back | Creation failure/uncertainty | Resolve conversion before retry; keep saved draft. |
| Lost response after commit | Saved event/source/attempt | Could not confirm creation | GET resolve returns original event/attempt. |
| Unreadable/oversized source | `NEEDS_INPUT` | Normal reader message | Replace source; no false ready result. |
| Provider unavailable/invalid output | `FAILED_RETRYABLE` or normal pipeline outcome | Persisted analysis message | Retry saved source; no reupload required. |
| Unsupported classification | `UNSUPPORTED` | Normal unsupported-event message | Correct/replace source; retain builder export. |
| Interrupted worker lease | `FAILED_RETRYABLE` | Interrupted/source saved | Explicit retry. |
| Stale event revision/locked Concept | `SUPERSEDED` | Explain newer work/lock | Review/reopen before retry. |
| Access revoked during processing | `FAILED_FINAL` | Ask an authorized planner | Authorized actor retries saved source. |
| Poll/network failure | Server outcome unknown | Progress check failed; event is saved if receipt exists | Refresh progress/open same event. |
| Onboarding continuation failure after ready | Saved ready Understanding | Saved event/setup recovery | Open Concept / Brief explicitly. |

## 10. Implementation Plan

1. **Behavioral correctness.** Problem: two interpreters. Desired: exported DOCX goes through existing receipt/reader/provider/compiler/publisher. Affected: import service, attempt processor. Dependency: existing exporter and intake. Risk: provider availability/latency now applies consistently. Order: first.
2. **State model.** Problem: generated claim skips reading, attachment pretends text was read. Desired: claim `READING`; attach snapshot without setting raw text/readiness. Affected: attempt store/persistence. Dependency: step 1. Risk: existing GENERATED retries must preserve existing readable text. Order: second.
3. **Business rules.** Problem: generated-only inference/provenance and field paths. Desired: one fact compilation/projection policy, source-only authoring provenance; proposal labels survive source export without AI labels. Affected: compiler, ingestion, authoring taxonomy/export. Dependency: steps 1–2. Risk: provider outputs may vary; prior published results remain unchanged. Order: third.
4. **Permissions.** Problem: shared processing must preserve authority boundaries. Desired: retain existing create/edit, ownership, original actor/workspace and worker publication checks. Affected: import/controller/services. Dependency: steps 1–3. Risk: no broadened anonymous or cross-workspace access. Order: inspect alongside each change; no new authority model.
5. **API/backend.** Problem: direct mapping remains reachable on retries. Desired: remove mapper and `compileAuthored`, retain current receipt/API and immutable audit snapshot. Affected: generated mapper, store port, worker/compiler/ingestion. Dependency: steps 1–4. Risk: keep stored schema/migrations compatible. Order: fifth.
6. **UI.** Problem: builder has separate progress, overview destination and editing state during conversion. Desired: existing compact intake progress; confirmed ready opens Concept / Brief; shared mutation key disables competing edits while pending and receipt updates the draft lifecycle cache. Affected: BriefHandoff, BriefBuilder, PlanGenerationLoader. Dependency: backend receipt semantics unchanged, existing TanStack Query mutation/cache. Risk: responsive presentation remains manually unverified. Order: sixth.
7. **Feedback/errors.** Problem: stale active receipt hides polling failure. Desired: explicit progress refresh/recovery, honest upload/analyze labels, same-event retry. Affected: BriefHandoff. Dependency: step 6. Risk: avoid claiming failure from network uncertainty. Order: seventh.
8. **Cleanup/refactoring.** Problem: stale ADR/inventory describe the bypass as intended. Desired: superseding ADR and linked implementation record, removed unused planning field paths/direct mapper. Affected: ADR-030/031, inventory, implementation notes and this report. Dependency: implementation. Risk: distinguish historical runtime evidence from this static-only task. Order: last.

## 11. Verification Boundary

No automated tests, manual tests, or browser validation were performed because the developer will test manually. No test scenarios or test plan are generated. Static inspection and non-test compilation/type/lint/diff checks are recorded here separately after implementation; they do not establish runtime/provider, visual, accessibility, console, network or migration behavior.

Implemented corrections: G1–G7. The direct mapper and authored compiler mode were removed; generated source attachments retain audit evidence without setting text readiness; all worker claims use `READING`; exported DOCX is submitted through ordinary intake; normal projection owns metadata; authoring fields no longer carry normalization paths. Builder progress, completion destination, lifecycle caching and pending-action guards are aligned.

Non-test evidence:

- Backend: `java -classpath gradle/wrapper/gradle-wrapper.jar org.gradle.wrapper.GradleWrapperMain compileJava --no-daemon --console=plain` passed. This invokes the repository's Gradle wrapper directly because the existing `gradlew` script starts with a non-shell database-client marker. The wrapper script was not changed.
- Focused ESLint on changed builder/progress components passed. Workspace `pnpm lint` passed all 11 configured lint tasks (10 cache hits).
- Prettier checks passed for all three changed frontend components.
- Planner `pnpm --filter @eventorch/planner typecheck` reports 16 errors in untouched `features/collaboration/tests/messages-model.test.ts`, `features/delivery-packages/components/delivery-package-workspace-dialog.tsx`, and `features/delivery-packages/tests/package-planning-model.test.ts`. No diagnostics referenced changed source files. Static typechecking these existing files does not execute tests. A frontend production build was not attempted with these type errors unresolved.
- Reference search found no remaining production/test references to `GeneratedBriefMapper`, `compileAuthored`, `planningPath`, or snapshot-driven analysis selection. Stored audit fields and migrations remain compatible.
- `git diff --check` passed. Existing export redesign and seed-script work were preserved. No application/API requests, direct database updates, provider calls or deployments were used for verification.

## 12. Open Questions

No blocking product question. The user has specified one upload/analysis engine. DOCX is the automatic handoff artifact because it uses the existing downloadable format and retains paragraph/table reading order. Both manual PDF/DOCX uploads and generated DOCX use the same analyzer; exact natural-language output across separate provider runs is not guaranteed. Historical published Understanding is preserved; changing it requires an explicit authorized retry/upload.
