# Subsystem Review: Brief Builder content quality

## 1. Executive Summary

Brief Builder turns an anonymous author's description into a saved, editable, exportable source brief and can explicitly hand an eligible corporate brief into planning. The existing journey is implemented. Its content policy is a short generic prompt with 35 fields and no substantive coverage gate. It can therefore call an outline successful despite missing risks, commercial controls, measurement arrangements, speaker requirements and unresolved decisions.

The user's four reference documents establish useful briefing patterns. They are reference material, not verified company policy or reusable event facts. The Access Bank, Alibaba and NVIDIA files explicitly describe fictional scenarios. The Deloitte file contains conflicting years/dates, attendance (950 versus 450) and headline versus detailed budgets (£23,380,000 versus £380,000). Its detailed budget rows do add up to £380,000; the contradiction is with the headline total. These examples support a stronger structure and an explicit conflict register, not copying names, numbers, certification or approval claims.

The user requested both analysis and improvement of the generation workflow. Implementation is authorized by that request and follows this review. Model weight training, a retrieval service and new infrastructure are unnecessary for this bounded correction.

## 2. Scope

Included: public brief generation/refinement policy, canonical content, legacy compatibility, field guidance, saved-revision export, and retention of additional source context during corporate handoff.

Excluded: corporate-event analysis of uploaded documents, event approval rules, provider procurement, authentication, database reset, deployment and model fine tuning.

Related subsystems: guest capability/session storage, durable generation worker, shared document renderers, structured intake and the existing planner/client review workflow.

Evidence: `BriefDraftService`, `BriefContent`, `BriefField`, `ConfiguredBriefAuthoringGateway`, `BriefDraftDocumentGateway`, `GeneratedBriefMapper`, `BriefAttemptProcessor`, `brief-document-editor.tsx`, ADR-030 and the 31 October implementation record.

## 3. Current Behavioral Model

### Purpose
Produce a provisional source brief before an event or authenticated workspace exists.

### Actors
Guest author edits/adopts/exports; provider proposes content; worker persists a candidate; authenticated planner explicitly imports; downstream planner/client actors perform their existing reviews.

### Entry
`/`, `/brief-builder`, saved draft URL, create/manual-template request and refinement request. A browser capability scopes access; planning handoff additionally needs workspace authority.

### Journey
Description → durable attempt → provider fields → validation → first revision, or a proposed refinement → explicit apply → editable document → export or authorized handoff.

### Actions
Create, generate, retry, edit, adopt, mark not applicable, cancel, dismiss, restore, copy, export, delete and handoff. Refinements require explicit application; successful first generation shows the saved document automatically.

### States
Lifecycle `ACTIVE`, `CONVERTED`, `DELETED`; attempt `QUEUED`, `RUNNING`, `VALIDATING`, `SUCCEEDED`, `FAILED_RETRYABLE`, `FAILED_FINAL`, `CANCELLED`, `SUPERSEDED`; field `PROVIDED`, `PROPOSED`, `ADOPTED`, `UNKNOWN`, `NOT_APPLICABLE`.

### Transitions
Worker completion saves only against the current revision and active attempt. Invalid output goes to retryable failure. Saving/restoring/applying creates an immutable revision. Handoff binds a selected revision to one event.

### Feedback
Generation state and errors are surfaced. Field provenance is shown. There is no field-specific authoring guidance or distinction between a structurally substantive brief and a sparse valid object.

### Rules
35 fields, four chapters, 2,000 characters per field, source-grounded supplied values, 4,000-character intent/request limit. Validation checks shape and typed supplied values. The provider may omit most fields. Refinement preservation is prompted but server application can replace human fields without requiring an explicit per-field replacement grant.

### Permissions
Guest capability owns the public draft. Generation does not create bookings, approvals or tenant records. Corporate eligibility and import authority are enforced on the server.

### Failure Paths
Provider/network/format failures preserve revisions; cancellation and stale writes block late publication. Adding enum fields without a compatibility layer would break old stored revisions and the importer. The request DTO also hard-codes 35 edits.

### Exit
Saved draft, download, explicit import, cancellation, deletion or expiry. Downstream Understanding remains provisional and unconfirmed.

## 4. State Transition Map

| From | Trigger | Result |
| --- | --- | --- |
| Description | Generate | `QUEUED → RUNNING → VALIDATING` |
| Validating initial draft | Schema and coverage pass | Saved current-schema revision, `SUCCEEDED` |
| Validating | Invalid/incomplete output | `FAILED_RETRYABLE`, saved content retained |
| Saved brief | Refine | Candidate only; existing revision retained |
| Candidate | Author applies matching proposal | New revision |
| Legacy revision | Read | Current-schema projection with new fields unknown; stored source untouched |
| Saved brief | Export | Exact assertions and provenance with a readable document structure |
| Saved eligible revision | Authorized explicit handoff | One event and provisional source/intake |

## 5. Workflow Map

```text
Description + saved field dispositions + refinement request
  → bounded provider request with versioned policy and event patterns
  → strict field shape and initial coverage checks
  → source evidence + typed-value validation
  → current-revision / cancellation publication guards
  → saved document with field guidance
  → readable 12-section export OR explicit structured planning handoff
```

## 6. Gap Analysis

| ID | Category | Problem | Evidence | Impact |
| --- | --- | --- | --- | --- |
| BQ1 | Missing | Generic policy lacks event-specific depth and examples | Gateway inline prompt | Thin, repetitive output |
| BQ2 | Missing | No dedicated background, messages, audience needs, speakers, spaces, brand, partners, budget allocation/control, risk/fallback, privacy, evaluation, assumption/decision/conflict fields | `BriefField` | Material briefing areas cannot be reviewed separately |
| BQ3 | Fragile | Any nonempty set of proposals can succeed | `BriefDraftService.process` | A partial outline looks complete |
| BQ4 | Fragile | Field enum size is the stored-schema contract | `validate`, export and mapper loops | Naive extension breaks old drafts |
| BQ5 | Inconsistent | 35-edit request cap is separate from field taxonomy | Controller `Save` | Larger templates cannot be saved coherently |
| BQ6 | Missing | Evidence-free proposals can populate hard factual fields | `process` | Unsupported dates, counts or finances can appear in a draft |
| BQ7 | Fragile | Current provider policy is the only protection against rewriting human assertions | `process` | A refinement may replace accepted text |
| BQ8 | Inconsistent | Export exposes internal enum labels and uses four editor groupings | Document gateway/readable | Working model leaks into a business brief |
| BQ9 | Missing | Mapper assumes every field has a dedicated normalization path | `GeneratedBriefMapper` | Additional author context could be lost or projected incorrectly |

## 7. Corrected Behavioral Model

### Purpose
Generate a decision-useful source brief whose strategic, delivery, financial and evaluation content matches the event described, with honest uncertainty.

### Actors
Existing actors and authority boundaries remain the owners of the same actions. References inform policy; they do not become an external actor or authority.

### Entry
Existing public description and refinement entries. Authors still begin with a short description; known facts are captured and missing decisions are explicit.

### Journey
Generate a substantive draft → review suggestions and unresolved decisions → edit/adopt → save → export or authorized planning handoff. No additional navigation or approval step is introduced.

### Actions
Same workflow actions. Fields expose concise guidance. The author can review and apply proposed changes; existing supplied/adopted assertions are preserved unless the new request identifies the field to replace.

### States
Retain the current state vocabulary. Use `event-brief-v2` for the expanded 51-field model. Source assertions, AI suggestions, unknowns and inapplicable fields retain their distinct meaning.

### Transitions
Initial generated content must cover the full field set and core narrative responsibilities before publication. Refinements may be sparse. Legacy reads project missing additions as unknown without altering historical rows.

### Feedback
Rejected partial generation explains that a complete draft was not produced and preserves the saved revision. Field guidance explains expected content. Exports use reader-facing source labels and separate open decisions from suggestions.

### Rules
Twelve document sections; preserve the four editor/planning chapters. Use concise but developed event-specific content, objective/metric/target/method/owner/window relationships, an outcome-led programme, clear deliverables and acceptance evidence, budget basis and controls, risk/mitigation/role/fallback relationships and evaluation/follow-up. Financial/date/headcount facts require source evidence. Do not invent contracts, client approval, named suppliers, regulatory conformity or sustainability certification. User-provided conflicts remain unresolved and visible.

### Permissions
Retain guest capability privacy, session/usage limits and server planning eligibility. Quality checks never grant tenant access, spending authority or approval.

### Failure Paths
Malformed, duplicate, unknown, oversized or incomplete provider fields fail safely. Invalid typed facts remain undecided. Model/provenance decisions cannot override stale-write, cancellation or conversion locks. Additional context without a planning field is retained as review context and in the canonical source snapshot.

### Exit
Export a professional draft or enter existing provisional planner review. An export is not approval, a booking, a risk assessment sign-off or certification.

## 8. Permission Matrix

| Capability | Actor | Allowed | Conditions |
| --- | --- | --- | --- |
| Author/refine/export | Guest author | Yes | Owned live capability, quota and current revision |
| Suggest requirements | Provider | Yes | Bounded output; suggestions retain AI origin |
| Establish client approval/financial authority | Provider | No | Human workflow owns those decisions |
| Apply proposal | Author | Yes | Explicit action, matching revision |
| Import corporate event | Planner | Yes | Existing tenant permission and eligibility |
| Import social/ambiguous event | Guest/planner | No | Continue editing/exporting |

## 9. Failure Matrix

| Failure | Resulting State | User Feedback | Recovery |
| --- | --- | --- | --- |
| Partial first generation | Retryable failure | Complete draft not produced | Retry or manual template |
| Unsupported hard fact | Unknown field | Review decision in document | Author supplies value |
| Source conflict | Unresolved conflict/decision | Conflicting source statements retained | Author resolves explicitly |
| Stale/cancelled attempt | Existing terminal guard | Existing message | Continue current revision |
| Old schema | Compatible projection | New fields undecided | Edit/refine/save normally |
| Export/provider failure | Saved revision retained | Existing stable error | Retry |

## 10. Implementation Plan

1. **Behavioral correctness:** replace the generic policy with a versioned standard plus sanitized event patterns; risk: provider output remains probabilistic. Depends on reviewed references. First.
2. **State model:** add v2 fields and a strict v1 compatibility projection; risk: legacy export/import regression. Preserve original stored revisions. Before switching generation.
3. **Business rules:** require full initial field coverage and substantive core fields; withhold evidence-free hard facts; preserve accepted fields on unrelated refinements. Risk: incomplete output now fails rather than silently publishing. After v2 domain model.
4. **Permissions:** preserve existing capability/tenant/eligibility boundaries; no new grant or public data surface. Verify by static trace.
5. **API/backend:** expose guidance, align edit cap, retain new source context in handoff and record actual source schema. Risk: cross-version consumers; make API additions tolerant.
6. **UI:** reuse `FormControl` and current chapter navigation for field guidance; keep the existing workflow. Risk: more content to review; no second editor/composition.
7. **Feedback/errors:** use specific incomplete-draft errors and readable source labels in exports. Depend on common domain labels/section ordering.
8. **Cleanup/refactoring:** one shared section taxonomy for TXT/PDF/DOCX and copied source; document research, reference quality issues and compatibility. Run static checks and review the focused diff.

## 11. Verification Boundary

This review uses repository inspection and read-only DOCX content extraction. No automated tests, manual application tests or browser validation were performed under the subsystem-review skill; the developer owns manual verification. Static compilation, lint and typecheck results for implementation are recorded separately when completed. Document rendering and live AI output quality remain unverified in this pass.

Implementation checks on 1 November 2026:

| Check | Evidence |
| --- | --- |
| Backend main compilation and resource packaging | Gradle `classes` succeeded, including `compileJava` and `processResources`; invoked through `GradleWrapperMain` because the existing dirty `gradlew` was preserved |
| Frontend workspace lint | `pnpm lint`: 11 successful lint tasks, including planner, UI and API |
| API typecheck and lint | `pnpm --filter @eventorch/api typecheck` and `lint` passed |
| Focused editor lint and formatting | Both changed Brief Builder components passed ESLint; the two components and API contract were formatted with the existing Prettier configuration |
| Planner-wide typecheck | Still blocked by the prior collaboration-test missing exports/implicit types, unrelated delivery-dialog status comparison and delivery-package fixture `healthReason` type; no Brief Builder diagnostic |
| Static schema audit | 51 distinct keys; every key appears exactly once across 12 document sections; no missing/unknown/duplicate outline entries; v1 compatibility keys exactly match the 35 keys in `HEAD` |
| Diff whitespace | `git diff --check` passed |

The implementation uses one versioned policy plus four reference-derived event patterns and field guidance. Eighteen core responsibilities must contain substantive content in a first generation; six structured fields require multiple items. This is a structural quality gate, not a proof of factual or editorial correctness. Wider semantic consistency, the English named-date normalization paths, live provider success rates, exported page layout and handoff behavior have not been exercised here.

The bounded provider output allowance increases from 6,000 to 8,000 tokens to accommodate the expanded brief. Existing daily/session quotas, 90-second request timeout, concurrency and 128 KiB response cap remain in place. This can increase tokens per successful generation; no provider call, new infrastructure, migration, deployment or model fine-tuning run was performed for this change.

Brand requirements now project into the existing branding-assets list. Guest experience, risks, evaluation and other details without a dedicated corporate planning field are retained in the canonical source and planner-review context. An invalid generated date range fails safely; it no longer clears a previously accepted end date silently. Refinements that make no effective change return an actionable message rather than appending an identical proposal.

## 12. Open Questions

No implementation-blocking questions. The reference format informs Eventorch's own briefing standard; it is not a claim that an industry body mandates a particular universal template. Future feedback can tune event patterns without changing the authoring/handoff authority boundary.

Research reviewed on 1 November 2026:

- [Cvent event briefing template](https://www.cvent.com/en/blog/events/event-briefing-template): useful coverage of overview, audience, logistics, budget, programme, branding, communications, roles, risk and evaluation. Published 31 January 2024; current accessible guidance, not newly published research.
- [SFU event brief toolkit](https://www.sfu.ca/ceremonies/toolkit/conceptualization/event-brief.html): links objectives and success measures with messages, background, risk, speakers, programme and contacts.
- [EIC Sustainable Event Standards](https://insights.eventscouncil.org/Sustainability/Sustainability-Events-Standards): supports measurable environmental/social objectives, accessibility, supply-chain responsibilities and locally appropriate adaptation. A brief must never claim certification by following a checklist.

User reference files: `Access_Bank_SME_Growth_and_Innovation_Forum_2027.docx`, `Alibaba_Global_Partner_Leadership_Retreat_2027.docx`, `Deloitte_Leadership_Summit_2027_Event_Brief.docx`, and `NVIDIA_Enterprise_AI_Innovation_Launch_2027.docx`, read from `/home/i19n/Documents/test-briefs/`. Raw documents and personal contact details are not added to the prompt corpus or repository.

## 13. Generation recovery correction — 1 November 2026

A saved Dangote annual-event draft failed the milestones content gate. Its description explicitly left dates and other event choices open; this does not prevent proposing relative planning milestones. The original rejected provider response was not retained, so its exact wording cannot be reconstructed. A new provider call using the same description produced a valid sequence. Replaying that response with missing milestones or the whole list in one paragraph reproduced rejection by the existing gate.

The retry journey also had a separate deterministic defect: the interface permitted an empty retry instruction and the application service supported it for a failed first attempt, but the controller's `@NotBlank` constraint rejected the request before it reached that service. The controller now requires a non-null string of at most 4,000 characters; the service still decides which states permit an empty retry. Blank refinements remain invalid.

The provider receives explicit minimum-content requirements generated from the publication gate's own rules, including separate milestone items when dates are unknown. Initial generation can request one correction of missing or incomplete fields. The correction shares the original 90-second deadline, response-size and token bounds, and durable attempt/quota charge. It can add one provider call; it cannot repeatedly retry or replace unrelated fields. Duplicate, unknown, oversized or unsolicited correction fields fail safely. Source evidence checks and the final content gate remain authoritative. A completed attempt no longer leaves the UI's queued progress message visible.

Verification for this correction:

- Backend Gradle `classes` passed via `GradleWrapperMain`; the checked-in shell launcher independently fails before Gradle starts and was preserved.
- A temporary local HTTP replay exercised the real provider adapter with complete output, missing milestones, a single-paragraph milestone list, a missing optional field, an unsolicited correction, an ineffective correction and duplicate keys. Complete output used one call; correction cases used at most two. Unrelated fields were preserved and invalid output remained rejected by the ordinary gate.
- Request validation accepted an empty instruction and rejected null and oversized instructions.
- The affected saved draft was retried unchanged through the browser with an empty instruction. It reached `SUCCEEDED` and saved revision 1 with all 51 fields. Calendar dates, venue, attendance counts and exact budget remained undecided; milestones were populated. The browser displayed the editable brief and export controls.
- The backend was restarted after the development watcher loaded an incomplete class set during recompilation. The restarted public endpoint returned its expected JSON error for an invalid capability, and the owned draft completed through the normal worker.
- Focused Brief Builder ESLint and `git diff --check` passed. Reloading the saved brief showed revision 1, no failure banner, no stale progress message and no captured browser warnings/errors.
- Planner-wide typecheck still fails in the existing collaboration test imports/types, a delivery-package dialog status comparison and a delivery-package fixture's `healthReason` type. No diagnostic points to this correction; the same failures are recorded in the earlier implementation checks above.

No database records, quotas or failure states were manually rewritten to produce that successful generation. No repository tests were added or changed.

## 14. Editor control selection — 1 November 2026

Brief Builder now selects shared controls by the field's data: single-line text for title, host and locations; the shared calendar picker for exact dates; non-negative integer inputs for attendance counts; a decimal input for the planning amount; and searchable, clearable timezone and currency controls. Narrative sections retain multiline inputs, including event-kind prose that cannot be losslessly reduced to an enum. Related dates, counts, city/country and amount/currency use paired columns on larger screens and one column on small screens. All values retain the existing string/null API and disposition workflow. Currency choices are shared with event setup rather than duplicated. The shared calendar opens on the selected date's month.

Focused ESLint, shared UI typecheck and diff checks passed. Browser checks exercised date selection and clearing, persistence across chapter changes, attendee counts, decimal budget entry, timezone/currency search and keyboard selection, currency clearing, and a narrow viewport without horizontal overflow. The author's existing unsaved edits were preserved; verification edits were made only in a separate tab and were not saved. Planner-wide typecheck remains blocked by the previously recorded collaboration/delivery diagnostics.

## 15. Plain event titles — 2 November 2026

Event names no longer contain the generated `(working title)` suffix. Generation guidance requests only the event name, and the application normalizes the known suffix on generation, editing and historical-revision reads. Historical JSON is not rewritten; field disposition, origin and evidence are preserved in the read projection. The editor and heading also normalize the suffix for existing in-memory edits, allowing the author's unsaved work to remain intact. The field is labelled `Event title`; draft/suggestion status stays in the existing metadata. Exports reuse the canonical clean title rather than a separate cover-only replacement.

Backend `classes`, focused Brief Builder ESLint and diff checks passed. The open author's heading and title input displayed the clean Dangote event name while retaining unsaved edits.

## 16. Field review hierarchy — 2 November 2026

Field labels and values lead the editor. A single quiet status sits beside each label; repeated badges, `AI origin retained` rows and generic optional-field hints are removed from the default view. Guidance, provenance and the not-applicable/undecided action remain available in a field-specific Details disclosure. The adopt action appears only for an unreviewed suggestion. One chapter-level sentence explains that unknown information can stay undecided. The existing shared `DetailDisclosure` gains an optional compact header layout; feature-specific review decisions remain in Brief Builder.

Focused editor/shared-component lint, shared UI typecheck and diff checks passed. Browser verification covered keyboard disclosure, adoption, marking not applicable, restoring an undecided value, editing, and a narrow viewport without horizontal overflow. The original author's values and unsaved changes were preserved; disposable verification edits were not saved. The verification tab had no captured console warnings/errors. Planner typecheck still reports only the previously recorded collaboration/delivery failures.
